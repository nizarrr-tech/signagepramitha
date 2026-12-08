import { Module, OnModuleInit } from '@nestjs/common';
import { LayoutsController } from './layouts.controller';
import { LayoutsService } from './layouts.service';
import { PrismaService } from '../prisma.service';
import { PermissionRegistry } from '../rbac/permission-registry';

@Module({
  controllers: [LayoutsController],
  providers:   [LayoutsService, PrismaService],
  exports:     [LayoutsService],
})
export class LayoutsModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'layout.view',    description: 'View layouts and templates', module: 'layout' },
      { key: 'layout.create',  description: 'Create or clone layouts',    module: 'layout' },
      { key: 'layout.edit',    description: 'Edit screen layout zones',   module: 'layout' },
      { key: 'layout.delete',  description: 'Delete layouts',             module: 'layout' },
      { key: 'layout.publish', description: 'Publish layouts',            module: 'layout' },
    ]);
  }
}
