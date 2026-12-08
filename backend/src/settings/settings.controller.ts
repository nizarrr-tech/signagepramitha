import { Controller, Get, Put, Param, Body, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SettingsService } from './settings.service';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { Public } from '../common/decorators/public.decorator';
import { SetSettingDto } from './dto/set-setting.dto';

@ApiTags('Settings')
@Controller('api/settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Public()
  @Get('public')
  listPublic(@Query('tenantId') tenantId?: string) {
    return this.settingsService.listPublic(tenantId ?? null);
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermission('setting.manage')
  listAll(@ScopedTenant() tenantId: string | null) {
    return this.settingsService.listAll(tenantId);
  }

  @ApiBearerAuth()
  @Put(':key')
  @RequirePermission('setting.manage')
  set(
    @Param('key') key: string,
    @Body() body: SetSettingDto,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.settingsService.set(key, body.value, tenantId, {
      type:        body.type,
      description: body.description,
      isPublic:    body.isPublic,
      actorUserId: user.sub,
    });
  }
}
