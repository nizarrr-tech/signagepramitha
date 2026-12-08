import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { SignageGateway } from '../gateway/signage.gateway';
import { paginate } from '../common/pagination.dto';
import { CreateEmergencyOverrideDto, EmergencyQueryDto } from './dto/emergency.dto';

@Injectable()
export class EmergencyService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private gateway: SignageGateway,
  ) {}

  async findAll(tenantId: string | null, query: EmergencyQueryDto) {
    const { page, limit, order, activeOnly } = query;
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (activeOnly === 'true') {
      where.isActive = true;
      where.expiresAt = { gt: new Date() };
    }

    const [data, total] = await Promise.all([
      this.prisma.emergencyOverride.findMany({
        where,
        orderBy: { createdAt: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.emergencyOverride.count({ where }),
    ]);

    return paginate(
      data.map(o => ({ ...o, config: this.safeParse(o.configJson) })),
      total,
      page,
      limit,
    );
  }

  async create(tenantId: string, body: CreateEmergencyOverrideDto, actorUserId?: string) {
    const created = await this.prisma.emergencyOverride.create({
      data: {
        tenantId,
        title: body.title.trim(),
        targetType: body.targetType,
        targetId: body.targetId || null,
        widgetKey: body.widgetKey,
        configJson: JSON.stringify(body.config || {}),
        priority: body.priority ?? 100,
        startsAt: body.startsAt ? new Date(body.startsAt) : new Date(),
        expiresAt: new Date(body.expiresAt),
        isActive: true,
        createdById: actorUserId ?? null,
      },
    });

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'emergency.activate',
      entityType: 'EmergencyOverride',
      entityId: created.id,
      after: { title: created.title, targetType: created.targetType, expiresAt: created.expiresAt },
    });

    await this.notifyTargets(tenantId, created.targetType, created.targetId, 'emergency_activated', created.id);
    return { ...created, config: this.safeParse(created.configJson) };
  }

  async deactivate(id: string, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.emergencyOverride.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Emergency override tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }

    const updated = await this.prisma.emergencyOverride.update({
      where: { id },
      data: { isActive: false },
    });

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'emergency.deactivate',
      entityType: 'EmergencyOverride',
      entityId: id,
    });

    await this.notifyTargets(existing.tenantId, existing.targetType, existing.targetId, 'emergency_cleared', id);
    return updated;
  }

  private async notifyTargets(
    tenantId: string,
    targetType: string,
    targetId: string | null,
    reason: string,
    overrideId: string,
  ) {
    const where: any = { tenantId };
    if (targetType === 'SCREEN' && targetId) where.id = targetId;
    if (targetType === 'GROUP' && targetId) where.groupId = targetId;
    const screens = await this.prisma.screen.findMany({ where, select: { id: true } });
    for (const s of screens) {
      this.gateway.emitScreenRefresh(s.id, { reason, overrideId });
    }
    this.gateway.emitRefresh(tenantId, { reason, overrideId });
  }

  private safeParse(raw: string) {
    try { return JSON.parse(raw || '{}'); } catch { return {}; }
  }
}
