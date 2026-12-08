import { ComponentType } from 'react';

export interface WidgetFieldSchema {
  key: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'color' | 'select' | 'textarea' | 'url' | 'media';
  required?: boolean;
  default?: any;
  min?: number;
  max?: number;
  options?: { label: string; value: string }[];
  placeholder?: string;
  mediaFilter?: 'IMAGE' | 'VIDEO' | 'PDF';
}

export interface WidgetMeta {
  key: string;
  label: string;
  category: string;
  description: string;
  schema: { type: 'object'; fields: WidgetFieldSchema[] };
  defaults: Record<string, any>;
}

export interface WidgetRendererProps {
  config: Record<string, any>;
  tenantId?: string | null;
  timezone?: string;
  fitMode?: 'cover' | 'contain' | 'fill';
}

export interface FrontendWidgetPlugin {
  key: string;
  Renderer: ComponentType<WidgetRendererProps>;
}
