import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsObject } from 'class-validator';
import { Public } from '../common/decorators/public.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { WidgetRegistryService } from './widget-registry.service';

class WidgetConfigDto {
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  config: Record<string, any>;
}

@ApiTags('Widgets')
@Controller('api/widgets')
export class WidgetsController {
  constructor(private readonly registry: WidgetRegistryService) {}

  @Public()
  @Get()
  listAll() {
    return this.registry.getAll();
  }

  @ApiBearerAuth()
  @Post(':key/validate')
  validate(@Param('key') key: string, @Body() body: WidgetConfigDto) {
    return this.registry.validateConfig(key, body.config);
  }

  @ApiBearerAuth()
  @Post(':key/preview-data')
  previewData(
    @Param('key') key: string,
    @Body() body: WidgetConfigDto,
    @ScopedTenant() tenantId: string | null,
  ) {
    return this.registry.resolveData(key, body.config, tenantId);
  }

  @Public()
  @Get('rss/feed')
  fetchRss(
    @Query('url') url: string,
    @Query('maxItems') maxItems?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.registry.resolveData(
      'rss',
      { url, maxItems: Number(maxItems) || 5 },
      tenantId || null,
    );
  }

  @Public()
  @Get('weather/current')
  fetchWeather(
    @Query('city') city: string,
    @Query('latitude') latitude?: string,
    @Query('longitude') longitude?: string,
    @Query('units') units?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.registry.resolveData(
      'weather',
      {
        city: city || 'Jakarta',
        ...(latitude !== undefined && { latitude: Number(latitude) }),
        ...(longitude !== undefined && { longitude: Number(longitude) }),
        units: units || 'metric',
      },
      tenantId || null,
    );
  }
}
