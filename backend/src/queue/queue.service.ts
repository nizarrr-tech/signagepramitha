import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { CallQueueDto } from './dto/call-queue.dto';

@Injectable()
export class QueueService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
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

  async getSlots(idOrSlug: string) {
    const tenantId = await this.resolveTenantId(idOrSlug);
    const slots = await this.prisma.queueSlot.findMany({
      where:   { tenantId },
      orderBy: { slotNumber: 'asc' },
    });
    if (!slots.length) throw new NotFoundException(`Tenant ${idOrSlug} tidak ditemukan atau belum ada slot`);
    return slots;
  }

  async callQueue(tenantId: string, body: CallQueueDto, actorUserId?: string) {
    const { slotNumber, action, number } = body;

    const slot = await this.prisma.queueSlot.findUnique({
      where: { tenantId_slotNumber: { tenantId, slotNumber } },
    });
    if (!slot) throw new NotFoundException(`Slot ${slotNumber} tidak ditemukan`);

    let newNumber = slot.currentNumber;
    if (action === 'next') {
      newNumber = this.incrementNumber(slot.currentNumber);
    } else if (action === 'repeat') {
      newNumber = slot.currentNumber;
    } else if (action === 'manual') {
      if (!number) throw new BadRequestException('number diperlukan untuk action manual');
      newNumber = number.trim().toUpperCase();
    }

    const updated = await this.prisma.queueSlot.update({
      where: { tenantId_slotNumber: { tenantId, slotNumber } },
      data:  { currentNumber: newNumber },
    });

    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'queue.call',
      entityType: 'QueueSlot',
      entityId: updated.id,
      before: { slotNumber, currentNumber: slot.currentNumber },
      after: { slotNumber, action, currentNumber: newNumber },
    });

    return updated;
  }

  async resetAll(tenantId: string, actorUserId?: string) {
    await this.prisma.queueSlot.updateMany({
      where: { tenantId },
      data:  { currentNumber: '000' },
    });
    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'queue.reset',
      entityType: 'QueueSlot',
      after: { currentNumber: '000' },
    });
    return { message: 'Semua slot antrian direset ke 000' };
  }

  async updateLoketName(tenantId: string, slotNumber: number, loketName: string, actorUserId?: string) {
    const existing = await this.prisma.queueSlot.findUnique({
      where: { tenantId_slotNumber: { tenantId, slotNumber } },
    });
    const updated = await this.prisma.queueSlot.update({
      where: { tenantId_slotNumber: { tenantId, slotNumber } },
      data:  { loketName },
    });
    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'queue.loket.update',
      entityType: 'QueueSlot',
      entityId: updated.id,
      before: existing ? { loketName: existing.loketName } : null,
      after: { loketName },
    });
    return updated;
  }

  private incrementNumber(current: string): string {
    const match = current.match(/^([A-Za-z]*)(\d+)$/);
    if (!match) return '001';
    const prefix  = match[1];
    const numPart = match[2];
    const padLen  = numPart.length;
    const next    = parseInt(numPart, 10) + 1;
    const nextStr = next > Math.pow(10, padLen) - 1
      ? '1'.padStart(padLen, '0')
      : String(next).padStart(padLen, '0');
    return prefix + nextStr;
  }
}
