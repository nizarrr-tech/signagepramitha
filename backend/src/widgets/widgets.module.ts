import { Global, Module } from '@nestjs/common';
import { WidgetsController } from './widgets.controller';
import { WidgetRegistryService } from './widget-registry.service';
import { WidgetRefreshService } from './widget-refresh.service';
import { PrismaService } from '../prisma.service';

@Global()
@Module({
  controllers: [WidgetsController],
  providers:   [WidgetRegistryService, WidgetRefreshService, PrismaService],
  exports:     [WidgetRegistryService],
})
export class WidgetsModule {}
