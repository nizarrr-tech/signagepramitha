import { ComponentType } from 'react';
import { FrontendWidgetPlugin, WidgetRendererProps } from './types';
import { BUILTIN_FRONTEND_WIDGETS } from './providers';

const registryMap = new Map<string, ComponentType<WidgetRendererProps>>();

export function registerWidgetRenderer(plugin: FrontendWidgetPlugin) {
  registryMap.set(plugin.key, plugin.Renderer);
}

for (const plugin of BUILTIN_FRONTEND_WIDGETS) {
  registerWidgetRenderer(plugin);
}

export function getWidgetRenderer(key: string): ComponentType<WidgetRendererProps> | null {
  return registryMap.get(key) || null;
}

export function listRegisteredWidgetKeys(): string[] {
  return Array.from(registryMap.keys());
}
