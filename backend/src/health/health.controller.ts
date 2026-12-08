import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { Public } from '../common/decorators/public.decorator';

@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('health')
  async health() {
    // Probe DB connection
    let dbStatus = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = 'error';
    }
    return {
      status: dbStatus === 'ok' ? 'ok' : 'degraded',
      db: dbStatus,
      ts: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
    };
  }
}
