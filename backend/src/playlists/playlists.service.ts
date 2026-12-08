import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { SettingsService } from '../settings/settings.service';
import { SignageGateway } from '../gateway/signage.gateway';
import { paginate } from '../common/pagination.dto';
import {
  CreatePlaylistDto, PlaylistQueryDto, ResolvePlaylistPreviewDto, UpdatePlaylistDto,
} from './dto/playlist.dto';
import { ResolvablePlaylist, resolveSchedule } from './schedule-resolver';

const ALLOWED_SORTS = ['createdAt', 'updatedAt', 'name', 'status'];

@Injectable()
export class PlaylistsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private settings: SettingsService,
    private gateway: SignageGateway,
  ) {}

  async findAll(tenantId: string | null, query: PlaylistQueryDto) {
    const { page, limit, sort, order, search, status } = query;
    const safeSort = ALLOWED_SORTS.includes(sort) ? sort : 'updatedAt';
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (status) where.status = status;
    if (search) where.name = { contains: search };

    const [data, total] = await Promise.all([
      this.prisma.playlist.findMany({
        where,
        include: { items: { orderBy: { orderIndex: 'asc' } } },
        orderBy: { [safeSort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.playlist.count({ where }),
    ]);

    return paginate(data.map(p => this.formatPlaylist(p)), total, page, limit);
  }

  async findOne(id: string, callerTenantId?: string | null) {
    const pl = await this.prisma.playlist.findUnique({
      where: { id },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!pl) throw new NotFoundException(`Playlist ${id} tidak ditemukan`);
    if (callerTenantId && pl.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }
    return this.formatPlaylist(pl);
  }

  async create(tenantId: string, body: CreatePlaylistDto, actorUserId?: string) {
    const workflowEnabled = (await this.settings.get('content.workflow.enabled', tenantId)) === true;
    const initialStatus = workflowEnabled ? 'DRAFT' : 'PUBLISHED';

    const created = await this.prisma.playlist.create({
      data: {
        tenantId,
        name: body.name.trim(),
        description: body.description || '',
        loop: body.loop ?? true,
        defaultTransition: body.defaultTransition || 'fade',
        fallbackWidgetKey: body.fallbackWidgetKey || null,
        fallbackConfigJson: body.fallbackConfig ? JSON.stringify(body.fallbackConfig) : null,
        scheduleJson: body.schedule ? JSON.stringify(body.schedule) : null,
        status: initialStatus,
        items: {
          create: (body.items || []).map((it, idx) => ({
            orderIndex: idx,
            widgetKey: it.widgetKey,
            configJson: JSON.stringify(it.config || {}),
            durationSec: it.durationSec ?? 10,
            transition: it.transition || body.defaultTransition || 'fade',
            scheduleJson: it.schedule ? JSON.stringify(it.schedule) : null,
            isEnabled: it.isEnabled ?? true,
          })),
        },
      },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });

    if (initialStatus === 'PUBLISHED') {
      const snap = JSON.stringify(this.toResolvable(this.formatPlaylist(created)));
      await this.prisma.playlist.update({ where: { id: created.id }, data: { publishedSnapshotJson: snap } });
      created.publishedSnapshotJson = snap;
    }

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'playlist.create',
      entityType: 'Playlist',
      entityId: created.id,
      after: { name: created.name, itemCount: created.items.length, status: created.status },
    });

    return this.formatPlaylist(created);
  }

  async update(id: string, body: UpdatePlaylistDto, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.playlist.findUnique({
      where: { id },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!existing) throw new NotFoundException(`Playlist ${id} tidak ditemukan`);
    if (callerTenantId && existing.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    const workflowEnabled = (await this.settings.get('content.workflow.enabled', existing.tenantId)) === true;
    const nextStatus = workflowEnabled ? 'DRAFT' : 'PUBLISHED';

    const updated = await this.prisma.$transaction(async tx => {
      if (body.items !== undefined) {
        await tx.playlistItem.deleteMany({ where: { playlistId: id } });
        if (body.items.length) {
          await tx.playlistItem.createMany({
            data: body.items.map((it, idx) => ({
              playlistId: id,
              orderIndex: idx,
              widgetKey: it.widgetKey,
              configJson: JSON.stringify(it.config || {}),
              durationSec: it.durationSec ?? 10,
              transition: it.transition || body.defaultTransition || existing.defaultTransition,
              scheduleJson: it.schedule ? JSON.stringify(it.schedule) : null,
              isEnabled: it.isEnabled ?? true,
            })),
          });
        }
      }
      return tx.playlist.update({
        where: { id },
        data: {
          ...(body.name !== undefined && { name: body.name.trim() }),
          ...(body.description !== undefined && { description: body.description }),
          ...(body.loop !== undefined && { loop: body.loop }),
          ...(body.defaultTransition !== undefined && { defaultTransition: body.defaultTransition }),
          ...(body.fallbackWidgetKey !== undefined && { fallbackWidgetKey: body.fallbackWidgetKey }),
          ...(body.fallbackConfig !== undefined && {
            fallbackConfigJson: body.fallbackConfig ? JSON.stringify(body.fallbackConfig) : null,
          }),
          ...(body.schedule !== undefined && {
            scheduleJson: body.schedule ? JSON.stringify(body.schedule) : null,
          }),
          status: nextStatus,
        },
        include: { items: { orderBy: { orderIndex: 'asc' } } },
      });
    });

    if (nextStatus === 'PUBLISHED') {
      const snap = JSON.stringify(this.toResolvable(this.formatPlaylist(updated)));
      await this.prisma.playlist.update({ where: { id }, data: { publishedSnapshotJson: snap } });
      updated.publishedSnapshotJson = snap;
      await this.notifyBoundScreens(existing.tenantId, id);
    }

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'playlist.update',
      entityType: 'Playlist',
      entityId: id,
      before: { name: existing.name, status: existing.status },
      after: { name: updated.name, status: nextStatus, itemCount: updated.items.length },
    });

    return this.formatPlaylist(updated);
  }

  async submitForReview(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.findOne(id, callerTenantId);
    const updated = await this.prisma.playlist.update({
      where: { id },
      data: { status: 'PENDING_REVIEW' },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'playlist.submit',
      entityType: 'Playlist',
      entityId: id,
      before: { status: existing.status },
      after: { status: 'PENDING_REVIEW' },
    });
    return this.formatPlaylist(updated);
  }

  async publishOrApprove(id: string, callerTenantId: string | null, actorUserId?: string, approve = false) {
    const existing = await this.findOne(id, callerTenantId);
    const workflowEnabled = (await this.settings.get('content.workflow.enabled', existing.tenantId)) === true;
    if (!approve && workflowEnabled && existing.status === 'DRAFT') {
      throw new BadRequestException('Workflow aktif — submit untuk review lalu approve terlebih dahulu');
    }

    const snap = JSON.stringify(this.toResolvable(existing));
    const updated = await this.prisma.playlist.update({
      where: { id },
      data: { status: 'PUBLISHED', publishedSnapshotJson: snap },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: approve ? 'playlist.approve' : 'playlist.publish',
      entityType: 'Playlist',
      entityId: id,
      before: { status: existing.status },
      after: { status: 'PUBLISHED' },
    });

    await this.notifyBoundScreens(existing.tenantId, id);
    return this.formatPlaylist(updated);
  }

  async rejectToDraft(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.findOne(id, callerTenantId);
    const updated = await this.prisma.playlist.update({
      where: { id },
      data: { status: 'DRAFT' },
      include: { items: { orderBy: { orderIndex: 'asc' } } },
    });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'playlist.reject',
      entityType: 'Playlist',
      entityId: id,
      before: { status: existing.status },
      after: { status: 'DRAFT' },
    });
    return this.formatPlaylist(updated);
  }

  async remove(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.findOne(id, callerTenantId);
    await this.prisma.playlist.delete({ where: { id } });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'playlist.delete',
      entityType: 'Playlist',
      entityId: id,
      before: { name: existing.name },
    });
    return { message: 'Playlist deleted', id };
  }

  async previewResolve(id: string, body: ResolvePlaylistPreviewDto, callerTenantId: string | null) {
    const pl = await this.findOne(id, callerTenantId);
    let screen: { id: string; groupId?: string | null; timezone: string } = {
      id: body.screenId || 'preview',
      groupId: null,
      timezone: body.timezone || 'Asia/Jakarta',
    };
    if (body.screenId) {
      const s = await this.prisma.screen.findUnique({ where: { id: body.screenId } });
      if (s && (!callerTenantId || s.tenantId === callerTenantId)) {
        screen = { id: s.id, groupId: s.groupId, timezone: body.timezone || s.timezone };
      }
    }

    const overrides = await this.prisma.emergencyOverride.findMany({
      where: { tenantId: pl.tenantId, isActive: true },
    });

    const resolvable: ResolvablePlaylist | null = body.publishedOnly
      ? this.getPublishedSnapshot(pl)
      : this.toResolvable(pl);

    return resolveSchedule({
      screen,
      playlist: resolvable,
      overrides: overrides.map(o => ({
        ...o,
        config: this.safeParse(o.configJson, {}),
      })),
      currentTime: body.at ? new Date(body.at) : new Date(),
    });
  }

  getPublishedSnapshot(pl: any): ResolvablePlaylist | null {
    if (pl.publishedSnapshotJson) {
      return this.safeParse(pl.publishedSnapshotJson, null);
    }
    if (pl.status === 'PUBLISHED') {
      return this.toResolvable(pl);
    }
    return null;
  }

  toResolvable(pl: any): ResolvablePlaylist {
    return {
      id: pl.id,
      loop: pl.loop,
      defaultTransition: pl.defaultTransition || 'fade',
      fallbackWidgetKey: pl.fallbackWidgetKey || null,
      fallbackConfig: pl.fallbackConfig || null,
      schedule: pl.schedule || null,
      items: (pl.items || []).map((it: any) => ({
        id: it.id,
        orderIndex: it.orderIndex,
        widgetKey: it.widgetKey,
        config: it.config || {},
        durationSec: it.durationSec || 10,
        transition: it.transition || 'fade',
        schedule: it.schedule || null,
        isEnabled: it.isEnabled !== false,
      })),
    };
  }

  private async notifyBoundScreens(tenantId: string, playlistId: string) {
    const layouts = await this.prisma.layout.findMany({
      where: { tenantId, publishedZonesJson: { contains: playlistId } },
      select: { id: true },
    });
    if (!layouts.length) return;
    const layoutIds = layouts.map(l => l.id);
    const screens = await this.prisma.screen.findMany({
      where: {
        tenantId,
        OR: [
          { assignedLayoutId: { in: layoutIds } },
          { group: { assignedLayoutId: { in: layoutIds } } },
        ],
      },
      select: { id: true },
    });
    for (const s of screens) {
      this.gateway.emitScreenRefresh(s.id, { reason: 'playlist_published', playlistId });
    }
  }

  formatPlaylist(pl: any) {
    return {
      ...pl,
      fallbackConfig: this.safeParse(pl.fallbackConfigJson, null),
      schedule: this.safeParse(pl.scheduleJson, null),
      items: (pl.items || []).map((it: any) => ({
        ...it,
        config: this.safeParse(it.configJson, {}),
        schedule: this.safeParse(it.scheduleJson, null),
      })),
    };
  }

  private safeParse(raw: string | null | undefined, fallback: any) {
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch { return fallback; }
  }
}
