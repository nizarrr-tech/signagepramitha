import { Controller, Get, Post, Patch, Delete, Param, Body, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PaginationDto } from '../common/pagination.dto';
import { CreateRoleDto, SetRolePermissionsDto, UpdateRoleDto } from './dto/role.dto';

@ApiTags('Roles')
@ApiBearerAuth()
@Controller('api/roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermission('user.manage')
  findAll(@ScopedTenant() tenantId: string | null, @Query() query: PaginationDto) {
    return this.rolesService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermission('user.manage')
  findOne(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.rolesService.findOne(id, tenantId);
  }

  @Post()
  @RequirePermission('user.manage')
  create(
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateRoleDto,
  ) {
    return this.rolesService.create(tenantId, body, user.sub);
  }

  @Patch(':id')
  @RequirePermission('user.manage')
  update(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateRoleDto,
  ) {
    return this.rolesService.update(id, body, tenantId, user.sub);
  }

  @Delete(':id')
  @RequirePermission('user.manage')
  remove(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.rolesService.delete(id, tenantId, user.sub);
  }

  @Post(':id/permissions')
  @RequirePermission('user.manage')
  setPermissions(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: SetRolePermissionsDto,
  ) {
    return this.rolesService.setPermissions(id, body.permissionKeys, tenantId, user.sub);
  }
}
