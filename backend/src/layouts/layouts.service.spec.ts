import { ForbiddenException, BadRequestException } from '@nestjs/common';
jest.mock('../gateway/signage.gateway', () => ({
  SignageGateway: class {},
}));
import { LayoutsService } from './layouts.service';

describe('LayoutsService', () => {
  let service: LayoutsService;
  let prisma: any;
  let audit: any;
  let gateway: any;

  beforeEach(() => {
    prisma = {
      layout: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      layoutVersion: {
        findUnique: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
      },
      screen: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(fn => fn(prisma)),
    };
    audit = { log: jest.fn().mockResolvedValue(undefined) };
    gateway = { emitScreenRefresh: jest.fn() };
    const settings: any = { get: jest.fn().mockResolvedValue(false) };
    service = new LayoutsService(prisma, audit, settings, gateway);
  });

  it('creates a layout with version 1', async () => {
    prisma.layout.create.mockResolvedValue({
      id: 'lay1',
      tenantId: 'T1',
      name: 'Lobby',
      currentVersion: 1,
      zonesJson: JSON.stringify([{ id: 'z1', name: 'Z1', x: 0, y: 0, width: 100, height: 100, zIndex: 1 }]),
    });

    const res = await service.create('T1', {
      name: 'Lobby',
      zones: [{ id: 'z1', name: 'Z1', x: 0, y: 0, width: 100, height: 100, zIndex: 1 }],
    }, 'u1');

    expect(res.currentVersion).toBe(1);
    expect(res.zones).toHaveLength(1);
    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({ action: 'layout.create' }));
  });

  it('rejects invalid percentage zones on create', async () => {
    await expect(
      service.create('T1', {
        name: 'Bad',
        zones: [{ id: 'z1', name: 'Z1', x: 80, y: 0, width: 30, height: 50, zIndex: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rolls back to an earlier version and creates a new version snapshot', async () => {
    const v1Zones = JSON.stringify([{ id: 'z1', name: 'Old', x: 0, y: 0, width: 100, height: 100, zIndex: 1 }]);
    prisma.layout.findUnique.mockResolvedValue({
      id: 'lay1',
      tenantId: 'T1',
      currentVersion: 3,
      canvasWidth: 1920,
      canvasHeight: 1080,
      orientation: 'LANDSCAPE',
    });
    prisma.layoutVersion.findUnique.mockResolvedValue({
      layoutId: 'lay1',
      version: 1,
      zonesJson: v1Zones,
      canvasWidth: 1920,
      canvasHeight: 1080,
      orientation: 'LANDSCAPE',
    });
    prisma.layout.update.mockResolvedValue({
      id: 'lay1',
      tenantId: 'T1',
      currentVersion: 4,
      zonesJson: v1Zones,
    });

    const res = await service.rollback('lay1', 1, 'T1', 'u1');
    expect(res.currentVersion).toBe(4);
    expect(prisma.layoutVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ version: 4, note: 'Rollback to v1' }) }),
    );
  });

  it('blocks cross-tenant access on findOne', async () => {
    prisma.layout.findUnique.mockResolvedValue({ id: 'lay1', tenantId: 'T2', zonesJson: '[]' });
    await expect(service.findOne('lay1', 'T1')).rejects.toThrow(ForbiddenException);
  });
});
