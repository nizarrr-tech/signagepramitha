export interface TimeSlotWindow { start: string; end: string; }
export interface ScheduleWindowRule {
  startDate?: string;
  endDate?: string;
  daysOfWeek?: number[];
  timeSlots?: TimeSlotWindow[];
}

const WEEKDAY_MAP: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

export function getZonedParts(date: Date, timezone: string) {
  const tz = timezone || 'UTC';
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const rawH = Number(map.hour);
  const hour = rawH === 24 ? 0 : rawH;
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    dayOfWeek: WEEKDAY_MAP[(map.weekday || 'sun').slice(0, 3).toLowerCase()] ?? 0,
    minutesOfDay: hour * 60 + Number(map.minute),
  };
}

function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return Number.isNaN(h) || Number.isNaN(m) ? -1 : h * 60 + m;
}

export function isWindowActive(rule: ScheduleWindowRule | null | undefined, zoned: ReturnType<typeof getZonedParts>): boolean {
  if (!rule) return true;
  if (rule.startDate && zoned.dateStr < rule.startDate) return false;
  if (rule.endDate && zoned.dateStr > rule.endDate) return false;
  if (Array.isArray(rule.daysOfWeek) && rule.daysOfWeek.length > 0 && !rule.daysOfWeek.includes(zoned.dayOfWeek)) {
    return false;
  }
  if (Array.isArray(rule.timeSlots) && rule.timeSlots.length > 0) {
    const matched = rule.timeSlots.some(s => {
      const start = toMin(s.start);
      const end = toMin(s.end);
      if (start < 0 || end < 0) return false;
      return start <= end
        ? zoned.minutesOfDay >= start && zoned.minutesOfDay < end
        : zoned.minutesOfDay >= start || zoned.minutesOfDay < end;
    });
    if (!matched) return false;
  }
  return true;
}

export function resolveClientZone(input: {
  screen: { id: string; groupId?: string | null; timezone?: string };
  zoneId: string;
  layoutId?: string;
  playlist?: any;
  overrides?: any[];
  ads?: any[];
  currentTime?: Date;
}) {
  const now = input.currentTime || new Date();
  const zoned = getZonedParts(now, input.screen.timezone || 'Asia/Jakarta');

  const nowMs = now.getTime();
  const activeOverride = (input.overrides || [])
    .filter(o => {
      if (!o.isActive) return false;
      const sMs = new Date(o.startsAt).getTime();
      const eMs = new Date(o.expiresAt).getTime();
      if (nowMs < sMs || nowMs >= eMs) return false;
      if (o.targetType === 'ALL') return true;
      if (o.targetType === 'SCREEN') return o.targetId === input.screen.id;
      if (o.targetType === 'GROUP') return Boolean(input.screen.groupId && o.targetId === input.screen.groupId);
      return false;
    })
    .sort((a, b) => b.priority - a.priority)[0] || null;

  if (activeOverride) {
    return {
      mode: 'OVERRIDE',
      items: [{
        id: `override-${activeOverride.id}`,
        widgetKey: activeOverride.widgetKey,
        config: activeOverride.config || {},
        durationSec: 60,
        transition: 'cut',
        isOverride: true,
      }],
    };
  }

  const pl = input.playlist;
  const plItems = pl && isWindowActive(pl.schedule, zoned)
    ? [...(pl.items || [])]
        .filter((it: any) => it.isEnabled !== false && isWindowActive(it.schedule, zoned))
        .sort((a: any, b: any) => a.orderIndex - b.orderIndex)
        .map((it: any) => ({
          id: it.id,
          widgetKey: it.widgetKey,
          config: it.config || {},
          durationSec: it.durationSec || 10,
          transition: it.transition || pl.defaultTransition || 'fade',
        }))
    : [];

  const activeAds = (input.ads || [])
    .filter(ad => {
      if (ad.status !== 'active' || ad.approvalStatus !== 'PUBLISHED') return false;
      if (ad.targetType === 'SCREEN' && ad.targetId !== input.screen.id) return false;
      if (ad.targetType === 'GROUP' && (!input.screen.groupId || ad.targetId !== input.screen.groupId)) return false;
      if (ad.layoutId && input.layoutId && ad.layoutId !== input.layoutId) return false;
      if (ad.zoneId && ad.zoneId !== input.zoneId) return false;
      return isWindowActive({
        startDate: ad.startDate,
        endDate: ad.endDate,
        daysOfWeek: ad.daysOfWeek,
        timeSlots: ad.timeSlots,
      }, zoned);
    })
    .sort((a, b) => b.priority - a.priority);

  let combined = [...plItems];
  for (const ad of activeAds) {
    const adItem = {
      id: `ad-${ad.id}`,
      widgetKey: ad.widgetKey,
      config: ad.config || {},
      durationSec: ad.durationSec || 15,
      transition: 'fade',
      isAd: true,
      placementId: ad.id,
      creativeId: ad.creativeId,
    };
    if (ad.rotationRule === 'EVERY_N_ITEMS') {
      const step = Math.max(1, ad.frequency || 1);
      if (!combined.length) combined.push(adItem);
      else {
        const out: any[] = [];
        combined.forEach((item, idx) => {
          out.push(item);
          if ((idx + 1) % step === 0) out.push(adItem);
        });
        combined = out;
      }
    } else {
      combined.unshift(adItem);
    }
  }

  if (combined.length > 0) return { mode: 'PLAYLIST', items: combined };
  if (pl?.fallbackWidgetKey) {
    return {
      mode: 'FALLBACK',
      items: [{
        id: `fallback-${pl.id}`,
        widgetKey: pl.fallbackWidgetKey,
        config: pl.fallbackConfig || {},
        durationSec: 30,
        transition: 'fade',
        isFallback: true,
      }],
    };
  }
  return { mode: 'EMPTY', items: [] };
}
