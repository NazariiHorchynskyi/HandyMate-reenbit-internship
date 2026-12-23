import { DEFAULT_TIME_ZONE_ID, US_TIME_ZONES, matchTimeZone, offsetPairOf } from './us-time-zones';

const YEAR = 2026;

describe('US_TIME_ZONES', () => {
  it('has exactly the 11 ids of TimeZoneRules.SupportedIds on the server', () => {
    // Keep equal to src/server/ServiceProvider.Domain/Providers/TimeZoneRules.cs (the order may differ).
    expect(new Set(US_TIME_ZONES.map((zone) => zone.id))).toEqual(
      new Set([
        'America/Puerto_Rico',
        'America/New_York',
        'America/Chicago',
        'America/Denver',
        'America/Phoenix',
        'America/Los_Angeles',
        'America/Anchorage',
        'America/Adak',
        'Pacific/Honolulu',
        'Pacific/Pago_Pago',
        'Pacific/Guam',
      ]),
    );
    expect(US_TIME_ZONES).toHaveLength(11);
  });

  it('starts with Eastern, which is also the default', () => {
    expect(US_TIME_ZONES[0]).toEqual({ id: 'America/New_York', label: 'Eastern Time (ET)' });
    expect(DEFAULT_TIME_ZONE_ID).toBe('America/New_York');
  });

  it('gives every zone its own pair of offsets, so a match is never ambiguous', () => {
    const pairs = US_TIME_ZONES.map((zone) => offsetPairOf(zone.id, YEAR));
    expect(pairs).not.toContain(null);
    expect(new Set(pairs).size).toBe(US_TIME_ZONES.length);
  });
});

describe('offsetPairOf', () => {
  it.each([
    ['America/New_York', 'GMT-05:00|GMT-04:00'],
    ['America/Phoenix', 'GMT-07:00|GMT-07:00'],
    ['America/Adak', 'GMT-10:00|GMT-09:00'],
    ['Pacific/Guam', 'GMT+10:00|GMT+10:00'],
  ])('reads %s as %s', (id, pair) => {
    expect(offsetPairOf(id, YEAR)).toBe(pair);
  });

  it.each([['Mars/Olympus_Mons'], ['']])(
    'is null for an id the browser does not know (%j)',
    (id) => {
      expect(offsetPairOf(id, YEAR)).toBeNull();
    },
  );
});

describe('matchTimeZone', () => {
  it.each(US_TIME_ZONES.map((zone) => [zone.id]))('keeps the listed zone %s', (id) => {
    expect(matchTimeZone(id)).toEqual({ id, defaulted: false });
  });

  it('trims the ends, as TimeZoneRules.Find', () => {
    expect(matchTimeZone('  America/Chicago ')).toEqual({
      id: 'America/Chicago',
      defaulted: false,
    });
  });

  // The same examples as in the server's TimeZoneRulesTests, so the two copies of the rule stay equal.
  it.each([
    ['America/Detroit', 'America/New_York'],
    ['America/Indiana/Indianapolis', 'America/New_York'],
    ['America/Kentucky/Louisville', 'America/New_York'],
    ['America/Boise', 'America/Denver'],
    ['US/Central', 'America/Chicago'],
    ['US/Pacific', 'America/Los_Angeles'],
    ['America/Juneau', 'America/Anchorage'],
    // Outside the US with the same offsets: accepted (Design Note 1.8-T2, 4.5).
    ['America/Toronto', 'America/New_York'],
    ['Australia/Brisbane', 'Pacific/Guam'],
  ])('preselects %s as %s with no banner (the same offsets)', (stored, id) => {
    expect(matchTimeZone(stored)).toEqual({ id, defaulted: false });
  });

  it.each([
    ['Europe/Kyiv'],
    ['Asia/Tokyo'],
    ['Eastern Standard Time'],
    ['Mars/Olympus_Mons'],
    ['UTC'],
    [''],
  ])('falls back to Eastern with the banner for %j', (stored) => {
    expect(matchTimeZone(stored)).toEqual({ id: DEFAULT_TIME_ZONE_ID, defaulted: true });
  });

  // The server refuses this one and stores Eastern; DefaultTimeZoneNoticeService then goes by what is stored.
  it('does not take an id in another case as a listed one', () => {
    expect(matchTimeZone('america/chicago').id).not.toBe('america/chicago');
  });
});
