import {
  CanActivate, ExecutionContext, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import * as crypto from 'crypto';

export function hashDeviceToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

@Injectable()
export class DeviceAuthGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const headerToken = req.headers['x-device-token'] as string | undefined;
    const authHeader = req.headers['authorization'] as string | undefined;
    const rawToken = headerToken || (authHeader?.startsWith('Device ') ? authHeader.slice(7).trim() : undefined);

    if (!rawToken) {
      throw new UnauthorizedException('Device token required');
    }

    const tokenHash = hashDeviceToken(rawToken);
    const tokenRecord = await this.prisma.deviceToken.findUnique({
      where: { tokenHash },
      include: {
        screen: {
          include: {
            group: true,
            assignedLayout: true,
          },
        },
      },
    });

    if (!tokenRecord || tokenRecord.revokedAt) {
      throw new UnauthorizedException('Device token invalid or revoked');
    }

    req.device = {
      tokenId: tokenRecord.id,
      screenId: tokenRecord.screenId,
      tenantId: tokenRecord.tenantId,
      screen: tokenRecord.screen,
    };

    // Update lastUsedAt without blocking request
    this.prisma.deviceToken.update({
      where: { id: tokenRecord.id },
      data: { lastUsedAt: new Date() },
    }).catch(() => {});

    return true;
  }
}
