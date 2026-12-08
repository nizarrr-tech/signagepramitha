import { FrontendWidgetPlugin } from '../types';
import { mediaWidgetPlugins } from './MediaWidgets';
import { webTextWidgetPlugins } from './WebTextWidgets';
import { dataWidgetPlugins } from './DataWidgets';

export const BUILTIN_FRONTEND_WIDGETS: FrontendWidgetPlugin[] = [
  ...mediaWidgetPlugins,
  ...webTextWidgetPlugins,
  ...dataWidgetPlugins,
];
