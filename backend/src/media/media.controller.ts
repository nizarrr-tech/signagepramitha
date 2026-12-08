import {
  Controller, Post, Get, Patch, Delete, Param, Query, Body,
  UseInterceptors, UploadedFile, UploadedFiles, BadRequestException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { MediaService } from './media.service';
import { MediaQueryDto } from './dto/media-query.dto';
import { UpdateMediaDto } from './dto/update-media.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';

const storage = memoryStorage();

@ApiTags('Media')
@ApiBearerAuth()
@Controller('api/media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @RequirePermission('media.upload')
  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage }))
  async uploadSingle(
    @UploadedFile() file: Express.Multer.File,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body('folder') folder?: string,
    @Body('tags') tagsRaw?: string,
  ) {
    if (!file) throw new BadRequestException('Tidak ada file yang diupload');
    const tags = tagsRaw ? tagsRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
    return this.mediaService.saveMedia(file, tenantId, user.sub, { folder, tags });
  }

  @RequirePermission('media.upload')
  @Post('upload-multiple')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('files', 20, { storage }))
  async uploadMultiple(
    @UploadedFiles() files: Express.Multer.File[],
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body('folder') folder?: string,
  ) {
    if (!files?.length) throw new BadRequestException('Tidak ada file yang diupload');
    return Promise.all(files.map(f => this.mediaService.saveMedia(f, tenantId, user.sub, { folder })));
  }

  @RequirePermission('content.view')
  @Get()
  async listAll(@Query() query: MediaQueryDto, @ScopedTenant() tenantId: string | null) {
    return this.mediaService.findAll(query, tenantId);
  }

  @RequirePermission('content.view')
  @Get('folders')
  async listFolders(@ScopedTenant() tenantId: string | null) {
    return this.mediaService.listFolders(tenantId);
  }

  @RequirePermission('content.view')
  @Get('videos')
  async listVideos(@Query() query: MediaQueryDto, @ScopedTenant() tenantId: string | null) {
    return this.mediaService.findByType('VIDEO', query, tenantId);
  }

  @RequirePermission('content.view')
  @Get('images')
  async listImages(@Query() query: MediaQueryDto, @ScopedTenant() tenantId: string | null) {
    return this.mediaService.findByType('IMAGE', query, tenantId);
  }

  @RequirePermission('content.view')
  @Get(':id/usage')
  async getUsage(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.mediaService.getUsage(id, tenantId);
  }

  @RequirePermission('media.upload')
  @Patch(':id')
  async updateMedia(
    @Param('id') id: string,
    @Body() body: UpdateMediaDto,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.mediaService.updateMedia(id, body, tenantId, user.sub);
  }

  @RequirePermission('media.delete')
  @Delete(':id')
  async deleteMedia(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.mediaService.deleteMedia(id, tenantId, user.sub);
  }
}
