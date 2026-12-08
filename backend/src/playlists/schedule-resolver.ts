export interface TimeSlotWindow {
  start: string; // HH:MM
  end: string;   // HH:MM
}

export interface ScheduleWindowRule {
  startDate?: string;   // YYYY-MM-DD
  endDate?: string;     // YYYY-MM-DD
  daysOfWeek?: number[]; // 0=Sun .. 6=Sat
  timeSlots?: TimeSlotWindow[];
}

export interface ResolvablePlaylistItem {
  id: string;
  orderIndex: number;
  widgetKey: string;
  config: Record<string, any>;
  durationSec: number;
  transition: string;
  schedule?: ScheduleWindowRule | null;
  isEnabled: boolean;
}

export interface ResolvablePlaylist {
  id: string;
  loop: boolean;
  defaultTransition: string;
  fallbackWidgetKey?: string | null;
  fallbackConfig?: Record<string, any> | null;
  schedule?: ScheduleWindowRule | null;
  items: ResolvablePlaylistItem[];
}

export interface ResolvableEmergencyOverride {
  id: string;
  title: string;
  targetType: 'ALL' | 'GROUP' | 'SCREEN' | string;
  targetId?: string | null;
  widgetKey: string;
  config: Record<string, any>;
  priority: number;
  startsAt: string | Date;
  expiresAt: string | Date;
  isActive: boolean;
}

export interface ZonedParts {
  dateStr: string;   // YYYY-MM-DD
  dayOfWeek: number; // 0..6
  minutesOfDay: number;
}

const WEEKDAY_MAP: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

export function getZonedParts(date: Date, timezone: string): ZonedParts {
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

  const parts = fmt.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  const year = map.year;
  const month = map.month;
  const day = map.day;
  const rawHour = Number(map.hour);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute);
  const weekdayKey = (map.weekday || 'sun').slice(0, 3).toLowerCase();

  return {
    dateStr: `${year}-${month}-${day}`,
    dayOfWeek: WEEKDAY_MAP[weekdayKey] ?? 0,
    minutesOfDay: hour * 60 + minute,
  };
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function isWindowActive(
  rule: ScheduleWindowRule | null | undefined,
  zoned: ZonedParts,
): boolean {
  if (!rule) return true;

  if (rule.startDate && zoned.dateStr < rule.startDate) return false;
  if (rule.endDate && zoned.dateStr > rule.endDate) return false;

  if (Array.isArray(rule.daysOfWeek) && rule.daysOfWeek.length > 0) {
    if (!rule.daysOfWeek.includes(zoned.dayOfWeek)) return false;
  }

  if (Array.isArray(rule.timeSlots) && rule.timeSlots.length > 0) {
    const matched = rule.timeSlots.some(slot => {
      const start = toMinutes(slot.start);
      const end = toMinutes(slot.end);
      if (start < 0 || end < 0) return false;
      if (start <= end) {
        return zoned.minutesOfDay >= start && zoned.minutesOfDay < end;
      }
      // Overnight slot e.g. 22:00 -> 06:00
      return zoned.minutesOfDay >= start || zoned.minutesOfDay < end;
    });
    if (!matched) return false;
  }

  return true;
}

export function selectActiveOverride(
  overrides: ResolvableEmergencyOverride[],
  screen: { id: string; groupId?: string | null },
  currentTime: Date,
): ResolvableEmergencyOverride | null {
  const nowMs = currentTime.getTime();
  const matching = overrides
    .filter(o => {
      if (!o.isActive) return false;
      const startMs = new Date(o.startsAt).getTime();
      const expMs = new Date(o.expiresAt).getTime();
      if (nowMs < startMs || nowMs >= expMs) return false;
      if (o.targetType === 'ALL') return true;
      if (o.targetType === 'SCREEN') return o.targetId === screen.id;
      if (o.targetType === 'GROUP') return Boolean(screen.groupId && o.targetId === screen.groupId);
      return false;
    })
    .sort((a, b) => b.priority - a.priority);

  return matching[0] || null;
}

export interface ResolvedPlaybackItem {
  id: string;
  widgetKey: string;
  config: Record<string, any>;
  durationSec: number;
  transition: string;
  isFallback?: boolean;
  isOverride?: boolean;
  isAd?: boolean;
  placementId?: string;
  creativeId?: string;
}

export interface ResolvableAdPlacement {
  id: string;
  creativeId: string;
  widgetKey: string;
  config: Record<string, any>;
  targetType: 'ALL' | 'GROUP' | 'SCREEN' | string;
  targetId?: string | null;
  layoutId?: string | null;
  zoneId?: string | null;
  startDate: string;
  endDate: string;
  daysOfWeek: number[];
  timeSlots: TimeSlotWindow[];
  durationSec: number;
  frequency: number;
  rotationRule: 'EVERY_N_ITEMS' | 'EVERY_N_MINUTES' | 'FIXED_TIME' | string;
  priority: number;
  status: string;
  approvalStatus: string;
}

export function selectActiveAds(
  ads: ResolvableAdPlacement[],
  screen: { id: string; groupId?: string | null },
  zoneId: string | undefined,
  layoutId: string | undefined,
  zoned: ZonedParts,
): ResolvableAdPlacement[] {
  return ads
    .filter(ad => {
      if (ad.status !== 'active' || ad.approvalStatus !== 'PUBLISHED') return false;
      if (ad.targetType === 'SCREEN' && ad.targetId !== screen.id) return false;
      if (ad.targetType === 'GROUP' && (!screen.groupId || ad.targetId !== screen.groupId)) return false;
      if (ad.layoutId && layoutId && ad.layoutId !== layoutId) return false;
      if (ad.zoneId && zoneId && ad.zoneId !== zoneId) return false;
      if (ad.zoneId && !zoneId) return false;
      return isWindowActive(
        { startDate: ad.startDate, endDate: ad.endDate, daysOfWeek: ad.daysOfWeek, timeSlots: ad.timeSlots },
        zoned,
      );
    })
    .sort((a, b) => b.priority - a.priority);
}

export function injectAdsIntoSequence(
  baseItems: ResolvedPlaybackItem[],
  ads: ResolvableAdPlacement[],
  zoned: ZonedParts,
): ResolvedPlaybackItem[] {
  if (!ads.length) return baseItems;
  let seq = [...baseItems];

  const toAdItem = (ad: ResolvableAdPlacement): ResolvedPlaybackItem => ({
    id: `ad-${ad.id}`,
    widgetKey: ad.widgetKey,
    config: ad.config || {},
    durationSec: ad.durationSec || 15,
    transition: 'fade',
    isAd: true,
    placementId: ad.id,
    creativeId: ad.creativeId,
  });

  // FIXED_TIME ads matching current minute take priority at front
  const fixedNow = ads.filter(
    ad =>
      ad.rotationRule === 'FIXED_TIME' &&
      (ad.timeSlots || []).some(s => toMinutes(s.start) === zoned.minutesOfDay),
  );
  if (fixedNow.length > 0) {
    seq = [...fixedNow.map(toAdItem), ...seq];
  }

  // EVERY_N_MINUTES
  const minuteAds = ads.filter(
    ad =>
      ad.rotationRule === 'EVERY_N_MINUTES' &&
      (ad.frequency <= 1 || zoned.minutesOfDay % ad.frequency === 0),
  );
  for (const ad of minuteAds) {
    seq.unshift(toAdItem(ad));
  }

  // EVERY_N_ITEMS
  const itemAds = ads.filter(ad => ad.rotationRule === 'EVERY_N_ITEMS');
  for (const ad of itemAds) {
    const adItem = toAdItem(ad);
    if (seq.length === 0) {
      seq.push(adItem);
      continue;
    }
    const step = Math.max(1, ad.frequency || 1);
    const out: ResolvedPlaybackItem[] = [];
    for (let i = 0; i < seq.length; i++) {
      out.push(seq[i]);
      if ((i + 1) % step === 0) {
        out.push(adItem);
      }
    }
    seq = out;
  }

  return seq;
}

export function resolveSchedule(input: {
  screen: { id: string; groupId?: string | null; timezone: string };
  zoneId?: string;
  layoutId?: string;
  playlist?: ResolvablePlaylist | null;
  overrides?: ResolvableEmergencyOverride[];
  ads?: ResolvableAdPlacement[];
  currentTime: Date;
}): {
  mode: 'OVERRIDE' | 'PLAYLIST' | 'FALLBACK' | 'EMPTY';
  zoned: ZonedParts;
  override: ResolvableEmergencyOverride | null;
  items: ResolvedPlaybackItem[];
} {
  const zoned = getZonedParts(input.currentTime, input.screen.timezone || 'UTC');
  const activeOverride = selectActiveOverride(
    input.overrides || [],
    input.screen,
    input.currentTime,
  );

  if (activeOverride) {
    return {
      mode: 'OVERRIDE',
      zoned,
      override: activeOverride,
      items: [
        {
          id: `override-${activeOverride.id}`,
          widgetKey: activeOverride.widgetKey,
          config: activeOverride.config || {},
          durationSec: 60,
          transition: 'cut',
          isOverride: true,
        },
      ],
    };
  }

  const pl = input.playlist;
  if (!pl) {
    return { mode: 'EMPTY', zoned, override: null, items: [] };
  }

  const playlistActive = isWindowActive(pl.schedule, zoned);
  const activeItems = playlistActive
    ? [...pl.items]
        .filter(it => it.isEnabled !== false && isWindowActive(it.schedule, zoned))
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map(it => ({
          id: it.id,
          widgetKey: it.widgetKey,
          config: it.config || {},
          durationSec: it.durationSec || 10,
          transition: it.transition || pl.defaultTransition || 'fade',
        }))
    : [];

  const activeAds = selectActiveAds(
    input.ads || [],
    input.screen,
    input.zoneId,
    input.layoutId,
    zoned,
  );

  if (activeItems.length > 0 || activeAds.length > 0) {
    const combined = injectAdsIntoSequence(activeItems, activeAds, zoned);
    return { mode: 'PLAYLIST', zoned, override: null, items: combined };
  }

  if (pl.fallbackWidgetKey) {
    return {
      mode: 'FALLBACK',
      zoned,
      override: null,
      items: [
        {
          id: `fallback-${pl.id}`,
          widgetKey: pl.fallbackWidgetKey,
          config: pl.fallbackConfig || {},
          durationSec: 30,
          transition: pl.defaultTransition || 'fade',
          isFallback: true,
        },
      ],
    };
  }

  return { mode: 'EMPTY', zoned, override: null, items: [] };
}
