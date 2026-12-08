import { Global, Module, OnModuleInit } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { PrismaService } from '../prisma.service';
import { PermissionRegistry } from '../rbac/permission-registry';

@Global()
@Module({
  controllers: [SettingsController],
  providers:   [SettingsService, PrismaService],
  exports:     [SettingsService],
})
export class SettingsModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'setting.manage', description: 'Manage settings', module: 'setting' },
    ]);
  }
}
