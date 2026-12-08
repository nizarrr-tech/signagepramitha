import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const ALL_PERMISSIONS = [
  { key: 'auth.login',      description: 'Login',                       module: 'auth' },
  { key: 'user.manage',     description: 'Manage users and roles',      module: 'user' },
  { key: 'tenant.manage',   description: 'Create/edit tenants',         module: 'tenant' },
  { key: 'content.view',    description: 'View signage content',        module: 'content' },
  { key: 'content.edit',    description: 'Edit/save draft content',     module: 'content' },
  { key: 'content.publish', description: 'Publish or approve content',  module: 'content' },
  { key: 'queue.view',      description: 'View queue status',           module: 'queue' },
  { key: 'queue.call',      description: 'Call next queue number',      module: 'queue' },
  { key: 'queue.reset',     description: 'Reset all queue slots',       module: 'queue' },
  { key: 'layout.view',    description: 'View layouts and templates',  module: 'layout' },
  { key: 'layout.create',  description: 'Create or clone layouts',     module: 'layout' },
  { key: 'layout.edit',    description: 'Edit screen layout zones',    module: 'layout' },
  { key: 'layout.delete',  description: 'Delete layouts',              module: 'layout' },
  { key: 'layout.publish', description: 'Publish layouts',             module: 'layout' },
  { key: 'screen.view',    description: 'View screens and groups',     module: 'screen' },
  { key: 'screen.manage',  description: 'Create/edit/delete screens',  module: 'screen' },
  { key: 'screen.pair',    description: 'Pair or revoke device token', module: 'screen' },
  { key: 'playlist.view',    description: 'View playlists',              module: 'playlist' },
  { key: 'playlist.edit',    description: 'Create/edit playlists',       module: 'playlist' },
  { key: 'playlist.publish', description: 'Publish/approve playlists',   module: 'playlist' },
  { key: 'emergency.manage', description: 'Trigger/clear emergency overrides', module: 'emergency' },
  { key: 'ads.view',         description: 'View ads and billing reports',      module: 'ads' },
  { key: 'ads.edit',         description: 'Create/edit ads and placements',    module: 'ads' },
  { key: 'ads.publish',      description: 'Approve/publish paid ads',          module: 'ads' },
  { key: 'media.upload',    description: 'Upload media files',          module: 'media' },
  { key: 'media.delete',    description: 'Delete media files',          module: 'media' },
  { key: 'schedule.edit',   description: 'Edit schedule table',         module: 'schedule' },
  { key: 'schedule.view',   description: 'View schedule',               module: 'schedule' },
  { key: 'audit.view',      description: 'View audit log',              module: 'audit' },
  { key: 'setting.manage',  description: 'Manage settings',             module: 'setting' },
  { key: 'report.view',     description: 'View reports',                module: 'report' },
];

const DEFAULT_ROLES: Array<{
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}> = [
  {
    name:        'Super Admin',
    description: 'Full access to everything',
    isSystem:    true,
    permissions: ['*'],
  },
  {
    name:        'Admin',
    description: 'Manage users, content, and all features within tenant',
    isSystem:    true,
    permissions: [
      'user.manage', 'tenant.manage',
      'content.view', 'content.edit', 'content.publish',
      'queue.view', 'queue.call', 'queue.reset',
      'layout.view', 'layout.create', 'layout.edit', 'layout.delete', 'layout.publish',
      'screen.view', 'screen.manage', 'screen.pair',
      'playlist.view', 'playlist.edit', 'playlist.publish',
      'emergency.manage',
      'ads.view', 'ads.edit', 'ads.publish',
      'media.upload', 'media.delete',
      'schedule.edit', 'schedule.view',
      'audit.view', 'setting.manage', 'report.view',
    ],
  },
  {
    name:        'Editor',
    description: 'Create and edit layouts, playlists, and media',
    isSystem:    true,
    permissions: [
      'content.view', 'content.edit',
      'layout.view', 'layout.create', 'layout.edit',
      'screen.view',
      'playlist.view', 'playlist.edit',
      'ads.view', 'ads.edit',
      'media.upload', 'media.delete',
      'schedule.edit', 'schedule.view',
    ],
  },
  {
    name:        'Supervisor/SPV',
    description: 'Approve/publish content, manage queues, view reports',
    isSystem:    true,
    permissions: [
      'content.view', 'content.publish',
      'layout.view', 'layout.publish', 'screen.view',
      'playlist.view', 'playlist.publish', 'emergency.manage',
      'ads.view', 'ads.publish',
      'queue.view', 'queue.call', 'queue.reset',
      'schedule.view', 'audit.view', 'report.view',
    ],
  },
  {
    name:        'Operator',
    description: 'Call queue numbers only',
    isSystem:    true,
    permissions: ['queue.view', 'queue.call'],
  },
  {
    name:        'Monitor',
    description: 'Read-only access to content and queue status',
    isSystem:    true,
    permissions: ['content.view', 'queue.view', 'schedule.view', 'screen.view', 'layout.view', 'playlist.view', 'ads.view'],
  },
];

async function upsertSystemRole(roleDef: (typeof DEFAULT_ROLES)[number]) {
  const existing = await prisma.role.findFirst({
    where: { tenantId: null, name: roleDef.name },
  });
  const role = existing
    ? await prisma.role.update({
        where: { id: existing.id },
        data: { description: roleDef.description, isSystem: roleDef.isSystem },
      })
    : await prisma.role.create({
        data: {
          tenantId: null,
          name: roleDef.name,
          description: roleDef.description,
          isSystem: roleDef.isSystem,
        },
      });

  await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
  const perms = await prisma.permission.findMany({
    where: { key: { in: roleDef.permissions } },
  });
  if (perms.length) {
    await prisma.rolePermission.createMany({
      data: perms.map(p => ({ roleId: role.id, permissionId: p.id })),
    });
  }
}

async function upsertTenantSetting(
  tenantId: string,
  s: { key: string; value: string; type: string; description: string; isPublic: boolean },
) {
  const existing = await prisma.setting.findFirst({
    where: { tenantId, key: s.key },
  });
  if (!existing) {
    await prisma.setting.create({ data: { tenantId, ...s } });
  }
}

async function main() {
  console.log('Seeding database...');

  for (const perm of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where:  { key: perm.key },
      update: { description: perm.description, module: perm.module },
      create: perm,
    });
  }
  await prisma.permission.upsert({
    where:  { key: '*' },
    update: { description: 'All permissions (super admin)', module: 'system' },
    create: { key: '*', description: 'All permissions (super admin)', module: 'system' },
  });

  for (const roleDef of DEFAULT_ROLES) {
    await upsertSystemRole(roleDef);
  }

  const defaultTenantId = process.env.DEFAULT_TENANT_ID || 'PRAMITHA';
  const defaultTenantName = process.env.DEFAULT_TENANT_NAME || 'Klinik Pramitha';

  const tenant = await prisma.tenant.upsert({
    where:  { id: defaultTenantId },
    update: {},
    create: {
      id: defaultTenantId,
      name: defaultTenantName,
      slug: defaultTenantId.toLowerCase(),
      isActive: true,
    },
  });

  await prisma.signageContent.upsert({
    where:  { tenantId: tenant.id },
    update: {},
    create: {
      tenantId:      tenant.id,
      videoUrls:     JSON.stringify([]),
      slideUrls:     JSON.stringify([]),
      runningText:   `Selamat datang di ${defaultTenantName}. Kami siap melayani Anda.`,
      scheduleTable: JSON.stringify([
        { poli: 'Umum',      dokter: 'dr. Budi Santoso', jam: '08:00 - 12:00' },
        { poli: 'Gigi',      dokter: 'drg. Sari Dewi',   jam: '09:00 - 13:00' },
        { poli: 'Anak',      dokter: 'dr. Rahmat',       jam: '10:00 - 14:00' },
        { poli: 'Kandungan', dokter: 'dr. Fitri',        jam: '13:00 - 17:00' },
      ]),
      backgroundUrl: '',
      layoutConfig:  JSON.stringify({}),
      clinicName:    defaultTenantName,
      themeColor:    '#dc2626',
      status:        'PUBLISHED',
    },
  });

  for (let i = 1; i <= 5; i++) {
    await prisma.queueSlot.upsert({
      where:  { tenantId_slotNumber: { tenantId: tenant.id, slotNumber: i } },
      update: {},
      create: { tenantId: tenant.id, slotNumber: i, loketName: `Loket ${i}`, currentNumber: '000' },
    });
  }

  const defaultSettings = [
    { key: 'content.workflow.enabled', value: 'false', type: 'BOOLEAN', description: 'Enable approval workflow', isPublic: false },
    { key: 'signage.canvas.width',     value: '1920',  type: 'NUMBER',  description: 'Canvas width in px',       isPublic: true },
    { key: 'signage.canvas.height',    value: '1080',  type: 'NUMBER',  description: 'Canvas height in px',      isPublic: true },
    { key: 'signage.slide.interval',   value: '5000',  type: 'NUMBER',  description: 'Slideshow interval ms',    isPublic: true },
    { key: 'signage.schedule.maxRows', value: '4',     type: 'NUMBER',  description: 'Max schedule table rows',  isPublic: true },
    { key: 'device.pairing.expiryMin', value: '10',    type: 'NUMBER',  description: 'Pairing code TTL minutes', isPublic: false },
    { key: 'media.maxSizeMb',          value: '50',    type: 'NUMBER',  description: 'Max media upload size MB', isPublic: false },
    { key: 'widget.weather.provider',  value: 'open-meteo', type: 'STRING', description: 'open-meteo or openweathermap', isPublic: false },
    { key: 'widget.weather.apiKey',    value: '',      type: 'STRING',  description: 'Weather provider API key', isPublic: false },
    { key: 'player.heartbeatSec',             value: '30',    type: 'NUMBER',  description: 'Player heartbeat interval seconds', isPublic: true },
    { key: 'monitoring.offlineThresholdSec',  value: '90',    type: 'NUMBER',  description: 'Seconds without heartbeat before OFFLINE', isPublic: false },
    { key: 'monitoring.alertCooldownMin',     value: '15',    type: 'NUMBER',  description: 'Minutes cooldown between alerts per screen', isPublic: false },
    { key: 'monitoring.webhookUrl',           value: '',      type: 'STRING',  description: 'Optional alert webhook URL', isPublic: false },
    { key: 'monitoring.alertEmails',          value: '',      type: 'STRING',  description: 'Comma-separated alert recipient emails', isPublic: false },
    { key: 'smtp.host',                       value: '',      type: 'STRING',  description: 'SMTP server hostname', isPublic: false },
    { key: 'smtp.port',                       value: '587',   type: 'NUMBER',  description: 'SMTP server port', isPublic: false },
    { key: 'smtp.user',                       value: '',      type: 'STRING',  description: 'SMTP username', isPublic: false },
    { key: 'smtp.pass',                       value: '',      type: 'STRING',  description: 'SMTP password', isPublic: false },
    { key: 'smtp.from',                       value: '',      type: 'STRING',  description: 'SMTP From address', isPublic: false },
    { key: 'branding.appName',                value: defaultTenantName, type: 'STRING', description: 'White-label application name', isPublic: true },
    { key: 'branding.logoUrl',                value: '',      type: 'STRING',  description: 'White-label logo URL', isPublic: true },
    { key: 'branding.faviconUrl',             value: '',      type: 'STRING',  description: 'White-label favicon URL', isPublic: true },
    { key: 'branding.loginBgUrl',             value: '',      type: 'STRING',  description: 'Login page background image URL', isPublic: true },
    { key: 'branding.primaryColor',           value: '#dc2626', type: 'STRING', description: 'Primary brand hex color', isPublic: true },
    { key: 'branding.accentColor',            value: '#2563eb', type: 'STRING', description: 'Accent brand hex color', isPublic: true },
    { key: 'branding.surfaceColor',           value: '#111827', type: 'STRING', description: 'Surface brand hex color', isPublic: true },
    { key: 'localization.language',           value: 'id',    type: 'STRING',  description: 'Default UI language (id | en)', isPublic: true },
    { key: 'localization.timezone',           value: 'Asia/Jakarta', type: 'STRING', description: 'Default IANA timezone', isPublic: true },
    { key: 'localization.dateFormat',         value: 'DD/MM/YYYY', type: 'STRING', description: 'Preferred date format', isPublic: true },
  ];
  for (const s of defaultSettings) {
    await upsertTenantSetting(tenant.id, s);
  }

  const layoutTemplates = [
    {
      id: 'tpl-fullscreen',
      name: 'Full Screen',
      description: 'Single full-bleed 100% zone',
      canvasWidth: 1920,
      canvasHeight: 1080,
      orientation: 'LANDSCAPE',
      zones: [
        { id: 'z-main', name: 'Main Zone', x: 0, y: 0, width: 100, height: 100, zIndex: 1, background: '#000000', border: 'none', radius: 0, opacity: 1, fitMode: 'cover', widgetType: 'image' },
      ],
    },
    {
      id: 'tpl-2col-split',
      name: '2-Column Split',
      description: '50% / 50% side-by-side layout',
      canvasWidth: 1920,
      canvasHeight: 1080,
      orientation: 'LANDSCAPE',
      zones: [
        { id: 'z-left', name: 'Left Panel', x: 0, y: 0, width: 50, height: 100, zIndex: 1, background: '#111827', border: '1px solid #1f2937', radius: 0, opacity: 1, fitMode: 'cover', widgetType: 'queue' },
        { id: 'z-right', name: 'Right Panel', x: 50, y: 0, width: 50, height: 100, zIndex: 1, background: '#000000', border: 'none', radius: 0, opacity: 1, fitMode: 'cover', widgetType: 'image' },
      ],
    },
    {
      id: 'tpl-3col-split',
      name: '3-Column Split',
      description: 'Three equal vertical columns',
      canvasWidth: 1920,
      canvasHeight: 1080,
      orientation: 'LANDSCAPE',
      zones: [
        { id: 'z-c1', name: 'Column 1', x: 0, y: 0, width: 33.33, height: 100, zIndex: 1, background: '#111827', border: '1px solid #1f2937', radius: 0, opacity: 1, fitMode: 'cover', widgetType: 'queue' },
        { id: 'z-c2', name: 'Column 2', x: 33.33, y: 0, width: 33.34, height: 100, zIndex: 1, background: '#000000', border: 'none', radius: 0, opacity: 1, fitMode: 'cover', widgetType: 'video' },
        { id: 'z-c3', name: 'Column 3', x: 66.67, y: 0, width: 33.33, height: 100, zIndex: 1, background: '#1f2937', border: '1px solid #374151', radius: 0, opacity: 1, fitMode: 'contain', widgetType: 'text' },
      ],
    },
    {
      id: 'tpl-l-shape',
      name: 'L-Shape',
      description: 'Main showcase with right sidebar and bottom ticker',
      canvasWidth: 1920,
      canvasHeight: 1080,
      orientation: 'LANDSCAPE',
      zones: [
        { id: 'z-main', name: 'Main Media', x: 0, y: 0, width: 75, height: 88, zIndex: 1, background: '#000000', border: 'none', radius: 0, opacity: 1, fitMode: 'cover', widgetType: 'video' },
        { id: 'z-side', name: 'Sidebar', x: 75, y: 0, width: 25, height: 88, zIndex: 2, background: '#111827', border: '1px solid #374151', radius: 0, opacity: 1, fitMode: 'contain', widgetType: 'queue' },
        { id: 'z-ticker', name: 'Footer Ticker', x: 0, y: 88, width: 100, height: 12, zIndex: 3, background: '#dc2626', border: 'none', radius: 0, opacity: 1, fitMode: 'cover', widgetType: 'ticker' },
      ],
    },
    {
      id: 'tpl-main-sidebar-footer',
      name: 'Main + Sidebar + Footer Ticker',
      description: 'Left queue sidebar, main media, and bottom ticker + clock',
      canvasWidth: 1920,
      canvasHeight: 1080,
      orientation: 'LANDSCAPE',
      zones: [
        { id: 'z-sidebar', name: 'Left Sidebar', x: 0, y: 0, width: 30, height: 90, zIndex: 2, background: '#111827', border: '1px solid #1f2937', radius: 8, opacity: 1, fitMode: 'contain', widgetType: 'queue' },
        { id: 'z-main', name: 'Main Content', x: 30, y: 0, width: 70, height: 90, zIndex: 1, background: '#000000', border: 'none', radius: 8, opacity: 1, fitMode: 'cover', widgetType: 'image' },
        { id: 'z-ticker', name: 'Running Text', x: 0, y: 90, width: 82, height: 10, zIndex: 3, background: '#991b1b', border: 'none', radius: 0, opacity: 1, fitMode: 'cover', widgetType: 'ticker' },
        { id: 'z-clock', name: 'Clock & Date', x: 82, y: 90, width: 18, height: 10, zIndex: 3, background: '#111827', border: 'none', radius: 0, opacity: 1, fitMode: 'contain', widgetType: 'clock' },
      ],
    },
  ];

  for (const tpl of layoutTemplates) {
    const zonesJson = JSON.stringify(tpl.zones);
    const existing = await prisma.layout.findUnique({ where: { id: tpl.id } });
    if (!existing) {
      await prisma.layout.create({
        data: {
          id: tpl.id,
          tenantId: null,
          name: tpl.name,
          description: tpl.description,
          canvasWidth: tpl.canvasWidth,
          canvasHeight: tpl.canvasHeight,
          orientation: tpl.orientation,
          currentVersion: 1,
          status: 'PUBLISHED',
          isTemplate: true,
          zonesJson,
          versions: {
            create: {
              version: 1,
              zonesJson,
              canvasWidth: tpl.canvasWidth,
              canvasHeight: tpl.canvasHeight,
              orientation: tpl.orientation,
              note: 'Seed template v1',
            },
          },
        },
      });
    }
  }

  const existingAdmin = await prisma.user.findFirst({ where: { tenantId: null } });
  if (!existingAdmin) {
    const superAdminRole = await prisma.role.findFirst({ where: { name: 'Super Admin', tenantId: null } });
    const seedPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@1234';
    const seedEmail = process.env.SEED_ADMIN_EMAIL || 'admin@pramitha.id';
    const passwordHash = await argon2.hash(seedPassword);
    const adminUser = await prisma.user.create({
      data: {
        email: seedEmail,
        passwordHash,
        displayName: 'Super Admin',
        tenantId: null,
        isActive: true,
      },
    });
    if (superAdminRole) {
      await prisma.userRole.create({ data: { userId: adminUser.id, roleId: superAdminRole.id } });
    }
    console.log(`Super admin seeded: ${seedEmail}`);
  }

  console.log('Seed complete.');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
