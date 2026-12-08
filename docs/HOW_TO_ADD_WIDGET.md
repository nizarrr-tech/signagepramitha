# How to Add a New Widget Type

Adding a new widget requires **zero changes** to core router, layout engine, config form generator, or player renderer.

## 1. Backend Definition (`backend/src/widgets/providers/<your-widget>.widget.ts`)

Create a `WidgetDefinition`:

```ts
import { WidgetDefinition } from '../widget.interface';

export const myCounterWidget: WidgetDefinition = {
  key: 'my-counter',
  label: 'My Counter',
  category: 'custom',
  description: 'Displays a configurable counter',
  schema: {
    type: 'object',
    fields: [
      { key: 'title', label: 'Title', type: 'string', required: true, default: 'Counter' },
      { key: 'count', label: 'Initial Value', type: 'number', default: 10, min: 0 },
      { key: 'color', label: 'Accent Color', type: 'color', default: '#3b82f6' },
    ],
  },
  defaults: { title: 'Counter', count: 10, color: '#3b82f6' },
  validate(config) {
    const errors: string[] = [];
    if (Number(config.count) < 0) errors.push('count must be >= 0');
    return errors;
  },
};
```

Export and append it to `BUILTIN_WIDGET_PROVIDERS` in `backend/src/widgets/providers/index.ts` — **OR** for feature modules (such as Queue Widgets), inject `WidgetRegistryService` in `onModuleInit()` and call `this.registry.register(myCounterWidget)`.

## 2. Frontend Renderer (`frontend/widgets/providers/<YourWidget>.tsx`)

Create a React component accepting `WidgetRendererProps`:

```tsx
import { WidgetRendererProps, FrontendWidgetPlugin } from '../types';

export function MyCounterRenderer({ config }: WidgetRendererProps) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center text-white" style={{ background: config.color }}>
      <div className="text-sm">{config.title}</div>
      <div className="text-4xl font-bold">{config.count}</div>
    </div>
  );
}

export const myCounterPlugins: FrontendWidgetPlugin[] = [
  { key: 'my-counter', Renderer: MyCounterRenderer },
];
```

Spread `...myCounterPlugins` into `BUILTIN_FRONTEND_WIDGETS` in `frontend/widgets/providers/index.ts` (or call `registerWidgetRenderer(...)` from your feature module).

## 3. What Happens Automatically
- `GET /api/widgets` immediately exposes your widget metadata & JSON schema.
- `WidgetConfigForm` auto-generates the editor inputs from `schema.fields`.
- `WidgetRenderer` & the Player resolve your renderer by `key` via the registry map.
- If your widget fetches external URLs on the backend, always use `safeFetchText()` / `assertSafePublicUrl()` from `backend/src/common/security/ssrf-guard.ts`.
