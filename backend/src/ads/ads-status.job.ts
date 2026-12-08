import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { AdsService } from './ads.service';

@Injectable()
export class AdsStatusJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('AdsStatusJob');
  private timer: NodeJS.Timeout | null = null;

  constructor(private adsService: AdsService) {}

  onModuleInit() {
    const intervalSec = Number(process.env.ADS_STATUS_INTERVAL_SEC || 300);
    if (intervalSec <= 0) return;
    this.timer = setInterval(() => {
      this.adsService.runStatusTransitions().catch(err => this.logger.warn(err.message));
    }, intervalSec * 1000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
}
