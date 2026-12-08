import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query, Req, Res, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AdsService } from './ads.service';
import { DeviceAuthGuard } from '../screens/device-auth.guard';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PaginationDto } from '../common/pagination.dto';
import {
  BillingQueryDto, CreateAdvertiserDto, CreateCampaignDto, CreateCreativeDto,
  CreatePlacementDto, PlacementQueryDto, ProofOfPlayBatchDto,
  UpdateAdvertiserDto, UpdateCampaignDto, UpdatePlacementDto,
} from './dto/ads.dto';

@ApiTags('Paid Advertising')
@Controller('api/ads')
export class AdsController {
  constructor(private readonly adsService: AdsService) {}

  // ── Advertisers ──
  @ApiBearerAuth() @Get('advertisers') @RequirePermission('ads.view')
  findAdvertisers(@ScopedTenant() tenantId: string | null, @Query() query: PaginationDto & { search?: string }) {
    return this.adsService.findAdvertisers(tenantId, query);
  }

  @ApiBearerAuth() @Post('advertisers') @RequirePermission('ads.edit')
  createAdvertiser(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload, @Body() body: CreateAdvertiserDto) {
    return this.adsService.createAdvertiser(tenantId, body, user.sub);
  }

  @ApiBearerAuth() @Patch('advertisers/:id') @RequirePermission('ads.edit')
  updateAdvertiser(@Param('id') id: string, @ScopedTenant() tenantId: string | null, @Body() body: UpdateAdvertiserDto) {
    return this.adsService.updateAdvertiser(id, body, tenantId);
  }

  @ApiBearerAuth() @Delete('advertisers/:id') @RequirePermission('ads.edit')
  deleteAdvertiser(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.adsService.deleteAdvertiser(id, tenantId);
  }

  // ── Campaigns ──
  @ApiBearerAuth() @Get('campaigns') @RequirePermission('ads.view')
  findCampaigns(@ScopedTenant() tenantId: string | null, @Query() query: PaginationDto & { advertiserId?: string }) {
    return this.adsService.findCampaigns(tenantId, query);
  }

  @ApiBearerAuth() @Post('campaigns') @RequirePermission('ads.edit')
  createCampaign(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload, @Body() body: CreateCampaignDto) {
    return this.adsService.createCampaign(tenantId, body, user.sub);
  }

  @ApiBearerAuth() @Patch('campaigns/:id') @RequirePermission('ads.edit')
  updateCampaign(@Param('id') id: string, @ScopedTenant() tenantId: string | null, @Body() body: UpdateCampaignDto) {
    return this.adsService.updateCampaign(id, body, tenantId);
  }

  // ── Creatives ──
  @ApiBearerAuth() @Get('creatives') @RequirePermission('ads.view')
  findCreatives(@ScopedTenant() tenantId: string | null, @Query() query: PaginationDto & { campaignId?: string }) {
    return this.adsService.findCreatives(tenantId, query);
  }

  @ApiBearerAuth() @Post('creatives') @RequirePermission('ads.edit')
  createCreative(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload, @Body() body: CreateCreativeDto) {
    return this.adsService.createCreative(tenantId, body, user.sub);
  }

  // ── Placements ──
  @ApiBearerAuth() @Get('placements') @RequirePermission('ads.view')
  findPlacements(@ScopedTenant() tenantId: string | null, @Query() query: PlacementQueryDto) {
    return this.adsService.findPlacements(tenantId, query);
  }

  @ApiBearerAuth() @Get('placements/export') @RequirePermission('ads.view')
  async exportPlacements(@ScopedTenant() tenantId: string | null, @Query() query: PlacementQueryDto, @Res() res: Response) {
    const result = await this.adsService.findPlacements(tenantId, { ...query, page: 1, limit: 1000 });
    const csv = this.adsService.toCsv(
      ['ID', 'Advertiser', 'Campaign', 'Creative', 'Target', 'Zone', 'StartDate', 'EndDate', 'DurationSec', 'Priority', 'PricePerPlay', 'FlatPrice', 'Status', 'Approval'],
      result.data.map((p: any) => [
        p.id, p.campaign?.advertiser?.name, p.campaign?.name, p.creative?.name,
        `${p.targetType}:${p.targetId || 'ALL'}`, p.zoneId || '', p.startDate, p.endDate,
        p.durationSec, p.priority, p.pricePerPlayCents, p.flatPriceCents, p.status, p.approvalStatus,
      ]),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ad-placements.csv"');
    res.send(csv);
  }

  @ApiBearerAuth() @Post('placements/check-conflicts') @RequirePermission('ads.edit')
  checkConflicts(@ScopedTenant(true) tenantId: string, @Body() body: CreatePlacementDto) {
    return this.adsService.checkConflicts(tenantId, body);
  }

  @ApiBearerAuth() @Post('placements') @RequirePermission('ads.edit')
  createPlacement(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload, @Body() body: CreatePlacementDto) {
    return this.adsService.createPlacement(tenantId, body, user.sub);
  }

  @ApiBearerAuth() @Patch('placements/:id') @RequirePermission('ads.edit')
  updatePlacement(@Param('id') id: string, @ScopedTenant() tenantId: string | null, @CurrentUser() user: JwtPayload, @Body() body: UpdatePlacementDto) {
    return this.adsService.updatePlacement(id, body, tenantId, user.sub);
  }

  @ApiBearerAuth() @Delete('placements/:id') @RequirePermission('ads.edit')
  deletePlacement(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.adsService.deletePlacement(id, tenantId);
  }

  @ApiBearerAuth() @Post('placements/:id/submit') @RequirePermission('ads.edit')
  submitPlacement(@Param('id') id: string, @ScopedTenant() tenantId: string | null, @CurrentUser() user: JwtPayload) {
    return this.adsService.transitionApproval(id, 'submit', tenantId, user.sub);
  }

  @ApiBearerAuth() @Post('placements/:id/approve') @RequirePermission('ads.publish')
  approvePlacement(@Param('id') id: string, @ScopedTenant() tenantId: string | null, @CurrentUser() user: JwtPayload) {
    return this.adsService.transitionApproval(id, 'approve', tenantId, user.sub);
  }

  @ApiBearerAuth() @Post('placements/:id/reject') @RequirePermission('ads.publish')
  rejectPlacement(@Param('id') id: string, @ScopedTenant() tenantId: string | null, @CurrentUser() user: JwtPayload) {
    return this.adsService.transitionApproval(id, 'reject', tenantId, user.sub);
  }

  @ApiBearerAuth() @Post('placements/:id/pause') @RequirePermission('ads.publish')
  pausePlacement(@Param('id') id: string, @ScopedTenant() tenantId: string | null, @CurrentUser() user: JwtPayload) {
    return this.adsService.transitionApproval(id, 'pause', tenantId, user.sub);
  }

  @ApiBearerAuth() @Post('placements/:id/resume') @RequirePermission('ads.publish')
  resumePlacement(@Param('id') id: string, @ScopedTenant() tenantId: string | null, @CurrentUser() user: JwtPayload) {
    return this.adsService.transitionApproval(id, 'resume', tenantId, user.sub);
  }

  // ── Proof-of-Play (Device-authenticated) ──
  @Public()
  @UseGuards(DeviceAuthGuard)
  @Post('proof-of-play/batch')
  recordBatch(@Req() req: any, @Body() body: ProofOfPlayBatchDto) {
    return this.adsService.recordProofOfPlayBatch(req.device.tenantId, req.device.screenId, body);
  }

  // ── Billing Reports ──
  @ApiBearerAuth() @Get('reports/billing') @RequirePermission('ads.view')
  billingReport(@ScopedTenant() tenantId: string | null, @Query() query: BillingQueryDto) {
    return this.adsService.getBillingReport(tenantId, query);
  }

  @ApiBearerAuth() @Get('reports/billing/export') @RequirePermission('ads.view')
  async exportBilling(@ScopedTenant() tenantId: string | null, @Query() query: BillingQueryDto, @Res() res: Response) {
    const rows = await this.adsService.getBillingReport(tenantId, query);
    const csv = this.adsService.toCsv(
      ['AdvertiserID', 'AdvertiserName', 'PlacementsCount', 'TotalPlays', 'TotalDurationSec', 'VariableCents', 'FlatCents', 'TotalBillableCents'],
      rows.map(r => [r.advertiserId, r.advertiserName, r.placementsCount, r.plays, r.totalDurationSec, r.variableCents, r.flatCents, r.totalBillableCents]),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ads-billing-report.csv"');
    res.send(csv);
  }
}
