import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { SettingsService } from '../settings/settings.service';
import { SignageGateway } from '../gateway/signage.gateway';
import { paginate } from '../common/pagination.dto';
import { CreateLayoutDto, LayoutQueryDto, UpdateLayoutDto } from './dto/layout.dto';
import { validateLayoutZones } from './layout-validator';

const ALLOWED_SORTS = ['createdAt', 'updatedAt', 'name', 'currentVersion'];

@Injectable()
export class LayoutsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private settings: SettingsService,
    private gateway: SignageGateway,
  ) {}

  async findAll(tenantId: string | null, query: LayoutQueryDto) {
    const { page, limit, sort, order, search, isTemplate, orientation } = query;
    const safeSort = ALLOWED_SORTS.includes(sort) ? sort : 'updatedAt';
    const where: any = {};

    if (tenantId) {
      where.OR = [{ tenantId }, { tenantId: null, isTemplate: true }];
    }
    if (isTemplate === 'true') where.isTemplate = true;
    if (isTemplate === 'false') where.isTemplate = false;
    if (orientation) where.orientation = orientation;
    if (search) where.name = { contains: search };

    const [data, total] = await Promise.all([
      this.prisma.layout.findMany({
        where,
        orderBy: { [safeSort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.layout.count({ where }),
    ]);

    return paginate(data.map(l => this.formatLayout(l)), total, page, limit);
  }

  async findOne(id: string, callerTenantId?: string | null) {
    const layout = await this.prisma.layout.findUnique({ where: { id } });
    if (!layout) throw new NotFoundException(`Layout ${id} tidak ditemukan`);
    if (callerTenantId && layout.tenantId !== null && layout.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }
    return this.formatLayout(layout);
  }

  async create(tenantId: string | null, body: CreateLayoutDto, actorUserId?: string) {
    const check = validateLayoutZones(body.zones);
    if (!check.valid) throw new BadRequestException(check.errors.join('; '));

    const zonesJson = JSON.stringify(body.zones);
    const canvasWidth = body.canvasWidth ?? 1920;
    const canvasHeight = body.canvasHeight ?? 1080;
    const orientation = body.orientation ?? (canvasHeight > canvasWidth ? 'PORTRAIT' : 'LANDSCAPE');

    const created = await this.prisma.layout.create({
      data: {
        tenantId,
        name: body.name.trim(),
        description: body.description || '',
        canvasWidth,
        canvasHeight,
        orientation,
        currentVersion: 1,
        status: 'PUBLISHED',
        isTemplate: body.isTemplate ?? false,
        zonesJson,
        publishedZonesJson: zonesJson,
        versions: {
          create: {
            version: 1,
            zonesJson,
            canvasWidth,
            canvasHeight,
            orientation,
            createdById: actorUserId ?? null,
            note: body.note || 'Initial version',
          },
        },
      },
    });

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'layout.create',
      entityType: 'Layout',
      entityId: created.id,
      after: { name: created.name, version: 1, zoneCount: body.zones.length },
    });

    return this.formatLayout(created);
  }

  async update(id: string, body: UpdateLayoutDto, callerTenantId: string | null, actorUserId?: string) {
    const existingRaw = await this.prisma.layout.findUnique({ where: { id } });
    if (!existingRaw) throw new NotFoundException(`Layout ${id} tidak ditemukan`);
    if (callerTenantId && existingRaw.tenantId !== callerTenantId) {
      throw new ForbiddenException('Cannot modify layout outside your tenant');
    }

    const nextZonesJson = body.zones !== undefined ? (() => {
      const check = validateLayoutZones(body.zones);
      if (!check.valid) throw new BadRequestException(check.errors.join('; '));
      return JSON.stringify(body.zones);
    })() : existingRaw.zonesJson;

    const nextWidth = body.canvasWidth ?? existingRaw.canvasWidth;
    const nextHeight = body.canvasHeight ?? existingRaw.canvasHeight;
    const nextOrient = body.orientation ?? existingRaw.orientation;
    const nextVersion = existingRaw.currentVersion + 1;
    const workflowEnabled = (await this.settings.get('content.workflow.enabled', existingRaw.tenantId)) === true;
    const nextStatus = body.status || (workflowEnabled ? 'DRAFT' : 'PUBLISHED');

    const updated = await this.prisma.$transaction(async tx => {
      await tx.layoutVersion.create({
        data: {
          layoutId: id,
          version: nextVersion,
          zonesJson: nextZonesJson,
          canvasWidth: nextWidth,
          canvasHeight: nextHeight,
          orientation: nextOrient,
          createdById: actorUserId ?? null,
          note: body.note || `Version ${nextVersion}`,
        },
      });
      return tx.layout.update({
        where: { id },
        data: {
          ...(body.name !== undefined && { name: body.name.trim() }),
          ...(body.description !== undefined && { description: body.description }),
          ...(body.isTemplate !== undefined && { isTemplate: body.isTemplate }),
          status: nextStatus,
          canvasWidth: nextWidth,
          canvasHeight: nextHeight,
          orientation: nextOrient,
          zonesJson: nextZonesJson,
          ...(nextStatus === 'PUBLISHED' ? { publishedZonesJson: nextZonesJson } : {}),
          currentVersion: nextVersion,
        },
      });
    });

    await this.audit.log({
      tenantId: existingRaw.tenantId,
      userId: actorUserId,
      action: 'layout.update',
      entityType: 'Layout',
      entityId: id,
      before: { version: existingRaw.currentVersion, name: existingRaw.name, status: existingRaw.status },
      after: { version: nextVersion, name: updated.name, status: nextStatus },
    });

    if (nextStatus === 'PUBLISHED') {
      await this.notifyAssignedScreens(id);
    }
    return this.formatLayout(updated);
  }

  async submitForReview(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.layout.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Layout ${id} tidak ditemukan`);
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');

    const updated = await this.prisma.layout.update({
      where: { id },
      data: { status: 'PENDING_REVIEW' },
    });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'layout.submit',
      entityType: 'Layout',
      entityId: id,
      before: { status: existing.status },
      after: { status: 'PENDING_REVIEW' },
    });
    return this.formatLayout(updated);
  }

  async publishOrApprove(id: string, callerTenantId: string | null, actorUserId?: string, approve = false) {
    const existing = await this.prisma.layout.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Layout ${id} tidak ditemukan`);
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');

    const workflowEnabled = (await this.settings.get('content.workflow.enabled', existing.tenantId)) === true;
    if (!approve && workflowEnabled && existing.status === 'DRAFT') {
      throw new BadRequestException('Workflow aktif — submit untuk review lalu approve terlebih dahulu');
    }

    const updated = await this.prisma.layout.update({
      where: { id },
      data: { status: 'PUBLISHED', publishedZonesJson: existing.zonesJson },
    });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: approve ? 'layout.approve' : 'layout.publish',
      entityType: 'Layout',
      entityId: id,
      before: { status: existing.status },
      after: { status: 'PUBLISHED' },
    });
    await this.notifyAssignedScreens(id);
    return this.formatLayout(updated);
  }

  async rejectToDraft(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.layout.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Layout ${id} tidak ditemukan`);
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');

    const updated = await this.prisma.layout.update({
      where: { id },
      data: { status: 'DRAFT' },
    });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'layout.reject',
      entityType: 'Layout',
      entityId: id,
      before: { status: existing.status },
      after: { status: 'DRAFT' },
    });
    return this.formatLayout(updated);
  }

  async clone(id: string, targetTenantId: string | null, newName?: string, actorUserId?: string) {
    const source = await this.findOne(id, targetTenantId);
    return this.create(
      targetTenantId,
      {
        name: newName?.trim() || `${source.name} (Copy)`,
        description: source.description,
        canvasWidth: source.canvasWidth,
        canvasHeight: source.canvasHeight,
        orientation: source.orientation as 'LANDSCAPE' | 'PORTRAIT',
        isTemplate: false,
        zones: source.zones,
        note: `Cloned from ${source.id}`,
      },
      actorUserId,
    );
  }

  async listVersions(id: string, callerTenantId: string | null) {
    await this.findOne(id, callerTenantId);
    return this.prisma.layoutVersion.findMany({
      where: { layoutId: id },
      orderBy: { version: 'desc' },
    });
  }

  async rollback(id: string, version: number, callerTenantId: string | null, actorUserId?: string) {
    const existingRaw = await this.prisma.layout.findUnique({ where: { id } });
    if (!existingRaw) throw new NotFoundException(`Layout ${id} tidak ditemukan`);
    if (callerTenantId && existingRaw.tenantId !== callerTenantId) {
      throw new ForbiddenException('Cannot rollback layout outside your tenant');
    }

    const targetVer = await this.prisma.layoutVersion.findUnique({
      where: { layoutId_version: { layoutId: id, version } },
    });
    if (!targetVer) throw new NotFoundException(`Version ${version} tidak ditemukan`);

    const nextVersion = existingRaw.currentVersion + 1;
    const updated = await this.prisma.$transaction(async tx => {
      await tx.layoutVersion.create({
        data: {
          layoutId: id,
          version: nextVersion,
          zonesJson: targetVer.zonesJson,
          canvasWidth: targetVer.canvasWidth,
          canvasHeight: targetVer.canvasHeight,
          orientation: targetVer.orientation,
          createdById: actorUserId ?? null,
          note: `Rollback to v${version}`,
        },
      });
      return tx.layout.update({
        where: { id },
        data: {
          zonesJson: targetVer.zonesJson,
          canvasWidth: targetVer.canvasWidth,
          canvasHeight: targetVer.canvasHeight,
          orientation: targetVer.orientation,
          currentVersion: nextVersion,
        },
      });
    });

    await this.audit.log({
      tenantId: existingRaw.tenantId,
      userId: actorUserId,
      action: 'layout.rollback',
      entityType: 'Layout',
      entityId: id,
      before: { version: existingRaw.currentVersion },
      after: { restoredFromVersion: version, newVersion: nextVersion },
    });

    await this.notifyAssignedScreens(id);
    return this.formatLayout(updated);
  }

  async remove(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.layout.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Layout ${id} tidak ditemukan`);
    if (callerTenantId && existing.tenantId !== callerTenantId) {
      throw new ForbiddenException('Cannot delete layout outside your tenant');
    }
    await this.prisma.layout.delete({ where: { id } });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'layout.delete',
      entityType: 'Layout',
      entityId: id,
      before: { name: existing.name },
    });
    return { message: 'Layout deleted', id };
  }

  private async notifyAssignedScreens(layoutId: string) {
    const screens = await this.prisma.screen.findMany({
      where: {
        OR: [
          { assignedLayoutId: layoutId },
          { group: { assignedLayoutId: layoutId } },
        ],
      },
      select: { id: true },
    });
    for (const s of screens) {
      this.gateway.emitScreenRefresh(s.id, { reason: 'layout_updated', layoutId });
    }
  }

  formatLayout(layout: any, publishedOnly = false) {
    let zones: any[] = [];
    const raw = publishedOnly ? (layout.publishedZonesJson || (layout.status === 'PUBLISHED' ? layout.zonesJson : '[]')) : layout.zonesJson;
    try { zones = JSON.parse(raw || '[]'); } catch {}
    const { zonesJson, publishedZonesJson, ...rest } = layout;
    return { ...rest, zones };
  }
}
