import { worksUntilOf } from './link-time';

describe('worksUntilOf (5.3-T2)', () => {
  it("gives the day in the Provider's time zone", () => {
    // 03:30 UTC on 12/16 is 21:30 on 12/15 in Chicago.
    expect(worksUntilOf('2026-12-16T03:30:00Z', 'America/Chicago')).toBe('12/15/2026');
    expect(worksUntilOf('2026-12-16T03:30:00Z', 'UTC')).toBe('12/16/2026');
  });

  it("falls back to the browser's zone with no zone or one the browser doesn't know", () => {
    const browser = worksUntilOf('2026-12-15T18:30:00Z', undefined);
    expect(browser).toMatch(/^\d{2}\/\d{2}\/2026$/);
    expect(worksUntilOf('2026-12-15T18:30:00Z', 'Not/AZone')).toBe(browser);
  });

  it('gives null for no moment or a bad date', () => {
    expect(worksUntilOf(undefined, 'America/Chicago')).toBeNull();
    expect(worksUntilOf('', 'America/Chicago')).toBeNull();
    expect(worksUntilOf('not a date', 'America/Chicago')).toBeNull();
  });
});
