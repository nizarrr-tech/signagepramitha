import { Module, OnModuleInit } from '@nestjs/common';
import { SignageController, ClientController } from './signage.controller';
import { SignageService } from './signage.service';
import { PrismaService } from '../prisma.service';
import { PermissionRegistry } from '../rbac/permission-registry';

@Module({
  controllers: [SignageController, ClientController],
  providers:   [SignageService, PrismaService],
  exports:     [SignageService],
})
export class SignageModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'content.view',    description: 'View signage content',   module: 'content' },
      { key: 'content.edit',    description: 'Edit draft content',     module: 'content' },
      { key: 'content.publish', description: 'Publish content',        module: 'content' },
      { key: 'tenant.manage',   description: 'Manage tenants/clients', module: 'tenant'  },
    ]);
  }
}
