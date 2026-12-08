import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { WidgetRegistryService } from './widget-registry.service';

@Injectable()
export class WidgetRefreshService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('WidgetRefreshService');
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private prisma: PrismaService,
    private registry: WidgetRegistryService,
  ) {}

  onModuleInit() {
    const intervalSec = Number(process.env.WIDGET_REFRESH_INTERVAL_SEC || 300);
    if (intervalSec <= 0) return;
    this.timer = setInterval(() => {
      this.refreshExpired().catch(err => this.logger.warn(`Refresh job error: ${err.message}`));
    }, intervalSec * 1000);
    // Allow process / Jest to exit cleanly
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async refreshExpired() {
    const now = new Date();
    const expired = await this.prisma.widgetCache.findMany({
      where: { expiresAt: { lt: now } },
      take: 25,
    });

    for (const row of expired) {
      try {
        if (row.widgetKey === 'rss') {
          const [url, maxItems] = row.cacheKey.split('::');
          await this.registry.resolveData('rss', { url, maxItems: Number(maxItems) || 5 }, row.tenantId);
        } else if (row.widgetKey === 'weather') {
          const [city, units] = row.cacheKey.split('::');
          await this.registry.resolveData('weather', { city, units }, row.tenantId);
        }
      } catch (err: any) {
        this.logger.warn(`Failed refreshing ${row.widgetKey}/${row.cacheKey}: ${err.message}`);
      }
    }
  }
}
