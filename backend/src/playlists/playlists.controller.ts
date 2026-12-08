import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PlaylistsService } from './playlists.service';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import {
  CreatePlaylistDto, PlaylistQueryDto, ResolvePlaylistPreviewDto, UpdatePlaylistDto,
} from './dto/playlist.dto';

@ApiTags('Playlists')
@ApiBearerAuth()
@Controller('api/playlists')
export class PlaylistsController {
  constructor(private readonly playlistsService: PlaylistsService) {}

  @Get()
  @RequirePermission('playlist.view')
  findAll(@ScopedTenant() tenantId: string | null, @Query() query: PlaylistQueryDto) {
    return this.playlistsService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermission('playlist.view')
  findOne(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.playlistsService.findOne(id, tenantId);
  }

  @Post()
  @RequirePermission('playlist.edit')
  create(
    @ScopedTenant(true) tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: CreatePlaylistDto,
  ) {
    return this.playlistsService.create(tenantId, body, user.sub);
  }

  @Patch(':id')
  @RequirePermission('playlist.edit')
  update(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdatePlaylistDto,
  ) {
    return this.playlistsService.update(id, body, tenantId, user.sub);
  }

  @Delete(':id')
  @RequirePermission('playlist.edit')
  remove(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.playlistsService.remove(id, tenantId, user.sub);
  }

  @Post(':id/submit')
  @RequirePermission('playlist.edit')
  submit(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.playlistsService.submitForReview(id, tenantId, user.sub);
  }

  @Post(':id/publish')
  @RequirePermission('playlist.publish')
  publish(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.playlistsService.publishOrApprove(id, tenantId, user.sub, false);
  }

  @Post(':id/approve')
  @RequirePermission('playlist.publish')
  approve(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.playlistsService.publishOrApprove(id, tenantId, user.sub, true);
  }

  @Post(':id/reject')
  @RequirePermission('playlist.publish')
  reject(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.playlistsService.rejectToDraft(id, tenantId, user.sub);
  }

  @Post(':id/resolve')
  @RequirePermission('playlist.view')
  resolvePreview(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @Body() body: ResolvePlaylistPreviewDto,
  ) {
    return this.playlistsService.previewResolve(id, body, tenantId);
  }
}
