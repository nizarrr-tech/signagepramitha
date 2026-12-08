import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { IncomingMessage, ServerResponse } from 'http';
import { Duplex } from 'stream';
import * as cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { AppModule } from './app.module';
import { PrismaService } from './prisma.service';
import { securityHeadersMiddleware } from './common/security/security-headers';

async function invokeApp(
  app: INestApplication,
  path: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
) {
  const expressApp = app.getHttpAdapter().getInstance();
  const bodyBuf = init.body ? Buffer.from(init.body, 'utf8') : Buffer.alloc(0);
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(init.headers || {})) headers[k.toLowerCase()] = v;
  if (bodyBuf.length > 0 && !headers['content-length']) {
    headers['content-length'] = String(bodyBuf.length);
  }
  const socket: any = new Duplex({
    read() {},
    write(_chunk, _enc, cb) {
      cb();
    },
  });
  socket.remoteAddress = '127.0.0.1';
  const req = new IncomingMessage(socket);
  req.method = init.method || 'GET';
  req.url = path;
  req.headers = headers;

  const chunks: Buffer[] = [];
  const res = new ServerResponse(req);
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);
  res.write = ((chunk: any, ...rest: any[]) => {
    if (chunk && typeof chunk !== 'function') {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return origWrite(chunk, ...rest);
  }) as any;

  return new Promise<{
    status: number;
    headers: { get: (name: string) => string | null };
    json: () => Promise<any>;
    text: () => Promise<string>;
  }>((resolve, reject) => {
    res.end = ((chunk: any, ...rest: any[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      origEnd(chunk, ...rest);
      const rawText = Buffer.concat(chunks).toString('utf8');
      resolve({
        status: res.statusCode,
        headers: {
          get: (name: string) => {
            const v = res.getHeader(name.toLowerCase());
            if (v === undefined) return null;
            return Array.isArray(v) ? v.join('; ') : String(v);
          },
        },
        text: async () => rawText,
        json: async () => (rawText ? JSON.parse(rawText) : {}),
      });
      return res;
    }) as any;

    expressApp(req, res, (err: any) => (err ? reject(err) : undefined));
    if (bodyBuf.length > 0) req.push(bodyBuf);
    req.push(null);
  });
}

function createInMemoryPrisma(adminPasswordHash: string) {
  const tenants = [{ id: 'PRAMITHA', name: 'Klinik Pramitha', slug: 'pramitha', isActive: true }];
  const users = [
    {
      id: 'u-admin',
      email: 'admin@pramitha.id',
      passwordHash: adminPasswordHash,
      displayName: 'Super Admin',
      tenantId: null,
      isActive: true,
      roles: [
        {
          role: {
            id: 'r-sa',
            name: 'Super Admin',
            permissions: [{ permission: { id: 'p-all', key: '*' } }],
          },
        },
      ],
    },
  ];
  const refreshTokens: any[] = [];
  const pairings: any[] = [];
  const deviceTokens: any[] = [];
  const screens: any[] = [
    {
      id: 'scr-1',
      tenantId: 'PRAMITHA',
      name: 'Lobby TV',
      location: '1F',
      tags: '[]',
      groupId: null,
      assignedLayoutId: 'lay-1',
      width: 1920,
      height: 1080,
      orientation: 'LANDSCAPE',
      timezone: 'Asia/Jakarta',
      status: 'UNPAIRED',
      group: null,
      assignedLayout: {
        id: 'lay-1',
        name: 'Default',
        orientation: 'LANDSCAPE',
        status: 'PUBLISHED',
        zonesJson: JSON.stringify([{ id: 'z1', name: 'Main', x: 0, y: 0, width: 100, height: 100, zIndex: 1 }]),
        publishedZonesJson: JSON.stringify([{ id: 'z1', name: 'Main', x: 0, y: 0, width: 100, height: 100, zIndex: 1 }]),
      },
      tenant: tenants[0],
    },
  ];
  const queueSlots = [
    { id: 'qs1', tenantId: 'PRAMITHA', slotNumber: 1, loketName: 'Loket 1', currentNumber: '000', updatedAt: new Date() },
  ];
  const signageContent = {
    id: 'sc1',
    tenantId: 'PRAMITHA',
    videoUrls: '[]',
    slideUrls: '[]',
    runningText: 'Welcome',
    scheduleTable: '[]',
    backgroundUrl: '',
    layoutConfig: '{}',
    clinicName: 'Klinik Pramitha',
    themeColor: '#dc2626',
    status: 'PUBLISHED',
  };
  const proofOfPlays: any[] = [];

  return {
    $queryRaw: jest.fn().mockResolvedValue([1]),
    $transaction: jest.fn(async (arg: any) => (typeof arg === 'function' ? arg(this) : Promise.all(arg))),
    permission: { upsert: jest.fn().mockResolvedValue({}), findMany: jest.fn().mockResolvedValue([]) },
    tenant: {
      findFirst: jest.fn(({ where }: any) => {
        const idOrSlug = where?.OR?.[0]?.id || where?.OR?.[1]?.slug;
        return Promise.resolve(tenants.find(t => t.id === idOrSlug || t.slug === idOrSlug) || tenants[0]);
      }),
    },
    user: {
      findUnique: jest.fn(({ where }: any) =>
        Promise.resolve(users.find(u => u.id === where.id || u.email === where.email) || null),
      ),
    },
    refreshToken: {
      create: jest.fn(({ data }: any) => {
        const rec = { id: `rt-${refreshTokens.length + 1}`, revokedAt: null, ...data };
        refreshTokens.push(rec);
        return Promise.resolve(rec);
      }),
      findUnique: jest.fn(({ where }: any) =>
        Promise.resolve(refreshTokens.find(r => r.tokenHash === where.tokenHash) || null),
      ),
      update: jest.fn(({ where, data }: any) => {
        const r = refreshTokens.find(x => x.id === where.id);
        if (r) Object.assign(r, data);
        return Promise.resolve(r);
      }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
    setting: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    devicePairing: {
      findUnique: jest.fn(({ where }: any) =>
        Promise.resolve(pairings.find(p => p.code === where.code) || null),
      ),
      create: jest.fn(({ data }: any) => {
        const rec = { id: `dp-${pairings.length + 1}`, ...data };
        pairings.push(rec);
        return Promise.resolve(rec);
      }),
      update: jest.fn(({ where, data }: any) => {
        const r = pairings.find(p => p.id === where.id);
        if (r) Object.assign(r, data);
        return Promise.resolve(r);
      }),
    },
    deviceToken: {
      findUnique: jest.fn(({ where }: any) =>
        Promise.resolve(deviceTokens.find(t => t.tokenHash === where.tokenHash) || null),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn(({ data }: any) => {
        const scr = screens.find(s => s.id === data.screenId);
        const rec = { id: `dt-${deviceTokens.length + 1}`, revokedAt: null, ...data, screen: scr };
        deviceTokens.push(rec);
        return Promise.resolve(rec);
      }),
      update: jest.fn().mockResolvedValue({}),
    },
    screen: {
      findUnique: jest.fn(({ where }: any) => Promise.resolve(screens.find(s => s.id === where.id) || null)),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(({ where, data }: any) => {
        const s = screens.find(x => x.id === where.id);
        if (s) Object.assign(s, data);
        return Promise.resolve(s);
      }),
    },
    playlist: { findMany: jest.fn().mockResolvedValue([]) },
    emergencyOverride: { findMany: jest.fn().mockResolvedValue([]) },
    adPlacement: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    proofOfPlay: {
      create: jest.fn(({ data }: any) => {
        if (proofOfPlays.some(p => p.eventId === data.eventId)) {
          const err: any = new Error('Unique constraint');
          err.code = 'P2002';
          throw err;
        }
        const rec = { id: `pop-${proofOfPlays.length + 1}`, ...data };
        proofOfPlays.push(rec);
        return Promise.resolve(rec);
      }),
    },
    signageContent: {
      findUnique: jest.fn().mockResolvedValue(signageContent),
    },
    queueSlot: {
      findMany: jest.fn().mockResolvedValue(queueSlots),
      findUnique: jest.fn(({ where }: any) =>
        Promise.resolve(queueSlots.find(q => q.slotNumber === where.tenantId_slotNumber.slotNumber) || null),
      ),
      update: jest.fn(({ where, data }: any) => {
        const q = queueSlots.find(x => x.slotNumber === where.tenantId_slotNumber.slotNumber);
        if (q) Object.assign(q, data, { updatedAt: new Date() });
        return Promise.resolve(q);
      }),
      updateMany: jest.fn(({ data }: any) => {
        queueSlots.forEach(q => Object.assign(q, data));
        return Promise.resolve({ count: queueSlots.length });
      }),
    },
    widgetCache: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('Platform E2E Flow', () => {
  let app: INestApplication;
  const prevEnv = process.env;

  beforeAll(async () => {
    process.env = {
      ...prevEnv,
      WIDGET_REFRESH_INTERVAL_SEC: '0',
      ADS_STATUS_INTERVAL_SEC: '0',
      MONITORING_INTERVAL_SEC: '0',
      DISABLE_RATE_LIMIT: 'true',
    };
    const pwHash = await argon2.hash('Admin@1234');
    const mockPrisma = createInMemoryPrisma(pwHash);
    // Fix $transaction reference bound to mockPrisma
    mockPrisma.$transaction = jest.fn(async (arg: any) =>
      typeof arg === 'function' ? arg(mockPrisma) : Promise.all(arg),
    );

    const modRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = modRef.createNestApplication();
    app.use(securityHeadersMiddleware);
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    process.env = prevEnv;
  });

  it('runs health, auth login/me/refresh, device pairing, bootstrap, PoP idempotency, and queue regression', async () => {
    // 1. Health + Security headers
    const healthRes = await invokeApp(app, '/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');

    // 2. Auth login + /me + refresh rotation
    const loginRes = await invokeApp(app, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@pramitha.id', password: 'Admin@1234' }),
    });
    expect(loginRes.status).toBe(200);
    const loginData: any = await loginRes.json();
    expect(loginData.accessToken).toBeTruthy();

    const setCookie = loginRes.headers.get('set-cookie') || '';
    const cookieVal = setCookie.split(';')[0];
    expect(cookieVal).toContain('refreshToken=');

    const meRes = await invokeApp(app, '/api/auth/me', {
      headers: { Authorization: `Bearer ${loginData.accessToken}` },
    });
    expect(meRes.status).toBe(200);

    const refRes = await invokeApp(app, '/api/auth/refresh', {
      method: 'POST',
      headers: { Cookie: cookieVal },
    });
    expect(refRes.status).toBe(200);
    const refData: any = await refRes.json();
    expect(refData.accessToken).toBeTruthy();

    // 3. Device pairing flow + /api/device/me
    const codeRes = await invokeApp(app, '/api/device/pairing-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meta: { width: 1920 } }),
    });
    expect(codeRes.status).toBe(201);
    const { code } = (await codeRes.json()) as any;

    const pairRes = await invokeApp(app, '/api/device/pair', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.accessToken}`,
        'x-tenant-id': 'PRAMITHA',
      },
      body: JSON.stringify({ code, screenId: 'scr-1' }),
    });
    expect(pairRes.status).toBe(201);

    const pollRes = await invokeApp(app, `/api/device/pairing-code/${code}`);
    const pollData: any = await pollRes.json();
    expect(pollData.status).toBe('CLAIMED');
    expect(pollData.deviceToken).toBeTruthy();

    const devMeRes = await invokeApp(app, '/api/device/me', {
      headers: { 'x-device-token': pollData.deviceToken },
    });
    expect(devMeRes.status).toBe(200);
    const devBoot: any = await devMeRes.json();
    expect(devBoot.screen.id).toBe('scr-1');
    expect(devBoot.layout.zones).toHaveLength(1);

    // 4. Proof-of-Play idempotent batch
    const popPayload = {
      events: [{ eventId: 'ev-unique-1', zoneId: 'z1', playedAt: new Date().toISOString(), durationSec: 10 }],
    };
    const pop1: any = await (await invokeApp(app, '/api/ads/proof-of-play/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-device-token': pollData.deviceToken },
      body: JSON.stringify(popPayload),
    })).json();
    expect(pop1.inserted).toBe(1);

    const pop2: any = await (await invokeApp(app, '/api/ads/proof-of-play/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-device-token': pollData.deviceToken },
      body: JSON.stringify(popPayload),
    })).json();
    expect(pop2.inserted).toBe(0);

    // 5. Legacy Queue Regression
    const sigRes = await invokeApp(app, '/api/signage/PRAMITHA');
    expect(sigRes.status).toBe(200);

    const callRes: any = await (await invokeApp(app, '/api/signage/PRAMITHA/queue/call', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.accessToken}`,
        'x-tenant-id': 'PRAMITHA',
      },
      body: JSON.stringify({ slotNumber: 1, action: 'next' }),
    })).json();
    expect(callRes.slot.currentNumber).toBe('001');

    const resetRes = await invokeApp(app, '/api/signage/PRAMITHA/queue/reset', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${loginData.accessToken}`,
        'x-tenant-id': 'PRAMITHA',
      },
    });
    expect(resetRes.status).toBe(201);
  });
});
