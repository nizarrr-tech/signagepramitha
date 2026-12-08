import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { SignageGateway } from '../gateway/signage.gateway';
import { PaginationDto, paginate } from '../common/pagination.dto';
import {
  BillingQueryDto, CreateAdvertiserDto, CreateCampaignDto, CreateCreativeDto,
  CreatePlacementDto, PlacementQueryDto, ProofOfPlayBatchDto,
  UpdateAdvertiserDto, UpdateCampaignDto, UpdatePlacementDto,
} from './dto/ads.dto';
import { detectAdConflicts } from './ad-conflict';

const ALLOWED_PLACEMENT_SORTS = ['createdAt', 'updatedAt', 'startDate', 'endDate', 'priority', 'status'];

@Injectable()
export class AdsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private gateway: SignageGateway,
  ) {}

  // ── Advertisers ─────────────────────────────────────────
  async findAdvertisers(tenantId: string | null, query: PaginationDto & { search?: string }) {
    const { page, limit, order, search } = query;
    const where: any = tenantId ? { tenantId } : {};
    if (search) where.name = { contains: search };
    const [data, total] = await Promise.all([
      this.prisma.advertiser.findMany({ where, orderBy: { createdAt: order }, skip: (page - 1) * limit, take: limit }),
      this.prisma.advertiser.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async createAdvertiser(tenantId: string, body: CreateAdvertiserDto, actorUserId?: string) {
    const created = await this.prisma.advertiser.create({
      data: {
        tenantId,
        name: body.name.trim(),
        contactName: body.contactName || '',
        contactEmail: body.contactEmail || '',
        contactPhone: body.contactPhone || '',
        billingAddress: body.billingAddress || '',
      },
    });
    await this.audit.log({
      tenantId, userId: actorUserId, action: 'ads.advertiser.create',
      entityType: 'Advertiser', entityId: created.id, after: { name: created.name },
    });
    return created;
  }

  async updateAdvertiser(id: string, body: UpdateAdvertiserDto, callerTenantId: string | null) {
    const existing = await this.prisma.advertiser.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Advertiser tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');
    return this.prisma.advertiser.update({ where: { id }, data: body });
  }

  async deleteAdvertiser(id: string, callerTenantId: string | null) {
    const existing = await this.prisma.advertiser.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Advertiser tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');
    await this.prisma.advertiser.delete({ where: { id } });
    return { message: 'Advertiser deleted', id };
  }

  // ── Campaigns ───────────────────────────────────────────
  async findCampaigns(tenantId: string | null, query: PaginationDto & { advertiserId?: string }) {
    const { page, limit, order, advertiserId } = query;
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (advertiserId) where.advertiserId = advertiserId;
    const [data, total] = await Promise.all([
      this.prisma.adCampaign.findMany({
        where,
        include: { advertiser: { select: { id: true, name: true } } },
        orderBy: { createdAt: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.adCampaign.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async createCampaign(tenantId: string, body: CreateCampaignDto, actorUserId?: string) {
    const adv = await this.prisma.advertiser.findUnique({ where: { id: body.advertiserId } });
    if (!adv || adv.tenantId !== tenantId) throw new BadRequestException('Invalid advertiser');
    const created = await this.prisma.adCampaign.create({
      data: {
        tenantId,
        advertiserId: body.advertiserId,
        name: body.name.trim(),
        budgetCents: body.budgetCents ?? 0,
        currency: body.currency || 'IDR',
      },
    });
    await this.audit.log({
      tenantId, userId: actorUserId, action: 'ads.campaign.create',
      entityType: 'AdCampaign', entityId: created.id, after: { name: created.name },
    });
    return created;
  }

  async updateCampaign(id: string, body: UpdateCampaignDto, callerTenantId: string | null) {
    const existing = await this.prisma.adCampaign.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Campaign tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');
    return this.prisma.adCampaign.update({ where: { id }, data: body });
  }

  // ── Creatives ───────────────────────────────────────────
  async findCreatives(tenantId: string | null, query: PaginationDto & { campaignId?: string }) {
    const { page, limit, order, campaignId } = query;
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (campaignId) where.campaignId = campaignId;
    const [data, total] = await Promise.all([
      this.prisma.adCreative.findMany({
        where,
        include: { campaign: { select: { id: true, name: true } } },
        orderBy: { createdAt: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.adCreative.count({ where }),
    ]);
    return paginate(data.map(c => ({ ...c, config: this.safeParse(c.configJson, {}) })), total, page, limit);
  }

  async createCreative(tenantId: string, body: CreateCreativeDto, actorUserId?: string) {
    const camp = await this.prisma.adCampaign.findUnique({ where: { id: body.campaignId } });
    if (!camp || camp.tenantId !== tenantId) throw new BadRequestException('Invalid campaign');
    const created = await this.prisma.adCreative.create({
      data: {
        tenantId,
        campaignId: body.campaignId,
        name: body.name.trim(),
        mediaId: body.mediaId || null,
        widgetKey: body.widgetKey || 'image',
        configJson: JSON.stringify(body.config || {}),
        durationSec: body.durationSec ?? 15,
      },
    });
    await this.audit.log({
      tenantId, userId: actorUserId, action: 'ads.creative.create',
      entityType: 'AdCreative', entityId: created.id, after: { name: created.name },
    });
    return { ...created, config: this.safeParse(created.configJson, {}) };
  }

  // ── Placements & Conflict Detection ─────────────────────
  async findPlacements(tenantId: string | null, query: PlacementQueryDto) {
    const { page, limit, sort, order, search, status, approvalStatus, advertiserId, campaignId } = query;
    const safeSort = ALLOWED_PLACEMENT_SORTS.includes(sort) ? sort : 'createdAt';
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (status) where.status = status;
    if (approvalStatus) where.approvalStatus = approvalStatus;
    if (campaignId) where.campaignId = campaignId;
    if (advertiserId) where.campaign = { advertiserId };
    if (search) {
      where.OR = [
        { campaign: { name: { contains: search } } },
        { creative: { name: { contains: search } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.adPlacement.findMany({
        where,
        include: {
          campaign: { include: { advertiser: true } },
          creative: true,
        },
        orderBy: { [safeSort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.adPlacement.count({ where }),
    ]);

    return paginate(data.map(p => this.formatPlacement(p)), total, page, limit);
  }

  async checkConflicts(tenantId: string, candidate: {
    id?: string;
    targetType: string;
    targetId?: string | null;
    layoutId?: string | null;
    zoneId?: string | null;
    startDate: string;
    endDate: string;
    daysOfWeek?: number[];
    timeSlots?: { start: string; end: string }[];
    priority?: number;
  }) {
    const existing = await this.prisma.adPlacement.findMany({
      where: {
        tenantId,
        status: { in: ['scheduled', 'active'] },
      },
    });
    return detectAdConflicts(
      {
        id: candidate.id,
        targetType: candidate.targetType,
        targetId: candidate.targetId,
        layoutId: candidate.layoutId,
        zoneId: candidate.zoneId,
        startDate: candidate.startDate,
        endDate: candidate.endDate,
        daysOfWeek: candidate.daysOfWeek || [],
        timeSlots: candidate.timeSlots || [],
        priority: candidate.priority ?? 10,
      },
      existing.map(e => ({
        id: e.id,
        targetType: e.targetType,
        targetId: e.targetId,
        layoutId: e.layoutId,
        zoneId: e.zoneId,
        startDate: e.startDate,
        endDate: e.endDate,
        daysOfWeek: this.safeParse(e.daysOfWeekJson, []),
        timeSlots: this.safeParse(e.timeSlotsJson, []),
        priority: e.priority,
      })),
    );
  }

  async createPlacement(tenantId: string, body: CreatePlacementDto, actorUserId?: string) {
    const [camp, creative] = await Promise.all([
      this.prisma.adCampaign.findUnique({ where: { id: body.campaignId } }),
      this.prisma.adCreative.findUnique({ where: { id: body.creativeId } }),
    ]);
    if (!camp || camp.tenantId !== tenantId) throw new BadRequestException('Invalid campaign');
    if (!creative || creative.tenantId !== tenantId) throw new BadRequestException('Invalid creative');

    const conflicts = await this.checkConflicts(tenantId, body);
    const todayStr = new Date().toISOString().slice(0, 10);
    const initialOpStatus = body.startDate > todayStr ? 'scheduled' : 'draft';

    const created = await this.prisma.adPlacement.create({
      data: {
        tenantId,
        campaignId: body.campaignId,
        creativeId: body.creativeId,
        targetType: body.targetType,
        targetId: body.targetId || null,
        layoutId: body.layoutId || null,
        zoneId: body.zoneId || null,
        startDate: body.startDate,
        endDate: body.endDate,
        daysOfWeekJson: JSON.stringify(body.daysOfWeek || []),
        timeSlotsJson: JSON.stringify(body.timeSlots || []),
        durationSec: body.durationSec ?? creative.durationSec ?? 15,
        frequency: body.frequency ?? 1,
        rotationRule: body.rotationRule || 'EVERY_N_ITEMS',
        priority: body.priority ?? 10,
        pricePerPlayCents: body.pricePerPlayCents ?? 0,
        flatPriceCents: body.flatPriceCents ?? 0,
        status: initialOpStatus,
        approvalStatus: 'DRAFT',
      },
      include: { campaign: { include: { advertiser: true } }, creative: true },
    });

    await this.audit.log({
      tenantId, userId: actorUserId, action: 'ads.placement.create',
      entityType: 'AdPlacement', entityId: created.id,
      after: { campaignId: created.campaignId, conflicts: conflicts.length },
    });

    return { ...this.formatPlacement(created), conflicts };
  }

  async updatePlacement(id: string, body: UpdatePlacementDto, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.prisma.adPlacement.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Placement tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');

    const updated = await this.prisma.adPlacement.update({
      where: { id },
      data: {
        ...(body.targetType !== undefined && { targetType: body.targetType }),
        ...(body.targetId !== undefined && { targetId: body.targetId }),
        ...(body.layoutId !== undefined && { layoutId: body.layoutId }),
        ...(body.zoneId !== undefined && { zoneId: body.zoneId }),
        ...(body.startDate !== undefined && { startDate: body.startDate }),
        ...(body.endDate !== undefined && { endDate: body.endDate }),
        ...(body.daysOfWeek !== undefined && { daysOfWeekJson: JSON.stringify(body.daysOfWeek) }),
        ...(body.timeSlots !== undefined && { timeSlotsJson: JSON.stringify(body.timeSlots) }),
        ...(body.durationSec !== undefined && { durationSec: body.durationSec }),
        ...(body.frequency !== undefined && { frequency: body.frequency }),
        ...(body.rotationRule !== undefined && { rotationRule: body.rotationRule }),
        ...(body.priority !== undefined && { priority: body.priority }),
        ...(body.pricePerPlayCents !== undefined && { pricePerPlayCents: body.pricePerPlayCents }),
        ...(body.flatPriceCents !== undefined && { flatPriceCents: body.flatPriceCents }),
        ...(body.status !== undefined && { status: body.status }),
      },
      include: { campaign: { include: { advertiser: true } }, creative: true },
    });

    const conflicts = await this.checkConflicts(existing.tenantId, {
      id,
      targetType: updated.targetType,
      targetId: updated.targetId,
      layoutId: updated.layoutId,
      zoneId: updated.zoneId,
      startDate: updated.startDate,
      endDate: updated.endDate,
      daysOfWeek: this.safeParse(updated.daysOfWeekJson, []),
      timeSlots: this.safeParse(updated.timeSlotsJson, []),
      priority: updated.priority,
    });

    await this.audit.log({
      tenantId: existing.tenantId, userId: actorUserId, action: 'ads.placement.update',
      entityType: 'AdPlacement', entityId: id,
    });

    return { ...this.formatPlacement(updated), conflicts };
  }

  async deletePlacement(id: string, callerTenantId: string | null) {
    const existing = await this.prisma.adPlacement.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Placement tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');
    await this.prisma.adPlacement.delete({ where: { id } });
    return { message: 'Placement deleted', id };
  }

  async transitionApproval(
    id: string,
    action: 'submit' | 'approve' | 'reject' | 'pause' | 'resume',
    callerTenantId: string | null,
    actorUserId?: string,
  ) {
    const existing = await this.prisma.adPlacement.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Placement tidak ditemukan');
    if (callerTenantId && existing.tenantId !== callerTenantId) throw new ForbiddenException('Access denied');

    const todayStr = new Date().toISOString().slice(0, 10);
    let data: any = {};

    if (action === 'submit') {
      data = { approvalStatus: 'PENDING_REVIEW' };
    } else if (action === 'approve') {
      const nextStatus = existing.endDate < todayStr
        ? 'expired'
        : existing.startDate <= todayStr
          ? 'active'
          : 'scheduled';
      data = { approvalStatus: 'PUBLISHED', status: nextStatus };
    } else if (action === 'reject') {
      data = { approvalStatus: 'DRAFT', status: 'draft' };
    } else if (action === 'pause') {
      data = { status: 'paused' };
    } else if (action === 'resume') {
      data = { status: existing.startDate <= todayStr ? 'active' : 'scheduled' };
    }

    const updated = await this.prisma.adPlacement.update({
      where: { id },
      data,
      include: { campaign: { include: { advertiser: true } }, creative: true },
    });

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: `ads.placement.${action}`,
      entityType: 'AdPlacement',
      entityId: id,
      before: { status: existing.status, approvalStatus: existing.approvalStatus },
      after: { status: updated.status, approvalStatus: updated.approvalStatus },
    });

    this.gateway.emitRefresh(existing.tenantId, { reason: 'ads_updated', placementId: id });
    return this.formatPlacement(updated);
  }

  // ── Status Transition Job ───────────────────────────────
  async runStatusTransitions() {
    const todayStr = new Date().toISOString().slice(0, 10);
    await this.prisma.adPlacement.updateMany({
      where: { approvalStatus: 'PUBLISHED', status: 'scheduled', startDate: { lte: todayStr }, endDate: { gte: todayStr } },
      data: { status: 'active' },
    });
    await this.prisma.adPlacement.updateMany({
      where: { status: { in: ['scheduled', 'active'] }, endDate: { lt: todayStr } },
      data: { status: 'expired' },
    });
  }

  // ── Proof-of-Play (Idempotent Batch) ────────────────────
  async recordProofOfPlayBatch(
    tenantId: string,
    screenId: string,
    body: ProofOfPlayBatchDto,
  ) {
    let inserted = 0;
    for (const ev of body.events) {
      let billableCents = 0;
      if (ev.placementId) {
        const pl = await this.prisma.adPlacement.findUnique({
          where: { id: ev.placementId },
          select: { pricePerPlayCents: true },
        });
        billableCents = pl?.pricePerPlayCents || 0;
      }

      try {
        await this.prisma.proofOfPlay.create({
          data: {
            eventId: ev.eventId,
            tenantId,
            screenId: body.screenId || screenId,
            placementId: ev.placementId || null,
            creativeId: ev.creativeId || null,
            playlistItemId: ev.playlistItemId || null,
            zoneId: ev.zoneId || null,
            playedAt: new Date(ev.playedAt),
            durationSec: ev.durationSec ?? 0,
            billableCents,
          },
        });
        inserted++;
      } catch (err: any) {
        // Unique constraint on eventId ensures idempotency
        if (err?.code === 'P2002') continue;
        throw err;
      }
    }
    return { received: body.events.length, inserted };
  }

  // ── Billing & CSV Export ────────────────────────────────
  async getBillingReport(tenantId: string | null, query: BillingQueryDto) {
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (query.from || query.to) {
      where.playedAt = {};
      if (query.from) where.playedAt.gte = new Date(query.from);
      if (query.to) where.playedAt.lte = new Date(query.to);
    }
    if (query.advertiserId) {
      where.placement = { campaign: { advertiserId: query.advertiserId } };
    }

    const pops = await this.prisma.proofOfPlay.findMany({
      where,
      include: {
        placement: {
          include: {
            campaign: { include: { advertiser: true } },
            creative: true,
          },
        },
      },
      orderBy: { playedAt: 'desc' },
      take: 10000,
    });

    const summaryMap = new Map<string, {
      advertiserId: string;
      advertiserName: string;
      plays: number;
      totalDurationSec: number;
      variableCents: number;
      flatCents: number;
      placementIds: Set<string>;
    }>();

    for (const pop of pops) {
      const adv = pop.placement?.campaign?.advertiser;
      const advId = adv?.id || 'unassigned';
      const advName = adv?.name || 'Organic / Unassigned';
      if (!summaryMap.has(advId)) {
        summaryMap.set(advId, {
          advertiserId: advId,
          advertiserName: advName,
          plays: 0,
          totalDurationSec: 0,
          variableCents: 0,
          flatCents: 0,
          placementIds: new Set(),
        });
      }
      const entry = summaryMap.get(advId)!;
      entry.plays += 1;
      entry.totalDurationSec += pop.durationSec;
      entry.variableCents += pop.billableCents;
      if (pop.placement && !entry.placementIds.has(pop.placement.id)) {
        entry.placementIds.add(pop.placement.id);
        entry.flatCents += pop.placement.flatPriceCents || 0;
      }
    }

    return Array.from(summaryMap.values()).map(({ placementIds, ...rest }) => ({
      ...rest,
      placementsCount: placementIds.size,
      totalBillableCents: rest.variableCents + rest.flatCents,
    }));
  }

  toCsv(headers: string[], rows: any[][]): string {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    return '\uFEFF' + [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\r\n');
  }

  formatPlacement(p: any) {
    return {
      ...p,
      daysOfWeek: this.safeParse(p.daysOfWeekJson, []),
      timeSlots: this.safeParse(p.timeSlotsJson, []),
    };
  }

  private safeParse(raw: string | null | undefined, fallback: any) {
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch { return fallback; }
  }
}
