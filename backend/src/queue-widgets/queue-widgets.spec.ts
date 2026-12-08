import { WidgetRegistryService } from '../widgets/widget-registry.service';
import { QueueWidgetsModule } from './queue-widgets.module';

describe('QueueWidgetsModule', () => {
  it('registers all 4 queue widgets dynamically without modifying core WidgetsModule', () => {
    const prisma: any = { widgetCache: {} };
    const settings: any = { get: jest.fn() };
    const registry = new WidgetRegistryService(prisma, settings);
    const mod = new QueueWidgetsModule(registry);
    mod.onModuleInit();

    const keys = registry.getAll().map(w => w.key);
    expect(keys).toContain('queue-current');
    expect(keys).toContain('queue-counters');
    expect(keys).toContain('queue-waiting');
    expect(keys).toContain('queue-announcement');
  });
});
