import { Module, OnModuleInit } from '@nestjs/common';
import {
  DeviceController, ScreenGroupsController, ScreensController,
} from './screens.controller';
import { ScreensService } from './screens.service';
import { DeviceAuthGuard } from './device-auth.guard';
import { PrismaService } from '../prisma.service';
import { LayoutsModule } from '../layouts/layouts.module';
import { PermissionRegistry } from '../rbac/permission-registry';

@Module({
  imports:     [LayoutsModule],
  controllers: [ScreensController, ScreenGroupsController, DeviceController],
  providers:   [ScreensService, DeviceAuthGuard, PrismaService],
  exports:     [ScreensService, DeviceAuthGuard],
})
export class ScreensModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'screen.view',   description: 'View screens and groups',     module: 'screen' },
      { key: 'screen.manage', description: 'Create/edit/delete screens',  module: 'screen' },
      { key: 'screen.pair',   description: 'Pair or revoke device token', module: 'screen' },
    ]);
  }
}
