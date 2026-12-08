import { Controller, Get, Post, Param, Body, NotFoundException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SignageService } from './signage.service';
import { SignageGateway } from '../gateway/signage.gateway';
import { UpdateContentDto } from './dto/update-content.dto';
import { CreateClientDto } from './dto/create-client.dto';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';

@ApiTags('Signage')
@Controller('api/signage')
export class SignageController {
  constructor(
    private readonly signageService: SignageService,
    private readonly gateway: SignageGateway,
  ) {}

  /** Public — player reads PUBLISHED content without auth */
  @Public()
  @Get(':clientId')
  async getConfig(@Param('clientId') clientId: string) {
    const data = await this.signageService.getFullConfig(clientId, true);
    if (!data) throw new NotFoundException(`Client ${clientId} tidak ditemukan`);
    return data;
  }

  /** Authenticated CMS endpoint — returns latest draft/pending/published config */
  @ApiBearerAuth()
  @Get(':clientId/cms')
  @RequirePermission('content.view')
  async getCmsConfig(@ScopedTenant(true) tenantId: string) {
    const data = await this.signageService.getFullConfig(tenantId, false);
    if (!data) throw new NotFoundException(`Tenant ${tenantId} tidak ditemukan`);
    return data;
  }

  @ApiBearerAuth()
  @Post(':clientId/content')
  @RequirePermission('content.edit')
  async updateContent(
    @ScopedTenant(true) tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateContentDto,
  ) {
    const updated = await this.signageService.updateContent(tenantId, body, user.sub);
    return { message: 'Konten disimpan sebagai draft', data: updated };
  }

  @ApiBearerAuth()
  @Post(':clientId/content/publish')
  @RequirePermission('content.publish')
  async publish(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload) {
    const updated = await this.signageService.publishContent(tenantId, user.sub);
    const fullConfig = await this.signageService.getFullConfig(tenantId, true);
    this.gateway.emitRefresh(tenantId, fullConfig);
    return { message: 'Konten dipublish ke layar', data: updated };
  }

  @ApiBearerAuth()
  @Post(':clientId/content/submit')
  @RequirePermission('content.edit')
  async submit(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload) {
    const updated = await this.signageService.submitForReview(tenantId, user.sub);
    return { message: 'Konten dikirim untuk review', data: updated };
  }

  @ApiBearerAuth()
  @Post(':clientId/content/approve')
  @RequirePermission('content.publish')
  async approve(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload) {
    const updated = await this.signageService.approveContent(tenantId, user.sub);
    const fullConfig = await this.signageService.getFullConfig(tenantId, true);
    this.gateway.emitRefresh(tenantId, fullConfig);
    return { message: 'Konten disetujui dan dipublish', data: updated };
  }

  @ApiBearerAuth()
  @Post(':clientId/content/reject')
  @RequirePermission('content.publish')
  async reject(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload) {
    const updated = await this.signageService.rejectContent(tenantId, user.sub);
    return { message: 'Konten ditolak, dikembalikan ke draft', data: updated };
  }
}

@ApiTags('Clients (Legacy Alias)')
@Controller('api/clients')
export class ClientController {
  constructor(private readonly signageService: SignageService) {}

  @Public()
  @Get()
  getAll() {
    return this.signageService.getClients();
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermission('tenant.manage')
  create(@Body() body: CreateClientDto, @CurrentUser() user: JwtPayload) {
    return this.signageService.createClient(body, user.sub);
  }
}
