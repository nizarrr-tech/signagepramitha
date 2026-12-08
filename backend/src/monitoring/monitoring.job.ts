import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { MonitoringService } from './monitoring.service';

@Injectable()
export class MonitoringJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('MonitoringJob');
  private timer: NodeJS.Timeout | null = null;

  constructor(private monitoring: MonitoringService) {}

  onModuleInit() {
    const intervalSec = Number(process.env.MONITORING_INTERVAL_SEC || 30);
    if (intervalSec <= 0) return;
    this.timer = setInterval(() => {
      this.monitoring.detectOfflineScreens().catch(err => this.logger.warn(err.message));
    }, intervalSec * 1000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
}
