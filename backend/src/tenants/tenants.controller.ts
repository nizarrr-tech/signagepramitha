import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TenantsService } from './tenants.service';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CreateTenantDto, TenantQueryDto, UpdateTenantDto } from './dto/tenant.dto';

@ApiTags('Tenants')
@ApiBearerAuth()
@Controller('api/tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get()
  @RequirePermission('tenant.manage')
  findAll(@ScopedTenant() tenantId: string | null, @Query() query: TenantQueryDto) {
    return this.tenantsService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermission('tenant.manage')
  findOne(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.tenantsService.findOne(id, tenantId);
  }

  @Post()
  @RequirePermission('tenant.manage')
  create(
    @Body() body: CreateTenantDto,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.tenantsService.create(body, tenantId, user.sub);
  }

  @Patch(':id')
  @RequirePermission('tenant.manage')
  update(
    @Param('id') id: string,
    @Body() body: UpdateTenantDto,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.tenantsService.update(id, body, tenantId, user.sub);
  }
}
