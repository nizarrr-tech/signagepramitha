import { resolveSchedule, getZonedParts, ResolvablePlaylist } from './schedule-resolver';

describe('schedule-resolver', () => {
  const samplePlaylist: ResolvablePlaylist = {
    id: 'pl1',
    loop: true,
    defaultTransition: 'fade',
    fallbackWidgetKey: 'text',
    fallbackConfig: { title: 'Closed' },
    schedule: null,
    items: [
      {
        id: 'morning',
        orderIndex: 0,
        widgetKey: 'image',
        config: { url: '/a.jpg' },
        durationSec: 10,
        transition: 'fade',
        isEnabled: true,
        schedule: {
          daysOfWeek: [1, 2, 3, 4, 5], // Mon-Fri
          timeSlots: [{ start: '08:00', end: '12:00' }],
        },
      },
      {
        id: 'allday',
        orderIndex: 1,
        widgetKey: 'clock',
        config: {},
        durationSec: 15,
        transition: 'cut',
        isEnabled: true,
        schedule: null,
      },
    ],
  };

  it('handles timezone conversion across day boundaries (UTC -> Asia/Jakarta +07:00)', () => {
    // 2026-12-07 23:30 UTC (Monday night UTC) == 2026-12-08 06:30 Tuesday in Asia/Jakarta
    const utcMondayNight = new Date('2026-12-07T23:30:00Z');
    const jkt = getZonedParts(utcMondayNight, 'Asia/Jakarta');
    expect(jkt.dateStr).toBe('2026-12-08');
    expect(jkt.dayOfWeek).toBe(2); // Tuesday
    expect(jkt.minutesOfDay).toBe(6 * 60 + 30);

    // 2026-12-08 02:00 UTC == 09:00 Asia/Jakarta (Tuesday) -> morning item active!
    const jktMorning = resolveSchedule({
      screen: { id: 's1', timezone: 'Asia/Jakarta' },
      playlist: samplePlaylist,
      currentTime: new Date('2026-12-08T02:00:00Z'),
    });
    expect(jktMorning.mode).toBe('PLAYLIST');
    expect(jktMorning.items.map(i => i.id)).toEqual(['morning', 'allday']);

    // Same instant in America/New_York (-05:00) == 21:00 Monday -> morning item NOT active!
    const nyNight = resolveSchedule({
      screen: { id: 's1', timezone: 'America/New_York' },
      playlist: samplePlaylist,
      currentTime: new Date('2026-12-08T02:00:00Z'),
    });
    expect(nyNight.items.map(i => i.id)).toEqual(['allday']);
  });

  it('returns fallback when playlist schedule window is inactive', () => {
    const weekendOnly: ResolvablePlaylist = {
      ...samplePlaylist,
      schedule: { startDate: '2026-12-10', endDate: '2026-12-12' },
    };
    const res = resolveSchedule({
      screen: { id: 's1', timezone: 'Asia/Jakarta' },
      playlist: weekendOnly,
      currentTime: new Date('2026-12-08T03:00:00Z'),
    });
    expect(res.mode).toBe('FALLBACK');
    expect(res.items[0].isFallback).toBe(true);
  });

  it('activates emergency override with top priority and auto-reverts after expiry', () => {
    const overrides = [
      {
        id: 'ov1',
        title: 'Fire Drill',
        targetType: 'SCREEN',
        targetId: 's1',
        widgetKey: 'text',
        config: { title: 'EVACUATE' },
        priority: 100,
        startsAt: new Date('2026-12-08T02:00:00Z'),
        expiresAt: new Date('2026-12-08T02:10:00Z'),
        isActive: true,
      },
    ];

    const during = resolveSchedule({
      screen: { id: 's1', timezone: 'Asia/Jakarta' },
      playlist: samplePlaylist,
      overrides,
      currentTime: new Date('2026-12-08T02:05:00Z'),
    });
    expect(during.mode).toBe('OVERRIDE');
    expect(during.items[0].config.title).toBe('EVACUATE');

    const afterExpiry = resolveSchedule({
      screen: { id: 's1', timezone: 'Asia/Jakarta' },
      playlist: samplePlaylist,
      overrides,
      currentTime: new Date('2026-12-08T02:10:00Z'),
    });
    expect(afterExpiry.mode).toBe('PLAYLIST');
    expect(afterExpiry.override).toBeNull();
  });
});
