export type WidgetFieldType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'color'
  | 'select'
  | 'textarea'
  | 'url'
  | 'media';

export interface WidgetFieldSchema {
  key: string;
  label: string;
  type: WidgetFieldType;
  required?: boolean;
  default?: any;
  min?: number;
  max?: number;
  options?: { label: string; value: string }[];
  placeholder?: string;
  mediaFilter?: 'IMAGE' | 'VIDEO' | 'PDF';
}

export interface WidgetSchema {
  type: 'object';
  fields: WidgetFieldSchema[];
}

export interface WidgetResolveContext {
  tenantId: string | null;
  getSetting: (key: string) => Promise<any>;
  getCache: (cacheKey: string) => Promise<any | null>;
  setCache: (cacheKey: string, payload: any, ttlSeconds: number) => Promise<void>;
}

export interface WidgetDefinition {
  key: string;
  label: string;
  category: 'media' | 'data' | 'web' | 'text' | 'queue' | 'custom';
  description: string;
  schema: WidgetSchema;
  defaults: Record<string, any>;
  validate?: (config: Record<string, any>) => Promise<string[]> | string[];
  resolveData?: (config: Record<string, any>, ctx: WidgetResolveContext) => Promise<any>;
}
