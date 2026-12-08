import { Module, OnModuleInit } from '@nestjs/common';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { PrismaService } from '../prisma.service';
import { PermissionRegistry } from '../rbac/permission-registry';

@Module({
  controllers: [MediaController],
  providers:   [MediaService, PrismaService],
  exports:     [MediaService],
})
export class MediaModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'media.upload', description: 'Upload media files', module: 'media' },
      { key: 'media.delete', description: 'Delete media files', module: 'media' },
    ]);
  }
}
