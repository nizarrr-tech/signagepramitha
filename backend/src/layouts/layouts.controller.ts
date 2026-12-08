import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query, ParseIntPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { LayoutsService } from './layouts.service';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import {
  CloneLayoutDto, CreateLayoutDto, LayoutQueryDto, UpdateLayoutDto,
} from './dto/layout.dto';

@ApiTags('Layouts')
@ApiBearerAuth()
@Controller('api/layouts')
export class LayoutsController {
  constructor(private readonly layoutsService: LayoutsService) {}

  @Get()
  @RequirePermission('layout.view')
  findAll(@ScopedTenant() tenantId: string | null, @Query() query: LayoutQueryDto) {
    return this.layoutsService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermission('layout.view')
  findOne(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.layoutsService.findOne(id, tenantId);
  }

  @Post()
  @RequirePermission('layout.create')
  create(
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateLayoutDto,
  ) {
    return this.layoutsService.create(tenantId, body, user.sub);
  }

  @Patch(':id')
  @RequirePermission('layout.edit')
  update(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateLayoutDto,
  ) {
    return this.layoutsService.update(id, body, tenantId, user.sub);
  }

  @Post(':id/clone')
  @RequirePermission('layout.create')
  clone(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: CloneLayoutDto,
  ) {
    return this.layoutsService.clone(id, tenantId, body.name, user.sub);
  }

  @Get(':id/versions')
  @RequirePermission('layout.view')
  listVersions(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.layoutsService.listVersions(id, tenantId);
  }

  @Post(':id/rollback/:version')
  @RequirePermission('layout.edit')
  rollback(
    @Param('id') id: string,
    @Param('version', ParseIntPipe) version: number,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.layoutsService.rollback(id, version, tenantId, user.sub);
  }

  @Post(':id/submit')
  @RequirePermission('layout.edit')
  submit(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.layoutsService.submitForReview(id, tenantId, user.sub);
  }

  @Post(':id/publish')
  @RequirePermission('layout.publish')
  publish(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.layoutsService.publishOrApprove(id, tenantId, user.sub, false);
  }

  @Post(':id/approve')
  @RequirePermission('layout.publish')
  approve(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.layoutsService.publishOrApprove(id, tenantId, user.sub, true);
  }

  @Post(':id/reject')
  @RequirePermission('layout.publish')
  reject(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.layoutsService.rejectToDraft(id, tenantId, user.sub);
  }

  @Delete(':id')
  @RequirePermission('layout.delete')
  remove(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.layoutsService.remove(id, tenantId, user.sub);
  }
}
