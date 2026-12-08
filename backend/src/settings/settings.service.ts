import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';

type SettingType = 'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON';

@Injectable()
export class SettingsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async get(key: string, tenantId?: string | null): Promise<any> {
    const tid = tenantId ?? null;
    // Use findFirst so nullable tenantId works reliably in MySQL
    let record = await this.prisma.setting.findFirst({ where: { tenantId: tid, key } });
    if (!record && tid !== null) {
      record = await this.prisma.setting.findFirst({ where: { tenantId: null, key } });
    }
    if (!record) return null;
    return this.cast(record.value, record.type as SettingType);
  }

  async set(
    key: string,
    value: any,
    tenantId: string | null,
    options?: {
      type?: SettingType;
      description?: string;
      isPublic?: boolean;
      actorUserId?: string;
    },
  ) {
    const tid = tenantId ?? null;
    const type = options?.type ?? 'STRING';
    const strVal = type === 'JSON' ? JSON.stringify(value) : String(value);

    const existing = await this.prisma.setting.findFirst({ where: { tenantId: tid, key } });
    const saved = existing
      ? await this.prisma.setting.update({
          where: { id: existing.id },
          data: {
            value: strVal,
            type,
            ...(options?.description !== undefined && { description: options.description }),
            ...(options?.isPublic !== undefined && { isPublic: options.isPublic }),
          },
        })
      : await this.prisma.setting.create({
          data: {
            tenantId: tid,
            key,
            value: strVal,
            type,
            description: options?.description ?? null,
            isPublic: options?.isPublic ?? false,
          },
        });

    await this.audit.log({
      tenantId: tid,
      userId: options?.actorUserId,
      action: 'setting.update',
      entityType: 'Setting',
      entityId: saved.id,
      before: existing ? { key, value: existing.value } : null,
      after: { key, value: strVal },
    });

    return saved;
  }

  async listPublic(tenantId?: string | null) {
    const globalRecords = await this.prisma.setting.findMany({
      where: { isPublic: true, tenantId: null },
    });
    const tenantRecords = tenantId
      ? await this.prisma.setting.findMany({ where: { isPublic: true, tenantId } })
      : [];

    const merged: Record<string, any> = {};
    for (const r of globalRecords) {
      merged[r.key] = this.cast(r.value, r.type as SettingType);
    }
    for (const r of tenantRecords) {
      merged[r.key] = this.cast(r.value, r.type as SettingType);
    }
    return merged;
  }

  async listAll(tenantId: string | null) {
    return this.prisma.setting.findMany({
      where: { tenantId: tenantId ?? null },
      orderBy: { key: 'asc' },
    });
  }

  private cast(value: string, type: SettingType): any {
    switch (type) {
      case 'NUMBER':  return Number(value);
      case 'BOOLEAN': return value === 'true';
      case 'JSON':    try { return JSON.parse(value); } catch { return value; }
      default:        return value;
    }
  }
}
