import { WidgetDefinition } from '../widget.interface';
import { imageWidget, videoWidget, pdfWidget } from './media-widgets.widget';
import {
  webWidget,
  youtubeWidget,
  tickerWidget,
  clockWidget,
  textWidget,
  htmlWidget,
} from './web-text-widgets.widget';
import { rssWidget, weatherWidget } from './data-widgets.widget';

export const BUILTIN_WIDGET_PROVIDERS: WidgetDefinition[] = [
  imageWidget,
  videoWidget,
  pdfWidget,
  webWidget,
  tickerWidget,
  clockWidget,
  rssWidget,
  youtubeWidget,
  weatherWidget,
  textWidget,
  htmlWidget,
];
