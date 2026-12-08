import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { SettingsService } from '../settings/settings.service';
import { UpdateContentDto } from './dto/update-content.dto';

export const DEFAULT_LAYOUT = {
  bg:       { x: 0,    y: 0,    w: 1920, h: 1080, visible: true },
  slot1:    { x: 5,    y: 9,    w: 597,  h: 190,  visible: true },
  slot2:    { x: 5,    y: 203,  w: 597,  h: 190,  visible: true },
  slot3:    { x: 5,    y: 397,  w: 597,  h: 190,  visible: true },
  slot4:    { x: 5,    y: 590,  w: 597,  h: 190,  visible: true },
  slot5:    { x: 5,    y: 784,  w: 597,  h: 190,  visible: true },
  video:    { x: 628,  y: 155,  w: 1274, h: 622,  visible: true },
  slide:    { x: 625,  y: 790,  w: 640,  h: 188,  visible: true },
  table:    { x: 1272, y: 790,  w: 639,  h: 188,  visible: true },
  rtext:    { x: 0,    y: 1011, w: 1551, h: 67,   visible: true },
  datetime: { x: 1562, y: 994,  w: 347,  h: 79,   visible: true },
};

@Injectable()
export class SignageService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private settings: SettingsService,
  ) {}

  async resolveTenantId(idOrSlug: string): Promise<string> {
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        isActive: true,
        OR: [{ id: idOrSlug }, { slug: idOrSlug.toLowerCase() }],
      },
      select: { id: true },
    });
    return tenant?.id || idOrSlug;
  }

  async getFullConfig(idOrSlug: string, publishedOnly = false) {
    const tenantId = await this.resolveTenantId(idOrSlug);
    const sc = await this.prisma.signageContent.findUnique({ where: { tenantId } });
    if (!sc) return null;

    if (publishedOnly && sc.status !== 'PUBLISHED') {
      // Allow player to read queue slots even if draft is pending, but filter unpublished content
      const queueSlots = await this.prisma.queueSlot.findMany({
        where: { tenantId },
        orderBy: { slotNumber: 'asc' },
      });
      return {
        clientId: tenantId,
        tenantId,
        unpublished: true,
        content: null,
        queueSlots: queueSlots.map(s => ({
          slotNumber: s.slotNumber,
          loketName: s.loketName,
          currentNumber: s.currentNumber,
          updatedAt: s.updatedAt,
        })),
      };
    }

    const queueSlots = await this.prisma.queueSlot.findMany({
      where: { tenantId },
      orderBy: { slotNumber: 'asc' },
    });

    let layoutConfig = DEFAULT_LAYOUT;
    try {
      const parsed = JSON.parse(sc.layoutConfig || '{}');
      if (Object.keys(parsed).length > 0) layoutConfig = { ...DEFAULT_LAYOUT, ...parsed };
    } catch {}

    return {
      clientId: tenantId,
      tenantId,
      content: {
        videoUrls:     JSON.parse(sc.videoUrls || '[]'),
        slideUrls:     JSON.parse(sc.slideUrls || '[]'),
        runningText:   sc.runningText,
        scheduleTable: JSON.parse(sc.scheduleTable || '[]'),
        backgroundUrl: sc.backgroundUrl,
        layoutConfig,
        clinicName:    sc.clinicName || '',
        themeColor:    sc.themeColor || '#dc2626',
        status:        sc.status || 'PUBLISHED',
      },
      queueSlots: queueSlots.map(s => ({
        slotNumber:    s.slotNumber,
        loketName:     s.loketName,
        currentNumber: s.currentNumber,
        updatedAt:     s.updatedAt,
      })),
    };
  }

  async updateContent(tenantId: string, body: UpdateContentDto, actorUserId?: string) {
    const before = await this.prisma.signageContent.findUnique({ where: { tenantId } });
    const updated = await this.prisma.signageContent.upsert({
      where: { tenantId },
      update: {
        ...(body.videoUrls     !== undefined && { videoUrls:     JSON.stringify(body.videoUrls) }),
        ...(body.slideUrls     !== undefined && { slideUrls:     JSON.stringify(body.slideUrls) }),
        ...(body.runningText   !== undefined && { runningText:   body.runningText }),
        ...(body.scheduleTable !== undefined && { scheduleTable: JSON.stringify(body.scheduleTable) }),
        ...(body.backgroundUrl !== undefined && { backgroundUrl: body.backgroundUrl }),
        ...(body.layoutConfig  !== undefined && { layoutConfig:  JSON.stringify(body.layoutConfig) }),
        ...(body.clinicName    !== undefined && { clinicName:    body.clinicName }),
        ...(body.themeColor    !== undefined && { themeColor:    body.themeColor }),
        status: 'DRAFT',
      },
      create: {
        tenantId,
        videoUrls:     JSON.stringify(body.videoUrls || []),
        slideUrls:     JSON.stringify(body.slideUrls || []),
        runningText:   body.runningText || '',
        scheduleTable: JSON.stringify(body.scheduleTable || []),
        backgroundUrl: body.backgroundUrl || '',
        layoutConfig:  JSON.stringify(body.layoutConfig || {}),
        clinicName:    body.clinicName || tenantId,
        themeColor:    body.themeColor || '#dc2626',
        status:        'DRAFT',
      },
    });

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'content.save',
      entityType: 'SignageContent',
      entityId: updated.id,
      before: before ? { status: before.status, clinicName: before.clinicName } : null,
      after: { status: updated.status, clinicName: updated.clinicName },
    });

    return updated;
  }

  async publishContent(tenantId: string, actorUserId?: string) {
    const content = await this.prisma.signageContent.findUnique({ where: { tenantId } });
    if (!content) throw new NotFoundException('Konten tidak ditemukan');

    const workflowEnabled = await this.settings.get('content.workflow.enabled', tenantId);
    if (workflowEnabled === true && content.status === 'DRAFT') {
      throw new BadRequestException('Workflow persetujuan aktif — kirim untuk review (submit) dan approve terlebih dahulu');
    }

    const updated = await this.prisma.signageContent.update({
      where: { tenantId },
      data: { status: 'PUBLISHED' },
    });

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'content.publish',
      entityType: 'SignageContent',
      entityId: updated.id,
      before: { status: content.status },
      after: { status: 'PUBLISHED' },
    });

    return updated;
  }

  async submitForReview(tenantId: string, actorUserId?: string) {
    const content = await this.prisma.signageContent.findUnique({ where: { tenantId } });
    if (!content) throw new NotFoundException('Konten tidak ditemukan');
    const updated = await this.prisma.signageContent.update({
      where: { tenantId },
      data: { status: 'PENDING_REVIEW' },
    });
    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'content.submit',
      entityType: 'SignageContent',
      entityId: updated.id,
      before: { status: content.status },
      after: { status: 'PENDING_REVIEW' },
    });
    return updated;
  }

  async approveContent(tenantId: string, actorUserId?: string) {
    const content = await this.prisma.signageContent.findUnique({ where: { tenantId } });
    if (!content) throw new NotFoundException('Konten tidak ditemukan');
    const updated = await this.prisma.signageContent.update({
      where: { tenantId },
      data: { status: 'PUBLISHED' },
    });
    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'content.approve',
      entityType: 'SignageContent',
      entityId: updated.id,
      before: { status: content.status },
      after: { status: 'PUBLISHED' },
    });
    return updated;
  }

  async rejectContent(tenantId: string, actorUserId?: string) {
    const content = await this.prisma.signageContent.findUnique({ where: { tenantId } });
    if (!content) throw new NotFoundException('Konten tidak ditemukan');
    const updated = await this.prisma.signageContent.update({
      where: { tenantId },
      data: { status: 'DRAFT' },
    });
    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'content.reject',
      entityType: 'SignageContent',
      entityId: updated.id,
      before: { status: content.status },
      after: { status: 'DRAFT' },
    });
    return updated;
  }

  async getClients() {
    try {
      return this.prisma.tenant.findMany({
        where: { isActive: true },
        orderBy: { id: 'asc' },
      });
    } catch {
      return [];
    }
  }

  async createClient(data: { id: string; description?: string }, actorUserId?: string) {
    const tenant = await this.prisma.tenant.upsert({
      where:  { id: data.id },
      update: { name: data.description || data.id },
      create: { id: data.id, name: data.description || data.id, slug: data.id.toLowerCase() },
    });
    for (let i = 1; i <= 5; i++) {
      await this.prisma.queueSlot.upsert({
        where:  { tenantId_slotNumber: { tenantId: data.id, slotNumber: i } },
        update: {},
        create: { tenantId: data.id, slotNumber: i, loketName: `Loket ${i}`, currentNumber: '000' },
      });
    }
    await this.audit.log({
      tenantId: tenant.id,
      userId: actorUserId,
      action: 'tenant.upsert',
      entityType: 'Tenant',
      entityId: tenant.id,
      after: tenant,
    });
    return tenant;
  }
}
