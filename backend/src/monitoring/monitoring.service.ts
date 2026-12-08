import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { SettingsService } from '../settings/settings.service';
import { AuditService } from '../audit/audit.service';
import { SignageGateway } from '../gateway/signage.gateway';
import { PaginationDto, paginate } from '../common/pagination.dto';
import { assertSafePublicUrl } from '../common/security/ssrf-guard';
import { sendSmtpEmail } from './smtp-mailer';

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger('MonitoringService');

  constructor(
    private prisma: PrismaService,
    private settings: SettingsService,
    private audit: AuditService,
    private gateway: SignageGateway,
  ) {}

  async getUserScopeFilter(userId: string) {
    const accesses = await this.prisma.userScreenAccess.findMany({ where: { userId } });
    if (!accesses.length) return null; // Unrestricted within tenant
    const screenIds = accesses.filter(a => a.scopeType === 'SCREEN').map(a => a.targetId);
    const groupIds = accesses.filter(a => a.scopeType === 'GROUP').map(a => a.targetId);
    return { screenIds, groupIds };
  }

  private applyScopeToScreenWhere(where: any, scope: { screenIds: string[]; groupIds: string[] } | null) {
    if (!scope) return where;
    const orList: any[] = [];
    if (scope.screenIds.length) orList.push({ id: { in: scope.screenIds } });
    if (scope.groupIds.length) orList.push({ groupId: { in: scope.groupIds } });
    if (!orList.length) orList.push({ id: '__none__' });
    return { ...where, AND: [{ OR: orList }] };
  }

  async getScreensDashboard(
    tenantId: string | null,
    userId: string,
    query: PaginationDto & { groupId?: string; location?: string; status?: string; search?: string },
  ) {
    const scope = await this.getUserScopeFilter(userId);
    const baseWhere: any = {};
    if (tenantId) baseWhere.tenantId = tenantId;
    if (query.groupId) baseWhere.groupId = query.groupId;
    if (query.location) baseWhere.location = { contains: query.location };
    if (query.status) baseWhere.status = query.status;
    if (query.search) {
      baseWhere.OR = [
        { name: { contains: query.search } },
        { location: { contains: query.search } },
        { ipAddress: { contains: query.search } },
      ];
    }

    const scopedWhere = this.applyScopeToScreenWhere(baseWhere, scope);
    const summaryBase = this.applyScopeToScreenWhere(tenantId ? { tenantId } : {}, scope);

    const [screens, total, allForSummary] = await Promise.all([
      this.prisma.screen.findMany({
        where: scopedWhere,
        include: {
          group: { select: { id: true, name: true } },
          assignedLayout: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: query.order || 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.screen.count({ where: scopedWhere }),
      this.prisma.screen.findMany({ where: summaryBase, select: { status: true } }),
    ]);

    const summary = {
      total: allForSummary.length,
      online: allForSummary.filter(s => s.status === 'ONLINE').length,
      offline: allForSummary.filter(s => s.status === 'OFFLINE').length,
      idle: allForSummary.filter(s => s.status === 'IDLE').length,
      unpaired: allForSummary.filter(s => s.status === 'UNPAIRED').length,
    };

    const data = screens.map(s => ({
      ...s,
      currentPlaying: (() => {
        try { return s.currentPlayingJson ? JSON.parse(s.currentPlayingJson) : null; }
        catch { return null; }
      })(),
    }));

    return { ...paginate(data, total, query.page, query.limit), summary };
  }

  async detectOfflineScreens(now = new Date()) {
    const candidates = await this.prisma.screen.findMany({
      where: { status: { in: ['ONLINE', 'IDLE'] }, lastSeenAt: { not: null } },
    });

    const thresholdCache = new Map<string, number>();
    let markedOffline = 0;

    for (const screen of candidates) {
      let thresholdSec = thresholdCache.get(screen.tenantId);
      if (thresholdSec === undefined) {
        thresholdSec = Number(await this.settings.get('monitoring.offlineThresholdSec', screen.tenantId)) || 90;
        thresholdCache.set(screen.tenantId, thresholdSec);
      }

      const cutoff = new Date(now.getTime() - thresholdSec * 1000);
      if (screen.lastSeenAt && screen.lastSeenAt < cutoff) {
        await this.prisma.screen.update({
          where: { id: screen.id },
          data: { status: 'OFFLINE' },
        });
        this.gateway.emitScreenStatus(screen.tenantId, {
          screenId: screen.id,
          status: 'OFFLINE',
          lastSeenAt: screen.lastSeenAt.toISOString(),
          via: 'threshold_job',
        });
        await this.dispatchOfflineAlert(screen, thresholdSec, now);
        markedOffline++;
      }
    }
    return { checked: candidates.length, markedOffline };
  }

  async dispatchOfflineAlert(screen: any, thresholdSec: number, now = new Date()) {
    const cooldownMin = Number(await this.settings.get('monitoring.alertCooldownMin', screen.tenantId)) || 15;
    if (screen.lastAlertedAt) {
      const cooldownMs = cooldownMin * 60 * 1000;
      if (now.getTime() - new Date(screen.lastAlertedAt).getTime() < cooldownMs) {
        return null; // Deduplicated within cooldown window
      }
    }

    const channels = ['in_app'];
    const msg = `Screen "${screen.name}" (${screen.location || screen.id}) is OFFLINE (no heartbeat for >${thresholdSec}s)`;

    // Optional Webhook
    const webhookUrl = await this.settings.get('monitoring.webhookUrl', screen.tenantId);
    if (webhookUrl && typeof webhookUrl === 'string' && webhookUrl.trim()) {
      try {
        await assertSafePublicUrl(webhookUrl.trim());
        await fetch(webhookUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'SCREEN_OFFLINE',
            tenantId: screen.tenantId,
            screenId: screen.id,
            screenName: screen.name,
            message: msg,
            ts: now.toISOString(),
          }),
          signal: AbortSignal.timeout(5000),
        });
        channels.push('webhook');
      } catch (err: any) {
        this.logger.warn(`Webhook alert failed for ${screen.id}: ${err.message}`);
      }
    }

    // Optional SMTP Email
    const alertEmailsRaw = await this.settings.get('monitoring.alertEmails', screen.tenantId);
    const smtpHost = await this.settings.get('smtp.host', screen.tenantId);
    if (alertEmailsRaw && smtpHost) {
      const recipients = String(alertEmailsRaw).split(',').map(s => s.trim()).filter(Boolean);
      if (recipients.length) {
        try {
          await sendSmtpEmail(
            {
              host: String(smtpHost),
              port: Number(await this.settings.get('smtp.port', screen.tenantId)) || 587,
              user: (await this.settings.get('smtp.user', screen.tenantId)) || undefined,
              pass: (await this.settings.get('smtp.pass', screen.tenantId)) || undefined,
              from: String((await this.settings.get('smtp.from', screen.tenantId)) || 'noreply@signage.local'),
            },
            recipients,
            `[Alert] Screen Offline: ${screen.name}`,
            msg,
          );
          channels.push('email');
        } catch (err: any) {
          this.logger.warn(`SMTP alert failed for ${screen.id}: ${err.message}`);
        }
      }
    }

    await this.prisma.screen.update({
      where: { id: screen.id },
      data: { lastAlertedAt: now },
    });

    return this.prisma.alertEvent.create({
      data: {
        tenantId: screen.tenantId,
        screenId: screen.id,
        type: 'SCREEN_OFFLINE',
        severity: 'CRITICAL',
        message: msg,
        channelsSent: JSON.stringify(channels),
      },
    });
  }

  async listAlerts(tenantId: string | null, userId: string, query: PaginationDto) {
    const scope = await this.getUserScopeFilter(userId);
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (scope) {
      const allowedScreens = await this.prisma.screen.findMany({
        where: this.applyScopeToScreenWhere(tenantId ? { tenantId } : {}, scope),
        select: { id: true },
      });
      where.screenId = { in: allowedScreens.map(s => s.id) };
    }

    const [data, total] = await Promise.all([
      this.prisma.alertEvent.findMany({
        where,
        orderBy: { createdAt: query.order || 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.alertEvent.count({ where }),
    ]);
    return paginate(data, total, query.page, query.limit);
  }

  async acknowledgeAlert(id: string, callerTenantId: string | null, userId: string) {
    const alert = await this.prisma.alertEvent.findUnique({ where: { id } });
    if (!alert) throw new NotFoundException('Alert tidak ditemukan');
    if (callerTenantId && alert.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');

    return this.prisma.alertEvent.update({
      where: { id },
      data: { acknowledgedAt: new Date(), acknowledgedById: userId },
    });
  }

  async listProofOfPlay(
    tenantId: string | null,
    userId: string,
    query: PaginationDto & { screenId?: string },
  ) {
    const scope = await this.getUserScopeFilter(userId);
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (query.screenId) where.screenId = query.screenId;
    if (scope) {
      const allowed = await this.prisma.screen.findMany({
        where: this.applyScopeToScreenWhere(tenantId ? { tenantId } : {}, scope),
        select: { id: true },
      });
      const allowedSet = new Set(allowed.map(s => s.id));
      if (query.screenId && !allowedSet.has(query.screenId)) {
        throw new ForbiddenException('Screen access restricted');
      }
      if (!query.screenId) where.screenId = { in: [...allowedSet] };
    }

    const [data, total] = await Promise.all([
      this.prisma.proofOfPlay.findMany({
        where,
        orderBy: { playedAt: query.order || 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.proofOfPlay.count({ where }),
    ]);
    return paginate(data, total, query.page, query.limit);
  }

  async listErrorLogs(
    tenantId: string | null,
    userId: string,
    query: PaginationDto & { screenId?: string },
  ) {
    const scope = await this.getUserScopeFilter(userId);
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (query.screenId) where.screenId = query.screenId;
    if (scope) {
      const allowed = await this.prisma.screen.findMany({
        where: this.applyScopeToScreenWhere(tenantId ? { tenantId } : {}, scope),
        select: { id: true },
      });
      where.screenId = { in: allowed.map(s => s.id) };
    }

    const [data, total] = await Promise.all([
      this.prisma.playerErrorLog.findMany({
        where,
        orderBy: { createdAt: query.order || 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.playerErrorLog.count({ where }),
    ]);
    return paginate(data, total, query.page, query.limit);
  }

  async sendRemoteCommand(
    screenId: string,
    command: 'reload' | 'restart' | 'refresh',
    callerTenantId: string | null,
    userId: string,
  ) {
    const screen = await this.prisma.screen.findUnique({ where: { id: screenId } });
    if (!screen) throw new NotFoundException('Screen tidak ditemukan');
    if (callerTenantId && screen.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');

    const scope = await this.getUserScopeFilter(userId);
    if (scope) {
      const allowed = scope.screenIds.includes(screen.id) || (screen.groupId && scope.groupIds.includes(screen.groupId));
      if (!allowed) throw new ForbiddenException('Screen access restricted');
    }

    this.gateway.emitScreenCommand(screenId, command);
    await this.audit.log({
      tenantId: screen.tenantId,
      userId,
      action: `monitoring.command.${command}`,
      entityType: 'Screen',
      entityId: screenId,
      after: { command },
    });
    return { sent: true, screenId, command };
  }
}
