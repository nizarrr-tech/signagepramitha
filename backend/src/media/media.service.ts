import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../audit/audit.service';
import { SettingsService } from '../settings/settings.service';
import { MediaQueryDto } from './dto/media-query.dto';
import { UpdateMediaDto } from './dto/update-media.dto';
import { paginate } from '../common/pagination.dto';
import { sniffMediaBuffer } from './mime-sniffer';

const ALLOWED_SORTS = ['createdAt', 'updatedAt', 'filename', 'originalName', 'type', 'sizeBytes'];

@Injectable()
export class MediaService {
  constructor(
    private prisma: PrismaService,
    private storage: StorageService,
    private audit: AuditService,
    private settings: SettingsService,
  ) {}

  async saveMedia(
    file: Express.Multer.File,
    tenantId: string | null,
    actorUserId?: string,
    options?: { folder?: string; tags?: string[] },
  ) {
    const maxSizeMb = Number(await this.settings.get('media.maxSizeMb', tenantId)) || 50;
    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new BadRequestException(`File melebihi batas maksimal ${maxSizeMb} MB`);
    }

    // Magic-byte MIME sniffing — reject spoofed extensions
    const sniffed = sniffMediaBuffer(file.buffer);
    if (!sniffed) {
      throw new BadRequestException('Format file tidak valid atau signature file tidak dikenali');
    }

    const folder = options?.folder?.trim() || 'root';
    const storageFolder = tenantId ? `tenants/${tenantId}/${folder}` : `global/${folder}`;

    const uploaded = await this.storage.upload(
      file.buffer,
      file.originalname,
      sniffed.mimeType,
      storageFolder,
    );

    const created = await this.prisma.mediaResource.create({
      data: {
        tenantId,
        filename: uploaded.storedFilename,
        originalName: file.originalname,
        url: uploaded.url,
        publicId: uploaded.publicId,
        thumbnailUrl: sniffed.type === 'IMAGE' ? uploaded.url : null,
        type: sniffed.type,
        mimeType: sniffed.mimeType,
        sizeBytes: file.size,
        width: sniffed.width ?? null,
        height: sniffed.height ?? null,
        duration: null,
        folder,
        tags: JSON.stringify(options?.tags || []),
        metadataJson: JSON.stringify({ ext: sniffed.ext }),
      },
    });

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'media.upload',
      entityType: 'MediaResource',
      entityId: created.id,
      after: {
        originalName: created.originalName,
        mimeType: created.mimeType,
        sizeBytes: created.sizeBytes,
        folder: created.folder,
      },
    });

    return this.formatMedia(created);
  }

  async findAll(query: MediaQueryDto, tenantId: string | null) {
    const { page, limit, sort, order, type, folder, tag, search } = query;
    const safeSort = ALLOWED_SORTS.includes(sort) ? sort : 'createdAt';
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (type) where.type = type;
    if (folder) where.folder = folder;
    if (tag) where.tags = { contains: tag };
    if (search) {
      where.OR = [
        { originalName: { contains: search } },
        { filename: { contains: search } },
        { tags: { contains: search } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.mediaResource.findMany({
        where,
        orderBy: { [safeSort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.mediaResource.count({ where }),
    ]);
    return paginate(data.map(m => this.formatMedia(m)), total, page, limit);
  }

  async findByType(type: 'VIDEO' | 'IMAGE' | 'PDF', query: MediaQueryDto, tenantId: string | null) {
    return this.findAll({ ...query, type }, tenantId);
  }

  async listFolders(tenantId: string | null) {
    const rows = await this.prisma.mediaResource.findMany({
      where: tenantId ? { tenantId } : {},
      select: { folder: true },
      distinct: ['folder'],
      orderBy: { folder: 'asc' },
    });
    return rows.map(r => r.folder);
  }

  async updateMedia(id: string, body: UpdateMediaDto, callerTenantId: string | null, actorUserId?: string) {
    const media = await this.prisma.mediaResource.findUnique({ where: { id } });
    if (!media) throw new NotFoundException('Media tidak ditemukan');
    if (callerTenantId && media.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    const updated = await this.prisma.mediaResource.update({
      where: { id },
      data: {
        ...(body.folder !== undefined && { folder: body.folder.trim() || 'root' }),
        ...(body.tags !== undefined && { tags: JSON.stringify(body.tags) }),
        ...(body.duration !== undefined && { duration: body.duration }),
      },
    });

    await this.audit.log({
      tenantId: media.tenantId,
      userId: actorUserId,
      action: 'media.update',
      entityType: 'MediaResource',
      entityId: id,
      before: { folder: media.folder, tags: media.tags },
      after: { folder: updated.folder, tags: updated.tags },
    });

    return this.formatMedia(updated);
  }

  async getUsage(id: string, callerTenantId: string | null) {
    const media = await this.prisma.mediaResource.findUnique({ where: { id } });
    if (!media) throw new NotFoundException('Media tidak ditemukan');
    if (callerTenantId && media.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    const [layouts, contents] = await Promise.all([
      this.prisma.layout.findMany({
        where: {
          ...(media.tenantId ? { tenantId: media.tenantId } : {}),
          zonesJson: { contains: media.url },
        },
        select: { id: true, name: true },
      }),
      this.prisma.signageContent.findMany({
        where: {
          ...(media.tenantId ? { tenantId: media.tenantId } : {}),
          OR: [
            { videoUrls: { contains: media.url } },
            { slideUrls: { contains: media.url } },
            { backgroundUrl: { contains: media.url } },
          ],
        },
        select: { id: true, tenantId: true, clinicName: true },
      }),
    ]);

    return {
      mediaId: id,
      url: media.url,
      totalReferences: layouts.length + contents.length,
      layouts,
      signageContents: contents,
    };
  }

  async deleteMedia(id: string, callerTenantId: string | null, actorUserId?: string) {
    const media = await this.prisma.mediaResource.findUnique({ where: { id } });
    if (!media) throw new NotFoundException('Media tidak ditemukan');
    if (callerTenantId && media.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    await this.storage.delete(media.publicId || media.filename);
    await this.prisma.mediaResource.delete({ where: { id } });

    await this.audit.log({
      tenantId: media.tenantId,
      userId: actorUserId,
      action: 'media.delete',
      entityType: 'MediaResource',
      entityId: id,
      before: { filename: media.filename, url: media.url },
    });

    return { message: 'Media berhasil dihapus', id };
  }

  private formatMedia(m: any) {
    let tags: string[] = [];
    let metadata: any = {};
    try { tags = JSON.parse(m.tags || '[]'); } catch {}
    try { metadata = m.metadataJson ? JSON.parse(m.metadataJson) : {}; } catch {}
    return { ...m, tags, metadata };
  }
}
