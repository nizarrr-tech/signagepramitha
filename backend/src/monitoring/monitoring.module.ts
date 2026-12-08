import { Module } from '@nestjs/common';
import { MonitoringController } from './monitoring.controller';
import { MonitoringService } from './monitoring.service';
import { MonitoringJob } from './monitoring.job';
import { PrismaService } from '../prisma.service';

@Module({
  controllers: [MonitoringController],
  providers:   [MonitoringService, MonitoringJob, PrismaService],
  exports:     [MonitoringService],
})
export class MonitoringModule {}
