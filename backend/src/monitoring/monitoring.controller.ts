import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { MonitoringService } from './monitoring.service';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PaginationDto } from '../common/pagination.dto';

class MonitoringScreenQueryDto extends PaginationDto {
  @IsOptional() @IsString() groupId?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() search?: string;
}

class RemoteCommandDto {
  @ApiProperty({ enum: ['reload', 'restart', 'refresh'] })
  @IsIn(['reload', 'restart', 'refresh'])
  command: 'reload' | 'restart' | 'refresh';
}

@ApiTags('Monitoring')
@ApiBearerAuth()
@Controller('api/monitoring')
export class MonitoringController {
  constructor(private readonly monitoring: MonitoringService) {}

  @Get('screens')
  @RequirePermission('screen.view')
  screens(
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Query() query: MonitoringScreenQueryDto,
  ) {
    return this.monitoring.getScreensDashboard(tenantId, user.sub, query);
  }

  @Get('alerts')
  @RequirePermission('screen.view')
  alerts(
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationDto,
  ) {
    return this.monitoring.listAlerts(tenantId, user.sub, query);
  }

  @Post('alerts/:id/ack')
  @RequirePermission('screen.view')
  ackAlert(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.monitoring.acknowledgeAlert(id, tenantId, user.sub);
  }

  @Get('proof-of-play')
  @RequirePermission('screen.view')
  proofOfPlay(
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationDto & { screenId?: string },
  ) {
    return this.monitoring.listProofOfPlay(tenantId, user.sub, query);
  }

  @Get('errors')
  @RequirePermission('screen.view')
  errors(
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationDto & { screenId?: string },
  ) {
    return this.monitoring.listErrorLogs(tenantId, user.sub, query);
  }

  @Post('screens/:id/command')
  @RequirePermission('screen.manage')
  command(
    @Param('id') id: string,
    @Body() body: RemoteCommandDto,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.monitoring.sendRemoteCommand(id, body.command, tenantId, user.sub);
  }
}
