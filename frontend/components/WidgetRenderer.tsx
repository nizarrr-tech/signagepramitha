import { getWidgetRenderer } from '../widgets/registry';

interface Props {
  widgetKey: string;
  config: Record<string, any>;
  tenantId?: string | null;
  timezone?: string;
  fitMode?: 'cover' | 'contain' | 'fill';
}

export default function WidgetRenderer({ widgetKey, config, tenantId, timezone, fitMode }: Props) {
  const Renderer = getWidgetRenderer(widgetKey);
  if (!Renderer) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-900 text-gray-400 text-xs p-2">
        Unsupported widget: {widgetKey}
      </div>
    );
  }
  return <Renderer config={config || {}} tenantId={tenantId} timezone={timezone} fitMode={fitMode} />;
}
