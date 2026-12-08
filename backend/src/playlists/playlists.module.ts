import { Module, OnModuleInit } from '@nestjs/common';
import { PlaylistsController } from './playlists.controller';
import { PlaylistsService } from './playlists.service';
import { PrismaService } from '../prisma.service';
import { PermissionRegistry } from '../rbac/permission-registry';

@Module({
  controllers: [PlaylistsController],
  providers:   [PlaylistsService, PrismaService],
  exports:     [PlaylistsService],
})
export class PlaylistsModule implements OnModuleInit {
  constructor(private registry: PermissionRegistry) {}

  onModuleInit() {
    this.registry.declare([
      { key: 'playlist.view',    description: 'View playlists',            module: 'playlist' },
      { key: 'playlist.edit',    description: 'Create/edit playlists',     module: 'playlist' },
      { key: 'playlist.publish', description: 'Publish/approve playlists', module: 'playlist' },
    ]);
  }
}
