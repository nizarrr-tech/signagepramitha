import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { SettingsService } from '../settings/settings.service';
import { WidgetDefinition, WidgetResolveContext } from './widget.interface';
import { BUILTIN_WIDGET_PROVIDERS } from './providers';

@Injectable()
export class WidgetRegistryService {
  private readonly widgets = new Map<string, WidgetDefinition>();

  constructor(
    private prisma: PrismaService,
    private settings: SettingsService,
  ) {
    for (const def of BUILTIN_WIDGET_PROVIDERS) {
      this.register(def);
    }
  }

  register(def: WidgetDefinition) {
    this.widgets.set(def.key, def);
  }

  getAll(): Omit<WidgetDefinition, 'validate' | 'resolveData'>[] {
    return Array.from(this.widgets.values()).map(({ validate, resolveData, ...meta }) => meta);
  }

  getDefinition(key: string): WidgetDefinition {
    const def = this.widgets.get(key);
    if (!def) throw new NotFoundException(`Widget '${key}' tidak terdaftar`);
    return def;
  }

  async validateConfig(key: string, config: Record<string, any>) {
    const def = this.getDefinition(key);
    const merged = { ...def.defaults, ...(config || {}) };
    const errors: string[] = [];

    for (const field of def.schema.fields) {
      const val = merged[field.key];
      if (field.required && (val === undefined || val === null || val === '')) {
        errors.push(`${field.key} is required`);
      }
      if (field.type === 'number' && val !== undefined && val !== '') {
        const num = Number(val);
        if (Number.isNaN(num)) errors.push(`${field.key} must be a number`);
        if (field.min !== undefined && num < field.min) errors.push(`${field.key} must be >= ${field.min}`);
        if (field.max !== undefined && num > field.max) errors.push(`${field.key} must be <= ${field.max}`);
      }
    }

    if (def.validate) {
      const customErrors = await def.validate(merged);
      errors.push(...customErrors);
    }

    return { valid: errors.length === 0, errors, config: merged };
  }

  async resolveData(key: string, config: Record<string, any>, tenantId: string | null) {
    const def = this.getDefinition(key);
    const check = await this.validateConfig(key, config);
    if (!check.valid) {
      throw new BadRequestException(check.errors.join('; '));
    }
    if (!def.resolveData) return { config: check.config };

    const ctx: WidgetResolveContext = {
      tenantId,
      getSetting: k => this.settings.get(k, tenantId),
      getCache: async cacheKey => {
        const row = await this.prisma.widgetCache.findFirst({
          where: { tenantId: tenantId ?? null, widgetKey: key, cacheKey },
        });
        if (!row || row.expiresAt < new Date()) return null;
        try { return JSON.parse(row.payloadJson); } catch { return null; }
      },
      setCache: async (cacheKey, payload, ttlSeconds) => {
        const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
        const payloadJson = JSON.stringify(payload);
        const existing = await this.prisma.widgetCache.findFirst({
          where: { tenantId: tenantId ?? null, widgetKey: key, cacheKey },
        });
        if (existing) {
          await this.prisma.widgetCache.update({
            where: { id: existing.id },
            data: { payloadJson, expiresAt },
          });
        } else {
          await this.prisma.widgetCache.create({
            data: { tenantId: tenantId ?? null, widgetKey: key, cacheKey, payloadJson, expiresAt },
          });
        }
      },
    };

    return def.resolveData(check.config, ctx);
  }
}
