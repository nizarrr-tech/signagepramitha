jest.mock('../gateway/signage.gateway', () => ({
  SignageGateway: class {},
}));
import { MonitoringService } from './monitoring.service';

describe('MonitoringService', () => {
  let service: MonitoringService;
  let prisma: any;
  let settings: any;
  let audit: any;
  let gateway: any;

  beforeEach(() => {
    prisma = {
      screen: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        count: jest.fn().mockResolvedValue(0),
      },
      userScreenAccess: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      alertEvent: {
        create: jest.fn().mockImplementation(d => Promise.resolve({ id: 'al1', ...d.data })),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    settings = {
      get: jest.fn().mockImplementation((k: string) => {
        if (k === 'monitoring.offlineThresholdSec') return Promise.resolve(90);
        if (k === 'monitoring.alertCooldownMin') return Promise.resolve(15);
        return Promise.resolve(null);
      }),
    };
    audit = { log: jest.fn().mockResolvedValue(undefined) };
    gateway = { emitScreenStatus: jest.fn(), emitScreenCommand: jest.fn() };
    service = new MonitoringService(prisma, settings, audit, gateway);
  });

  it('marks screens OFFLINE when heartbeat exceeds threshold and emits status', async () => {
    const now = new Date('2026-12-08T10:00:00Z');
    const stale = new Date('2026-12-08T09:57:00Z'); // 180s ago > 90s threshold
    prisma.screen.findMany.mockResolvedValue([
      { id: 's1', tenantId: 'T1', name: 'Lobby', location: '1F', status: 'ONLINE', lastSeenAt: stale, lastAlertedAt: null },
    ]);

    const res = await service.detectOfflineScreens(now);
    expect(res.markedOffline).toBe(1);
    expect(prisma.screen.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 's1' }, data: { status: 'OFFLINE' } }),
    );
    expect(gateway.emitScreenStatus).toHaveBeenCalledWith('T1', expect.objectContaining({ screenId: 's1', status: 'OFFLINE' }));
    expect(prisma.alertEvent.create).toHaveBeenCalledTimes(1);
  });

  it('suppresses duplicate alerts inside cooldown window', async () => {
    const now = new Date('2026-12-08T10:00:00Z');
    const recentAlert = new Date('2026-12-08T09:55:00Z'); // 5m ago < 15m cooldown
    const res = await service.dispatchOfflineAlert(
      { id: 's1', tenantId: 'T1', name: 'Lobby', lastAlertedAt: recentAlert },
      90,
      now,
    );
    expect(res).toBeNull();
    expect(prisma.alertEvent.create).not.toHaveBeenCalled();
  });

  it('scopes screens by UserScreenAccess for group-restricted users', async () => {
    prisma.userScreenAccess.findMany.mockResolvedValue([
      { userId: 'u1', scopeType: 'GROUP', targetId: 'grp-vip' },
    ]);
    await service.getScreensDashboard('T1', 'u1', { page: 1, limit: 20, sort: 'createdAt', order: 'desc' });
    expect(prisma.screen.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'T1',
          AND: [{ OR: [{ groupId: { in: ['grp-vip'] } }] }],
        }),
      }),
    );
  });

  it('logs audit event when sending remote command', async () => {
    prisma.screen.findUnique.mockResolvedValue({ id: 's1', tenantId: 'T1', groupId: null });
    await service.sendRemoteCommand('s1', 'reload', 'T1', 'u-admin');
    expect(gateway.emitScreenCommand).toHaveBeenCalledWith('s1', 'reload');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'monitoring.command.reload', entityId: 's1' }),
    );
  });
});
