import { Module, OnModuleInit } from '@nestjs/common';
import { AdsController } from './ads.controller';
import { AdsService } from './ads.service';
import { AdsStatusJob } from './ads-status.job';
import { PrismaService } from '../prisma.service';
import { ScreensModule } from '../screens/screens.module';
import { PermissionRegistry } from '../rbac/permission-registry';

@Module({
  imports:     [ScreensModule],
  controllers: [AdsController],
  providers:   [AdsService, AdsStatusJob, PrismaService],
  exports:     [AdsService],
})
export class AdsModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'ads.view',    description: 'View ads and billing reports',   module: 'ads' },
      { key: 'ads.edit',    description: 'Create/edit ads and placements', module: 'ads' },
      { key: 'ads.publish', description: 'Approve/publish paid ads',       module: 'ads' },
    ]);
  }
}
