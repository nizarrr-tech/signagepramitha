import { PermissionRegistry } from './permission-registry';

// Mock PrismaService
const mockPrisma = {
  permission: {
    upsert: jest.fn().mockResolvedValue({}),
  },
} as any;

describe('PermissionRegistry', () => {
  let registry: PermissionRegistry;

  beforeEach(() => {
    registry = new PermissionRegistry(mockPrisma);
    jest.clearAllMocks();
  });

  it('declares and retrieves permissions', () => {
    registry.declare([
      { key: 'queue.call', description: 'Call queue', module: 'queue' },
      { key: 'queue.view', description: 'View queue', module: 'queue' },
    ]);
    const all = registry.getAll();
    expect(all).toHaveLength(2);
    expect(all.map(p => p.key)).toContain('queue.call');
  });

  it('deduplicates — same key declared twice keeps last', () => {
    registry.declare([{ key: 'queue.call', description: 'First',  module: 'queue' }]);
    registry.declare([{ key: 'queue.call', description: 'Second', module: 'queue' }]);
    const all = registry.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].description).toBe('Second');
  });

  it('syncs to DB on application bootstrap', async () => {
    registry.declare([
      { key: 'audit.view',  description: 'View audit', module: 'audit' },
      { key: 'audit.clear', description: 'Clear audit', module: 'audit' },
    ]);
    await registry.onApplicationBootstrap();
    expect(mockPrisma.permission.upsert).toHaveBeenCalledTimes(2);
  });

  it('does not call DB if no permissions declared', async () => {
    await registry.onApplicationBootstrap();
    expect(mockPrisma.permission.upsert).not.toHaveBeenCalled();
  });
});
