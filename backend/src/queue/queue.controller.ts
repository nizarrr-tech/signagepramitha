import { Controller, Post, Param, Body, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { QueueService } from './queue.service';
import { SignageGateway } from '../gateway/signage.gateway';
import { CallQueueDto, UpdateLoketDto } from './dto/call-queue.dto';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';

@ApiTags('Queue')
@Controller('api/signage')
export class QueueController {
  constructor(
    private readonly queueService: QueueService,
    private readonly gateway: SignageGateway,
  ) {}

  /** Public — player polls this */
  @Public()
  @Get(':clientId/queue')
  getQueue(@Param('clientId') clientId: string) {
    return this.queueService.getSlots(clientId);
  }

  @ApiBearerAuth()
  @RequirePermission('queue.call')
  @Post(':clientId/queue/call')
  async callQueue(
    @ScopedTenant(true) tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: CallQueueDto,
  ) {
    const slot = await this.queueService.callQueue(tenantId, body, user.sub);
    this.gateway.emitQueueUpdate(tenantId, {
      slotNumber:    slot.slotNumber,
      loketName:     slot.loketName,
      currentNumber: slot.currentNumber,
    });
    return { message: `Antrian ${slot.loketName} dipanggil: ${slot.currentNumber}`, slot };
  }

  @ApiBearerAuth()
  @RequirePermission('queue.reset')
  @Post(':clientId/queue/reset')
  resetQueue(@ScopedTenant(true) tenantId: string, @CurrentUser() user: JwtPayload) {
    return this.queueService.resetAll(tenantId, user.sub);
  }

  @ApiBearerAuth()
  @RequirePermission('queue.call')
  @Post(':clientId/queue/loket')
  updateLoket(
    @ScopedTenant(true) tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateLoketDto,
  ) {
    return this.queueService.updateLoketName(tenantId, body.slotNumber, body.loketName, user.sub);
  }
}
