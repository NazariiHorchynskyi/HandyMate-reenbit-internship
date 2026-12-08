import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CurrentUserService } from '../../../auth/current-user.service';
import { JobService } from '../job.service';
import { DIALOG_SELECTOR, accessibleName } from '../jobs.testing';
import { provideVisitNow } from '../../../shared/time/visit-now';
import { VisitSheet } from './visit-sheet';
import { VisitView } from '../visit-view';

/*
 * The Visit sheet under `provideVisitNow()`: "now" in the Provider's time zone decides Edit visit or view only (Design
 * Note 3.3-T2c, decision A2; moved out of `shared/time/visit-now.spec.ts` with `VISIT_NOW`, 3.8-T2). The clock is
 * fixed at 1:30 AM on Nov 26 in New York, which is 10:30 PM on Nov 25 in Los Angeles.
 */

const INSTANT = new Date('2026-11-26T06:30:00Z');

/** Nov 25, 10:00 PM to 1:00 AM: over at 1:00 AM on Nov 26 where the Provider works. */
const OVERNIGHT: VisitView = {
  date: '2026-11-25',
  startTime: '22:00:00',
  endTime: '01:00:00',
  purpose: 'Check the boiler',
};

@Component({
  selector: 'app-visit-now-host',
  imports: [VisitSheet],
  providers: [provideVisitNow()],
  template: '<app-visit-sheet [visit]="visit" [canDelete]="true" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly visit = OVERNIGHT;
}

describe('VisitSheet with provideVisitNow', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(INSTANT);
  });

  /** The host a test put on the page; removed after each test, also when it fails. */
  let shownHost: HTMLElement | undefined;

  afterEach(() => {
    shownHost?.remove();
    shownHost = undefined;
    vi.useRealTimers();
  });

  /** The names of the dialogs the Visit sheet shows for `OVERNIGHT` to a Provider in `timeZoneId`. */
  async function sheetNamesIn(timeZoneId: string): Promise<string[]> {
    TestBed.configureTestingModule({
      providers: [
        { provide: CurrentUserService, useValue: { timeZoneId: signal(timeZoneId) } },
        // The overlap warning (3.3-T4) asks for the day's Visits: none here.
        { provide: JobService, useValue: { visitsOn: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(Host);
    shownHost = fixture.nativeElement as HTMLElement;
    document.body.appendChild(shownHost);
    fixture.detectChanges();
    await fixture.whenStable();
    return [...shownHost.querySelectorAll(DIALOG_SELECTOR)].map(accessibleName);
  }

  it('opens a Visit of Nov 25, 10 PM to 1 AM as Edit visit for a Provider in Los Angeles at 1:30 AM in New York', async () => {
    expect(await sheetNamesIn('America/Los_Angeles')).toEqual(['Edit visit']);
  });

  it('opens the same Visit view only for a Provider in New York at 1:30 AM', async () => {
    expect(await sheetNamesIn('America/New_York')).toEqual(['Visit']);
  });
});
