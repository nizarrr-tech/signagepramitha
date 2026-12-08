import { WidgetDefinition } from '../widget.interface';
import { assertSafePublicUrl, safeFetchText } from '../../common/security/ssrf-guard';

function parseRssItems(xml: string, limit: number) {
  const items: { title: string; link: string; pubDate: string }[] = [];
  const itemMatches = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  for (const block of itemMatches.slice(0, limit)) {
    const titleMatch = block.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const linkMatch =
      block.match(/<link[^>]*href=["']([^"']+)["']/i) ||
      block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const dateMatch = block.match(/<(?:pubDate|updated|published)[^>]*>([\s\S]*?)<\/(?:pubDate|updated|published)>/i);
    const title = (titleMatch?.[1] || '').replace(/<[^>]+>/g, '').trim();
    const link = (linkMatch?.[1] || '').trim();
    const pubDate = (dateMatch?.[1] || '').trim();
    if (title) items.push({ title, link, pubDate });
  }
  return items;
}

export const rssWidget: WidgetDefinition = {
  key: 'rss',
  label: 'RSS Feed',
  category: 'data',
  description: 'Server-side fetched and cached RSS/Atom news feed (SSRF protected)',
  schema: {
    type: 'object',
    fields: [
      { key: 'url', label: 'RSS Feed URL', type: 'url', required: true, placeholder: 'https://feeds.bbci.co.uk/news/rss.xml' },
      { key: 'maxItems', label: 'Max Items', type: 'number', default: 5, min: 1, max: 30 },
      { key: 'cacheTtlSec', label: 'Cache TTL (sec)', type: 'number', default: 900, min: 60, max: 86400 },
    ],
  },
  defaults: { url: '', maxItems: 5, cacheTtlSec: 900 },
  async validate(config) {
    if (!config.url) return ['url is required'];
    try {
      await assertSafePublicUrl(config.url);
      return [];
    } catch (err: any) {
      return [err.message || 'Unsafe URL'];
    }
  },
  async resolveData(config, ctx) {
    const url = String(config.url || '').trim();
    if (!url) return { items: [] };
    const maxItems = Number(config.maxItems) || 5;
    const ttl = Number(config.cacheTtlSec) || 900;
    const cacheKey = `${url}::${maxItems}`;

    const cached = await ctx.getCache(cacheKey);
    if (cached) return cached;

    const xml = await safeFetchText(url, { timeoutMs: 5000, maxRedirects: 3 });
    const items = parseRssItems(xml, maxItems);
    const payload = { url, items, fetchedAt: new Date().toISOString() };
    await ctx.setCache(cacheKey, payload, ttl);
    return payload;
  },
};

export const weatherWidget: WidgetDefinition = {
  key: 'weather',
  label: 'Weather',
  category: 'data',
  description: 'Live weather forecast using configured provider/API key from tenant settings',
  schema: {
    type: 'object',
    fields: [
      { key: 'city', label: 'City / Location', type: 'string', required: true, default: 'Jakarta' },
      { key: 'latitude', label: 'Latitude (optional)', type: 'number', default: -6.2088 },
      { key: 'longitude', label: 'Longitude (optional)', type: 'number', default: 106.8456 },
      { key: 'units', label: 'Units', type: 'select', default: 'metric', options: [{ label: 'Celsius', value: 'metric' }, { label: 'Fahrenheit', value: 'imperial' }] },
    ],
  },
  defaults: { city: 'Jakarta', latitude: -6.2088, longitude: 106.8456, units: 'metric' },
  async resolveData(config, ctx) {
    const city = String(config.city || 'Jakarta').trim();
    const units = config.units === 'imperial' ? 'imperial' : 'metric';
    const cacheKey = `${city.toLowerCase()}::${units}`;

    const cached = await ctx.getCache(cacheKey);
    if (cached) return cached;

    const provider = (await ctx.getSetting('widget.weather.provider')) || 'open-meteo';
    const apiKey = await ctx.getSetting('widget.weather.apiKey');
    let payload: any;

    if (provider === 'openweathermap' && apiKey) {
      const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=${units}&appid=${encodeURIComponent(apiKey)}`;
      const raw = await safeFetchText(url, { timeoutMs: 5000 });
      const data = JSON.parse(raw);
      payload = {
        city: data.name || city,
        temp: data.main?.temp,
        humidity: data.main?.humidity,
        condition: data.weather?.[0]?.description || '',
        units,
        provider: 'openweathermap',
        fetchedAt: new Date().toISOString(),
      };
    } else {
      const lat = Number(config.latitude ?? -6.2088);
      const lon = Number(config.longitude ?? 106.8456);
      const tempUnit = units === 'imperial' ? 'fahrenheit' : 'celsius';
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&temperature_unit=${tempUnit}`;
      const raw = await safeFetchText(url, { timeoutMs: 5000 });
      const data = JSON.parse(raw);
      payload = {
        city,
        temp: data.current_weather?.temperature,
        windspeed: data.current_weather?.windspeed,
        weathercode: data.current_weather?.weathercode,
        units,
        provider: 'open-meteo',
        fetchedAt: new Date().toISOString(),
      };
    }

    await ctx.setCache(cacheKey, payload, 1800);
    return payload;
  },
};
