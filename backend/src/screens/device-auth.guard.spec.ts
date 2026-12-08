import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { DeviceAuthGuard, hashDeviceToken } from './device-auth.guard';

describe('DeviceAuthGuard', () => {
  let guard: DeviceAuthGuard;
  let prisma: any;

  const makeCtx = (headers: Record<string, string>) => {
    const req: any = { headers };
    return {
      req,
      ctx: {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext,
    };
  };

  beforeEach(() => {
    prisma = {
      deviceToken: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    guard = new DeviceAuthGuard(prisma);
  });

  it('rejects requests without device token', async () => {
    const { ctx } = makeCtx({});
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects revoked device tokens', async () => {
    prisma.deviceToken.findUnique.mockResolvedValue({ id: 't1', revokedAt: new Date() });
    const { ctx } = makeCtx({ 'x-device-token': 'dev_abc' });
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('authenticates valid x-device-token and attaches req.device', async () => {
    const raw = 'dev_secret_123';
    prisma.deviceToken.findUnique.mockResolvedValue({
      id: 't1',
      screenId: 'scr1',
      tenantId: 'T1',
      revokedAt: null,
      screen: { id: 'scr1', name: 'Lobby TV' },
    });
    const { ctx, req } = makeCtx({ 'x-device-token': raw });
    const ok = await guard.canActivate(ctx);
    expect(ok).toBe(true);
    expect(prisma.deviceToken.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tokenHash: hashDeviceToken(raw) } }),
    );
    expect(req.device.screenId).toBe('scr1');
  });
});
