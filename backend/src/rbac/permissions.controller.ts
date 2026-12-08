import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma.service';
import { RequirePermission } from '../common/decorators/require-permission.decorator';

@ApiTags('Permissions')
@ApiBearerAuth()
@Controller('api/permissions')
export class PermissionsController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @RequirePermission('user.manage')
  async findAll() {
    return this.prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { key: 'asc' }] });
  }
}
