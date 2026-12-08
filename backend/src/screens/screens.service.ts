import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { SettingsService } from '../settings/settings.service';
import { SignageGateway } from '../gateway/signage.gateway';
import { LayoutsService } from '../layouts/layouts.service';
import { PaginationDto, paginate } from '../common/pagination.dto';
import {
  AssignGroupLayoutDto, CreateScreenDto, CreateScreenGroupDto, DeviceErrorDto, DeviceHeartbeatDto,
  PairDeviceDto, RequestPairingCodeDto, ScreenQueryDto,
  UpdateScreenDto, UpdateScreenGroupDto,
} from './dto/screen.dto';
import { hashDeviceToken } from './device-auth.guard';
import { resolveSchedule, ResolvablePlaylist, ResolvableAdPlacement } from '../playlists/schedule-resolver';
import * as crypto from 'crypto';

const PAIRING_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALLOWED_SCREEN_SORTS = ['createdAt', 'updatedAt', 'name', 'status', 'lastSeenAt'];
const ALLOWED_GROUP_SORTS = ['createdAt', 'updatedAt', 'name'];

@Injectable()
export class ScreensService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private settings: SettingsService,
    private gateway: SignageGateway,
    private layouts: LayoutsService,
  ) {}

  // ── Screen Groups ───────────────────────────────────────
  async findAllGroups(tenantId: string | null, query: PaginationDto & { search?: string }) {
    const { page, limit, sort, order, search } = query;
    const safeSort = ALLOWED_GROUP_SORTS.includes(sort) ? sort : 'createdAt';
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (search) where.name = { contains: search };

    const [data, total] = await Promise.all([
      this.prisma.screenGroup.findMany({
        where,
        include: {
          assignedLayout: { select: { id: true, name: true, orientation: true } },
          _count: { select: { screens: true } },
        },
        orderBy: { [safeSort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.screenGroup.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async createGroup(tenantId: string, body: CreateScreenGroupDto, actorUserId?: string) {
    const existing = await this.prisma.screenGroup.findFirst({
      where: { tenantId, name: body.name.trim() },
    });
    if (existing) throw new ConflictException(`Group '${body.name}' sudah ada`);

    if (body.assignedLayoutId) {
      await this.layouts.findOne(body.assignedLayoutId, tenantId);
    }

    const created = await this.prisma.screenGroup.create({
      data: {
        tenantId,
        name: body.name.trim(),
        description: body.description || '',
        assignedLayoutId: body.assignedLayoutId || null,
        isVideoWall: body.isVideoWall ?? false,
        wallRows: body.wallRows ?? 1,
        wallCols: body.wallCols ?? 1,
      },
    });

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'screen_group.create',
      entityType: 'ScreenGroup',
      entityId: created.id,
      after: created,
    });
    return created;
  }

  async updateGroup(id: string, body: UpdateScreenGroupDto, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.screenGroup.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Screen group tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    if (body.assignedLayoutId) {
      await this.layouts.findOne(body.assignedLayoutId, existing.tenantId);
    }

    const updated = await this.prisma.screenGroup.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.description !== undefined && { description: body.description }),
        ...(body.assignedLayoutId !== undefined && { assignedLayoutId: body.assignedLayoutId }),
        ...(body.isVideoWall !== undefined && { isVideoWall: body.isVideoWall }),
        ...(body.wallRows !== undefined && { wallRows: body.wallRows }),
        ...(body.wallCols !== undefined && { wallCols: body.wallCols }),
      },
    });

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'screen_group.update',
      entityType: 'ScreenGroup',
      entityId: id,
      before: existing,
      after: updated,
    });
    return updated;
  }

  async deleteGroup(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.screenGroup.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Screen group tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }
    await this.prisma.screenGroup.delete({ where: { id } });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'screen_group.delete',
      entityType: 'ScreenGroup',
      entityId: id,
      before: { name: existing.name },
    });
    return { message: 'Screen group deleted', id };
  }

  async assignLayoutToGroup(
    groupId: string,
    body: AssignGroupLayoutDto,
    callerTenantId: string | null,
    actorUserId?: string,
  ) {
    const group = await this.prisma.screenGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Screen group tidak ditemukan');
    if (callerTenantId && group.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    await this.layouts.findOne(body.layoutId, group.tenantId);

    await this.prisma.screenGroup.update({
      where: { id: groupId },
      data: { assignedLayoutId: body.layoutId },
    });

    const applyToScreens = body.applyToScreens !== false;
    if (applyToScreens) {
      await this.prisma.screen.updateMany({
        where: { groupId, tenantId: group.tenantId },
        data: { assignedLayoutId: body.layoutId },
      });
    }

    const screens = await this.prisma.screen.findMany({
      where: { groupId, tenantId: group.tenantId },
      select: { id: true },
    });
    for (const s of screens) {
      this.gateway.emitScreenRefresh(s.id, { reason: 'group_layout_assigned', layoutId: body.layoutId });
    }

    await this.audit.log({
      tenantId: group.tenantId,
      userId: actorUserId,
      action: 'screen_group.assign_layout',
      entityType: 'ScreenGroup',
      entityId: groupId,
      after: { layoutId: body.layoutId, applyToScreens, screenCount: screens.length },
    });
    return { message: 'Layout assigned to group', groupId, layoutId: body.layoutId, affectedScreens: screens.length };
  }

  // ── Screens ─────────────────────────────────────────────
  async findAllScreens(tenantId: string | null, query: ScreenQueryDto) {
    const { page, limit, sort, order, search, groupId, status, orientation } = query;
    const safeSort = ALLOWED_SCREEN_SORTS.includes(sort) ? sort : 'createdAt';
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (groupId) where.groupId = groupId;
    if (status) where.status = status;
    if (orientation) where.orientation = orientation;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { location: { contains: search } },
        { tags: { contains: search } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.screen.findMany({
        where,
        include: {
          group: { select: { id: true, name: true, assignedLayoutId: true } },
          assignedLayout: { select: { id: true, name: true, orientation: true, currentVersion: true } },
          deviceTokens: { where: { revokedAt: null }, select: { id: true, lastUsedAt: true, createdAt: true } },
        },
        orderBy: { [safeSort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.screen.count({ where }),
    ]);

    return paginate(data.map(s => this.formatScreen(s)), total, page, limit);
  }

  async findOneScreen(id: string, callerTenantId?: string | null) {
    const screen = await this.prisma.screen.findUnique({
      where: { id },
      include: {
        group: true,
        assignedLayout: true,
        deviceTokens: { where: { revokedAt: null }, select: { id: true, label: true, lastUsedAt: true, createdAt: true } },
      },
    });
    if (!screen) throw new NotFoundException(`Screen ${id} tidak ditemukan`);
    if (callerTenantId && screen.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }
    return this.formatScreen(screen);
  }

  async createScreen(tenantId: string, body: CreateScreenDto, actorUserId?: string) {
    if (body.assignedLayoutId) await this.layouts.findOne(body.assignedLayoutId, tenantId);
    if (body.groupId) {
      const grp = await this.prisma.screenGroup.findUnique({ where: { id: body.groupId } });
      if (!grp || grp.tenantId !== tenantId) throw new BadRequestException('Invalid screen group');
    }

    const width = body.width ?? 1920;
    const height = body.height ?? 1080;
    const orientation = body.orientation ?? (height > width ? 'PORTRAIT' : 'LANDSCAPE');

    const created = await this.prisma.screen.create({
      data: {
        tenantId,
        name: body.name.trim(),
        location: body.location || '',
        tags: JSON.stringify(body.tags || []),
        groupId: body.groupId || null,
        width,
        height,
        orientation,
        timezone: body.timezone || 'Asia/Jakarta',
        assignedLayoutId: body.assignedLayoutId || null,
        wallRow: body.wallRow ?? null,
        wallCol: body.wallCol ?? null,
        bezelPx: body.bezelPx ?? 0,
        status: 'UNPAIRED',
      },
      include: { group: true, assignedLayout: true, deviceTokens: true },
    });

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'screen.create',
      entityType: 'Screen',
      entityId: created.id,
      after: { name: created.name, orientation: created.orientation, timezone: created.timezone },
    });
    return this.formatScreen(created);
  }

  async updateScreen(id: string, body: UpdateScreenDto, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.screen.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Screen ${id} tidak ditemukan`);
    if (callerTenantId && existing.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    if (body.assignedLayoutId) await this.layouts.findOne(body.assignedLayoutId, existing.tenantId);

    const updated = await this.prisma.screen.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.location !== undefined && { location: body.location }),
        ...(body.tags !== undefined && { tags: JSON.stringify(body.tags) }),
        ...(body.groupId !== undefined && { groupId: body.groupId }),
        ...(body.width !== undefined && { width: body.width }),
        ...(body.height !== undefined && { height: body.height }),
        ...(body.orientation !== undefined && { orientation: body.orientation }),
        ...(body.timezone !== undefined && { timezone: body.timezone }),
        ...(body.assignedLayoutId !== undefined && { assignedLayoutId: body.assignedLayoutId }),
        ...(body.wallRow !== undefined && { wallRow: body.wallRow }),
        ...(body.wallCol !== undefined && { wallCol: body.wallCol }),
        ...(body.bezelPx !== undefined && { bezelPx: body.bezelPx }),
      },
      include: { group: true, assignedLayout: true, deviceTokens: { where: { revokedAt: null } } },
    });

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'screen.update',
      entityType: 'Screen',
      entityId: id,
      before: { name: existing.name, assignedLayoutId: existing.assignedLayoutId },
      after: { name: updated.name, assignedLayoutId: updated.assignedLayoutId },
    });

    this.gateway.emitScreenRefresh(id, { reason: 'screen_updated' });
    return this.formatScreen(updated);
  }

  async deleteScreen(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.screen.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Screen ${id} tidak ditemukan`);
    if (callerTenantId && existing.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }
    await this.prisma.screen.delete({ where: { id } });
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'screen.delete',
      entityType: 'Screen',
      entityId: id,
      before: { name: existing.name },
    });
    return { message: 'Screen deleted', id };
  }

  async assignLayoutToScreen(
    screenId: string,
    layoutId: string | null,
    callerTenantId: string | null,
    actorUserId?: string,
  ) {
    return this.updateScreen(screenId, { assignedLayoutId: layoutId }, callerTenantId, actorUserId);
  }

  // ── Device Pairing ──────────────────────────────────────
  async requestPairingCode(body: RequestPairingCodeDto) {
    const expiryMin = Number(await this.settings.get('device.pairing.expiryMin', null)) || 10;
    const expiresAt = new Date(Date.now() + expiryMin * 60 * 1000);

    let code = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = Array.from({ length: 6 }, () =>
        PAIRING_CHARS[Math.floor(Math.random() * PAIRING_CHARS.length)],
      ).join('');
      const clash = await this.prisma.devicePairing.findUnique({ where: { code: candidate } });
      if (!clash) { code = candidate; break; }
    }
    if (!code) code = crypto.randomBytes(4).toString('hex').toUpperCase();

    const record = await this.prisma.devicePairing.create({
      data: {
        code,
        status: 'PENDING',
        metaJson: body.meta ? JSON.stringify(body.meta) : null,
        expiresAt,
      },
    });

    return { code: record.code, expiresAt: record.expiresAt };
  }

  async pollPairingCode(code: string) {
    const clean = code.trim().toUpperCase();
    const record = await this.prisma.devicePairing.findUnique({ where: { code: clean } });
    if (!record) throw new NotFoundException('Pairing code tidak ditemukan');

    if (record.status === 'PENDING' && record.expiresAt < new Date()) {
      await this.prisma.devicePairing.update({
        where: { id: record.id },
        data: { status: 'EXPIRED' },
      });
      return { status: 'EXPIRED' };
    }

    if (record.status === 'CLAIMED' && record.deviceTokenPlain) {
      const rawToken = record.deviceTokenPlain;
      // Clear plain token after first pickup so it cannot be read again
      await this.prisma.devicePairing.update({
        where: { id: record.id },
        data: { deviceTokenPlain: null },
      });
      return {
        status: 'CLAIMED',
        screenId: record.screenId,
        tenantId: record.tenantId,
        deviceToken: rawToken,
      };
    }

    return {
      status: record.status,
      screenId: record.screenId,
      tenantId: record.tenantId,
      expiresAt: record.expiresAt,
    };
  }

  async pairDevice(body: PairDeviceDto, callerTenantId: string | null, actorUserId?: string) {
    const cleanCode = body.code.trim().toUpperCase();
    const pairing = await this.prisma.devicePairing.findUnique({ where: { code: cleanCode } });
    if (!pairing) throw new NotFoundException('Kode pairing tidak ditemukan');
    if (pairing.status === 'CLAIMED') throw new BadRequestException('Kode pairing sudah digunakan');
    if (pairing.expiresAt < new Date()) {
      await this.prisma.devicePairing.update({ where: { id: pairing.id }, data: { status: 'EXPIRED' } });
      throw new BadRequestException('Kode pairing sudah kadaluarsa');
    }

    const screen = await this.prisma.screen.findUnique({ where: { id: body.screenId } });
    if (!screen) throw new NotFoundException('Screen tidak ditemukan');
    if (callerTenantId && screen.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    const rawToken = `dev_${crypto.randomBytes(32).toString('hex')}`;
    const tokenHash = hashDeviceToken(rawToken);

    await this.prisma.$transaction(async tx => {
      // Revoke existing active tokens for clean re-pair
      await tx.deviceToken.updateMany({
        where: { screenId: screen.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.deviceToken.create({
        data: {
          screenId: screen.id,
          tenantId: screen.tenantId,
          tokenHash,
          label: body.label || 'Web Player',
        },
      });
      await tx.devicePairing.update({
        where: { id: pairing.id },
        data: {
          status: 'CLAIMED',
          screenId: screen.id,
          tenantId: screen.tenantId,
          deviceTokenPlain: rawToken,
          claimedAt: new Date(),
        },
      });
      await tx.screen.update({
        where: { id: screen.id },
        data: { status: 'IDLE', lastSeenAt: new Date() },
      });
    });

    await this.audit.log({
      tenantId: screen.tenantId,
      userId: actorUserId,
      action: 'screen.pair',
      entityType: 'Screen',
      entityId: screen.id,
      after: { code: cleanCode, screenName: screen.name },
    });

    return { paired: true, screenId: screen.id, tenantId: screen.tenantId };
  }

  async revokeDeviceTokens(screenId: string, callerTenantId: string | null, actorUserId?: string) {
    const screen = await this.prisma.screen.findUnique({ where: { id: screenId } });
    if (!screen) throw new NotFoundException('Screen tidak ditemukan');
    if (callerTenantId && screen.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    await this.prisma.$transaction([
      this.prisma.deviceToken.updateMany({
        where: { screenId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.screen.update({
        where: { id: screenId },
        data: { status: 'UNPAIRED' },
      }),
    ]);

    await this.audit.log({
      tenantId: screen.tenantId,
      userId: actorUserId,
      action: 'screen.revoke_token',
      entityType: 'Screen',
      entityId: screenId,
    });

    return { message: 'Device token revoked', screenId };
  }

  async getDeviceBootstrap(screenId: string) {
    const screen = await this.prisma.screen.findUnique({
      where: { id: screenId },
      include: {
        tenant: true,
        group: { include: { assignedLayout: true } },
        assignedLayout: true,
      },
    });
    if (!screen) throw new NotFoundException('Screen tidak ditemukan');

    const effectiveLayoutRaw = screen.assignedLayout || screen.group?.assignedLayout || null;
    const layout = effectiveLayoutRaw ? this.layouts.formatLayout(effectiveLayoutRaw, true) : null;
    const publicSettings = await this.settings.listPublic(screen.tenantId);

    // Collect bound published playlists
    const playlistIds: string[] = Array.from(
      new Set(
        (layout?.zones || [])
          .map((z: any) => z.playlistId)
          .filter((pid: any): pid is string => typeof pid === 'string' && pid.length > 0),
      ),
    );
    const playlistRows = playlistIds.length
      ? await this.prisma.playlist.findMany({
          where: { id: { in: playlistIds }, tenantId: screen.tenantId, status: 'PUBLISHED' },
        })
      : [];

    const playlists: Record<string, ResolvablePlaylist> = {};
    for (const row of playlistRows) {
      if (row.publishedSnapshotJson) {
        try { playlists[row.id] = JSON.parse(row.publishedSnapshotJson); } catch {}
      }
    }

    const overrideRows = await this.prisma.emergencyOverride.findMany({
      where: {
        tenantId: screen.tenantId,
        isActive: true,
        expiresAt: { gt: new Date() },
      },
    });
    const overrides = overrideRows.map(o => ({
      ...o,
      config: (() => { try { return JSON.parse(o.configJson || '{}'); } catch { return {}; } })(),
    }));

    const adRows = await this.prisma.adPlacement.findMany({
      where: {
        tenantId: screen.tenantId,
        status: 'active',
        approvalStatus: 'PUBLISHED',
      },
      include: { creative: true },
    });
    const ads: ResolvableAdPlacement[] = adRows.map(a => ({
      id: a.id,
      creativeId: a.creativeId,
      widgetKey: a.creative?.widgetKey || 'image',
      config: (() => { try { return JSON.parse(a.creative?.configJson || '{}'); } catch { return {}; } })(),
      targetType: a.targetType,
      targetId: a.targetId,
      layoutId: a.layoutId,
      zoneId: a.zoneId,
      startDate: a.startDate,
      endDate: a.endDate,
      daysOfWeek: (() => { try { return JSON.parse(a.daysOfWeekJson || '[]'); } catch { return []; } })(),
      timeSlots: (() => { try { return JSON.parse(a.timeSlotsJson || '[]'); } catch { return []; } })(),
      durationSec: a.durationSec,
      frequency: a.frequency,
      rotationRule: a.rotationRule,
      priority: a.priority,
      status: a.status,
      approvalStatus: a.approvalStatus,
    }));

    const now = new Date();
    const resolvedZones: Record<string, any> = {};
    for (const z of layout?.zones || []) {
      const pl = z.playlistId ? playlists[z.playlistId] || null : null;
      resolvedZones[z.id] = resolveSchedule({
        screen: { id: screen.id, groupId: screen.groupId, timezone: screen.timezone },
        zoneId: z.id,
        layoutId: layout?.id,
        playlist: pl,
        overrides,
        ads,
        currentTime: now,
      });
    }

    return {
      screen: this.formatScreen(screen),
      tenant: screen.tenant,
      layout,
      playlists,
      overrides,
      ads,
      resolvedZones,
      settings: publicSettings,
    };
  }

  async recordHeartbeat(
    screenId: string,
    tenantId: string,
    body: DeviceHeartbeatDto,
    ipAddress?: string,
  ) {
    const now = new Date();
    const updated = await this.prisma.screen.update({
      where: { id: screenId },
      data: {
        status: 'ONLINE',
        lastSeenAt: now,
        ...(body.appVersion !== undefined && { appVersion: body.appVersion }),
        ...(body.width !== undefined && { width: body.width }),
        ...(body.height !== undefined && { height: body.height }),
        ...(ipAddress ? { ipAddress } : {}),
        ...(body.currentPlaying !== undefined && {
          currentPlayingJson: JSON.stringify(body.currentPlaying),
        }),
      },
    });
    this.gateway.emitScreenStatus(tenantId, {
      screenId,
      status: 'ONLINE',
      lastSeenAt: now.toISOString(),
      currentPlaying: body.currentPlaying || null,
      appVersion: updated.appVersion,
      ipAddress: updated.ipAddress,
    });
    return { ok: true, ts: now.toISOString() };
  }

  async recordDeviceError(screenId: string, tenantId: string, body: DeviceErrorDto) {
    return this.prisma.playerErrorLog.create({
      data: {
        screenId,
        tenantId,
        message: body.message.slice(0, 2000),
        stack: body.stack ? body.stack.slice(0, 8000) : null,
        context: body.context ? JSON.stringify(body.context) : null,
      },
    });
  }

  private formatScreen(screen: any) {
    let tags: string[] = [];
    try { tags = JSON.parse(screen.tags || '[]'); } catch {}
    return {
      ...screen,
      tags,
      isPaired: Array.isArray(screen.deviceTokens) ? screen.deviceTokens.length > 0 : undefined,
    };
  }
}
