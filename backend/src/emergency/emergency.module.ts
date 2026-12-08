import { Module, OnModuleInit } from '@nestjs/common';
import { EmergencyController } from './emergency.controller';
import { EmergencyService } from './emergency.service';
import { PrismaService } from '../prisma.service';
import { PermissionRegistry } from '../rbac/permission-registry';

@Module({
  controllers: [EmergencyController],
  providers:   [EmergencyService, PrismaService],
  exports:     [EmergencyService],
})
export class EmergencyModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'emergency.manage', description: 'Trigger/clear emergency overrides', module: 'emergency' },
    ]);
  }
}
