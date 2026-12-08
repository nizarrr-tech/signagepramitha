import { detectAdConflicts } from './ad-conflict';
import { resolveSchedule, ResolvableAdPlacement } from '../playlists/schedule-resolver';

describe('Paid Ads Conflict & Schedule Integration', () => {
  it('flags overlapping placements on the same zone and time window', () => {
    const conflicts = detectAdConflicts(
      {
        targetType: 'SCREEN',
        targetId: 's1',
        zoneId: 'z-main',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        daysOfWeek: [1, 2, 3],
        timeSlots: [{ start: '09:00', end: '11:00' }],
        priority: 10,
      },
      [
        {
          id: 'p-existing',
          targetType: 'SCREEN',
          targetId: 's1',
          zoneId: 'z-main',
          startDate: '2026-12-05',
          endDate: '2026-12-10',
          daysOfWeek: [2],
          timeSlots: [{ start: '08:00', end: '10:00' }],
          priority: 20,
        },
        {
          id: 'p-other-zone',
          targetType: 'SCREEN',
          targetId: 's1',
          zoneId: 'z-sidebar',
          startDate: '2026-12-01',
          endDate: '2026-12-31',
          daysOfWeek: [1, 2, 3],
          timeSlots: [{ start: '08:00', end: '10:00' }],
          priority: 10,
        },
      ],
    );

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].existingId).toBe('p-existing');
  });

  it('plays an 08:00-10:00 zone X ad only inside that window in screen timezone', () => {
    const ad: ResolvableAdPlacement = {
      id: 'ad1',
      creativeId: 'cr1',
      widgetKey: 'image',
      config: { url: '/ad.jpg' },
      targetType: 'ALL',
      zoneId: 'zone-x',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      daysOfWeek: [],
      timeSlots: [{ start: '08:00', end: '10:00' }],
      durationSec: 15,
      frequency: 1,
      rotationRule: 'EVERY_N_ITEMS',
      priority: 50,
      status: 'active',
      approvalStatus: 'PUBLISHED',
    };

    const basePlaylist = {
      id: 'pl1',
      loop: true,
      defaultTransition: 'fade',
      items: [
        { id: 'i1', orderIndex: 0, widgetKey: 'image', config: { url: '/1.jpg' }, durationSec: 10, transition: 'fade', isEnabled: true },
      ],
    };

    // 02:00 UTC = 09:00 Asia/Jakarta -> INSIDE 08:00-10:00
    const inside = resolveSchedule({
      screen: { id: 's1', timezone: 'Asia/Jakarta' },
      zoneId: 'zone-x',
      playlist: basePlaylist,
      ads: [ad],
      currentTime: new Date('2026-12-08T02:00:00Z'),
    });
    expect(inside.items.some(i => i.isAd && i.placementId === 'ad1')).toBe(true);

    // 04:00 UTC = 11:00 Asia/Jakarta -> OUTSIDE 08:00-10:00
    const outside = resolveSchedule({
      screen: { id: 's1', timezone: 'Asia/Jakarta' },
      zoneId: 'zone-x',
      playlist: basePlaylist,
      ads: [ad],
      currentTime: new Date('2026-12-08T04:00:00Z'),
    });
    expect(outside.items.some(i => i.isAd)).toBe(false);

    // Wrong zone -> OUTSIDE
    const wrongZone = resolveSchedule({
      screen: { id: 's1', timezone: 'Asia/Jakarta' },
      zoneId: 'zone-y',
      playlist: basePlaylist,
      ads: [ad],
      currentTime: new Date('2026-12-08T02:00:00Z'),
    });
    expect(wrongZone.items.some(i => i.isAd)).toBe(false);
  });
});
