import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CurrentUserService } from '../../auth/current-user.service';
import { VISIT_NOW, VisitNow, nowIn, provideVisitNow } from './visit-now';

/*
 * "Now" in the Provider's time zone (Design Note 3.3-T2c, decision A2). The clock is fixed at 1:30 AM on Nov 26 in New
 * York, which is 10:30 PM on Nov 25 in Los Angeles.
 */

const INSTANT = new Date('2026-11-26T06:30:00Z');

describe('VISIT_NOW', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(INSTANT);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('nowIn', () => {
    it('gives the date and time in the zone', () => {
      expect(nowIn('America/New_York')).toEqual({ date: '2026-11-26', time: '01:30' });
      expect(nowIn('America/Los_Angeles')).toEqual({ date: '2026-11-25', time: '22:30' });
    });

    it("uses the browser's zone without a zone or for one it does not know", () => {
      const browser = nowIn();
      expect(browser.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(browser.time).toMatch(/^\d{2}:\d{2}$/);
      expect(nowIn('Not/A_zone')).toEqual(browser);
    });
  });

  describe('provideVisitNow', () => {
    function nowWith(timeZoneId: string | null): () => VisitNow {
      TestBed.configureTestingModule({
        providers: [{ provide: CurrentUserService, useValue: { timeZoneId: signal(timeZoneId) } }],
      });
      const injector = Injector.create({
        providers: [provideVisitNow()],
        parent: TestBed.inject(Injector),
      });
      return injector.get(VISIT_NOW);
    }

    it("reads now in the Provider's zone at each call, so a zone loaded later takes over", () => {
      const timeZoneId = signal<string | null>(null);
      TestBed.configureTestingModule({
        providers: [{ provide: CurrentUserService, useValue: { timeZoneId } }],
      });
      const now = Injector.create({
        providers: [provideVisitNow()],
        parent: TestBed.inject(Injector),
      }).get(VISIT_NOW);

      expect(now()).toEqual(nowIn());

      timeZoneId.set('America/Los_Angeles');
      expect(now()).toEqual({ date: '2026-11-25', time: '22:30' });
    });

    it("uses the browser's zone while the Provider's is not known", () => {
      expect(nowWith(null)()).toEqual(nowIn());
    });

    it('is the parent one without CurrentUserService, so a fixed now still wins', () => {
      const fixed: VisitNow = { date: '2030-01-01', time: '08:00' };
      TestBed.configureTestingModule({
        providers: [{ provide: VISIT_NOW, useValue: () => fixed }],
      });
      const now = Injector.create({
        providers: [provideVisitNow()],
        parent: TestBed.inject(Injector),
      }).get(VISIT_NOW);

      expect(now()).toBe(fixed);
    });
  });
});
