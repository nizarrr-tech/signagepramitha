import { Module, OnModuleInit } from '@nestjs/common';
import { QueueController } from './queue.controller';
import { QueueService } from './queue.service';
import { PrismaService } from '../prisma.service';
import { PermissionRegistry } from '../rbac/permission-registry';

@Module({
  controllers: [QueueController],
  providers:   [QueueService, PrismaService],
  exports:     [QueueService],
})
export class QueueModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'queue.view',  description: 'View queue status',      module: 'queue' },
      { key: 'queue.call',  description: 'Call next queue number', module: 'queue' },
      { key: 'queue.reset', description: 'Reset all slots',        module: 'queue' },
    ]);
  }
}
