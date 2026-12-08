import { WidgetRegistryService } from './widget-registry.service';

describe('WidgetRegistryService', () => {
  let registry: WidgetRegistryService;

  beforeEach(() => {
    const prisma: any = { widgetCache: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() } };
    const settings: any = { get: jest.fn().mockResolvedValue(null) };
    registry = new WidgetRegistryService(prisma, settings);
  });

  it('registers all 11 built-in widgets', () => {
    const keys = registry.getAll().map(w => w.key);
    for (const k of ['image', 'video', 'pdf', 'web', 'ticker', 'clock', 'rss', 'youtube', 'weather', 'text', 'html']) {
      expect(keys).toContain(k);
    }
  });

  it('allows registering a dummy widget dynamically without core edits', async () => {
    registry.register({
      key: 'dummy-counter',
      label: 'Dummy Counter',
      category: 'custom',
      description: 'Test plugin widget',
      schema: {
        type: 'object',
        fields: [{ key: 'start', label: 'Start', type: 'number', required: true, min: 0 }],
      },
      defaults: { start: 1 },
    });

    const ok = await registry.validateConfig('dummy-counter', { start: 5 });
    expect(ok.valid).toBe(true);

    const bad = await registry.validateConfig('dummy-counter', { start: -1 });
    expect(bad.valid).toBe(false);
  });

  it('blocks private IPs on web and rss widgets', async () => {
    const webRes = await registry.validateConfig('web', { url: 'http://192.168.1.1/admin' });
    expect(webRes.valid).toBe(false);

    const rssRes = await registry.validateConfig('rss', { url: 'http://127.0.0.1/feed.xml' });
    expect(rssRes.valid).toBe(false);
  });

  it('sanitizes custom HTML output', async () => {
    const data = await registry.resolveData('html', { html: '<p>Hi</p><script>alert(1)</script>' }, 'T1');
    expect(data.sanitizedHtml).toBe('<p>Hi</p>');
  });
});
