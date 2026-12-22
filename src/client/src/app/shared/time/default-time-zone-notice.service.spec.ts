import { TestBed } from '@angular/core/testing';
import { DefaultTimeZoneNoticeService } from './default-time-zone-notice.service';

describe('DefaultTimeZoneNoticeService', () => {
  let notice: DefaultTimeZoneNoticeService;

  beforeEach(() => {
    notice = TestBed.inject(DefaultTimeZoneNoticeService);
  });

  it('says nothing without a sign-up in this page load', () => {
    expect(notice.isDefault('America/New_York')).toBe(false);
  });

  it.each([
    ['Europe/Kyiv', true],
    [undefined, true],
    ['America/New_York', false],
    ['America/Detroit', false],
    // Zones only the client could match: Eastern is stored, so it was a default.
    ['america/chicago', true],
    ['America/Boise', true],
  ])('a stored Eastern after a sign-up in %j is a default: %s', (browser, expected) => {
    notice.signedUp(browser);

    expect(notice.isDefault('America/New_York')).toBe(expected);
  });

  it('ends when another zone is stored, or when it is cleared', () => {
    notice.signedUp('Europe/Kyiv');
    expect(notice.isDefault('America/Denver')).toBe(false);
    expect(notice.isDefault(null)).toBe(false);

    notice.clear();
    expect(notice.isDefault('America/New_York')).toBe(false);
  });
});
