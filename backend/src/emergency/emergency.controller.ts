import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { EmergencyService } from './emergency.service';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CreateEmergencyOverrideDto, EmergencyQueryDto } from './dto/emergency.dto';

@ApiTags('Emergency Overrides')
@ApiBearerAuth()
@Controller('api/emergency-overrides')
export class EmergencyController {
  constructor(private readonly emergencyService: EmergencyService) {}

  @Get()
  @RequirePermission('playlist.view')
  findAll(@ScopedTenant() tenantId: string | null, @Query() query: EmergencyQueryDto) {
    return this.emergencyService.findAll(tenantId, query);
  }

  @Post()
  @RequirePermission('emergency.manage')
  create(
    @ScopedTenant(true) tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateEmergencyOverrideDto,
  ) {
    return this.emergencyService.create(tenantId, body, user.sub);
  }

  @Post(':id/deactivate')
  @RequirePermission('emergency.manage')
  deactivate(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.emergencyService.deactivate(id, tenantId, user.sub);
  }
}
