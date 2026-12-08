import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query, Req, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { ScreensService } from './screens.service';
import { DeviceAuthGuard } from './device-auth.guard';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PaginationDto } from '../common/pagination.dto';
import {
  AssignGroupLayoutDto, AssignScreenLayoutDto, CreateScreenDto, CreateScreenGroupDto,
  DeviceErrorDto, DeviceHeartbeatDto, PairDeviceDto, RequestPairingCodeDto, ScreenQueryDto,
  UpdateScreenDto, UpdateScreenGroupDto,
} from './dto/screen.dto';

@ApiTags('Screen Groups')
@ApiBearerAuth()
@Controller('api/screen-groups')
export class ScreenGroupsController {
  constructor(private readonly screensService: ScreensService) {}

  @Get()
  @RequirePermission('screen.view')
  findAll(@ScopedTenant() tenantId: string | null, @Query() query: PaginationDto & { search?: string }) {
    return this.screensService.findAllGroups(tenantId, query);
  }

  @Post()
  @RequirePermission('screen.manage')
  create(
    @ScopedTenant(true) tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateScreenGroupDto,
  ) {
    return this.screensService.createGroup(tenantId, body, user.sub);
  }

  @Patch(':id')
  @RequirePermission('screen.manage')
  update(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateScreenGroupDto,
  ) {
    return this.screensService.updateGroup(id, body, tenantId, user.sub);
  }

  @Delete(':id')
  @RequirePermission('screen.manage')
  remove(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.screensService.deleteGroup(id, tenantId, user.sub);
  }

  @Post(':id/assign-layout')
  @RequirePermission('screen.manage')
  assignLayout(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: AssignGroupLayoutDto,
  ) {
    return this.screensService.assignLayoutToGroup(id, body, tenantId, user.sub);
  }
}

@ApiTags('Screens')
@ApiBearerAuth()
@Controller('api/screens')
export class ScreensController {
  constructor(private readonly screensService: ScreensService) {}

  @Get()
  @RequirePermission('screen.view')
  findAll(@ScopedTenant() tenantId: string | null, @Query() query: ScreenQueryDto) {
    return this.screensService.findAllScreens(tenantId, query);
  }

  @Get(':id')
  @RequirePermission('screen.view')
  findOne(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.screensService.findOneScreen(id, tenantId);
  }

  @Post()
  @RequirePermission('screen.manage')
  create(
    @ScopedTenant(true) tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateScreenDto,
  ) {
    return this.screensService.createScreen(tenantId, body, user.sub);
  }

  @Patch(':id')
  @RequirePermission('screen.manage')
  update(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateScreenDto,
  ) {
    return this.screensService.updateScreen(id, body, tenantId, user.sub);
  }

  @Delete(':id')
  @RequirePermission('screen.manage')
  remove(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.screensService.deleteScreen(id, tenantId, user.sub);
  }

  @Post(':id/assign-layout')
  @RequirePermission('screen.manage')
  assignLayout(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: AssignScreenLayoutDto,
  ) {
    return this.screensService.assignLayoutToScreen(id, body.layoutId, tenantId, user.sub);
  }

  @Post(':id/revoke-token')
  @RequirePermission('screen.pair')
  revokeToken(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.screensService.revokeDeviceTokens(id, tenantId, user.sub);
  }
}

@ApiTags('Device Pairing & Auth')
@Controller('api/device')
export class DeviceController {
  constructor(private readonly screensService: ScreensService) {}

  @Public()
  @Post('pairing-code')
  requestCode(@Body() body: RequestPairingCodeDto) {
    return this.screensService.requestPairingCode(body);
  }

  @Public()
  @Get('pairing-code/:code')
  pollCode(@Param('code') code: string) {
    return this.screensService.pollPairingCode(code);
  }

  @ApiBearerAuth()
  @Post('pair')
  @RequirePermission('screen.pair')
  pair(
    @Body() body: PairDeviceDto,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.screensService.pairDevice(body, tenantId, user.sub);
  }

  @Public()
  @UseGuards(DeviceAuthGuard)
  @ApiHeader({ name: 'x-device-token', required: true })
  @Get('me')
  me(@Req() req: any) {
    return this.screensService.getDeviceBootstrap(req.device.screenId);
  }

  @Public()
  @UseGuards(DeviceAuthGuard)
  @ApiHeader({ name: 'x-device-token', required: true })
  @Post('heartbeat')
  heartbeat(@Req() req: any, @Body() body: DeviceHeartbeatDto) {
    const ip = req.ip || req.socket?.remoteAddress;
    return this.screensService.recordHeartbeat(req.device.screenId, req.device.tenantId, body, ip);
  }

  @Public()
  @UseGuards(DeviceAuthGuard)
  @ApiHeader({ name: 'x-device-token', required: true })
  @Post('error')
  reportError(@Req() req: any, @Body() body: DeviceErrorDto) {
    return this.screensService.recordDeviceError(req.device.screenId, req.device.tenantId, body);
  }
}
