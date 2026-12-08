import { Global, Module, OnModuleInit } from '@nestjs/common';
import { RolesController } from './roles.controller';
import { PermissionsController } from './permissions.controller';
import { RolesService } from './roles.service';
import { PermissionRegistry } from './permission-registry';
import { PrismaService } from '../prisma.service';

@Global()
@Module({
  controllers: [RolesController, PermissionsController],
  providers:   [RolesService, PermissionRegistry, PrismaService],
  exports:     [PermissionRegistry, RolesService],
})
export class RbacModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: '*',              description: 'All permissions (super admin)', module: 'system' },
      { key: 'user.manage',    description: 'Manage users and roles',        module: 'user' },
      { key: 'tenant.manage',  description: 'Create and manage tenants',     module: 'tenant' },
      { key: 'audit.view',     description: 'View audit log',                module: 'audit' },
      { key: 'setting.manage', description: 'Manage tenant settings',        module: 'setting' },
      { key: 'report.view',    description: 'View reports',                  module: 'report' },
      { key: 'layout.edit',    description: 'Edit screen layout',            module: 'layout' },
      { key: 'schedule.edit',  description: 'Edit schedule table',           module: 'schedule' },
      { key: 'schedule.view',  description: 'View schedule',                 module: 'schedule' },
    ]);
  }
}
