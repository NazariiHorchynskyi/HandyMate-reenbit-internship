import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { DayVisitResponse, JobStatus } from '../../../api/generated/api-client';
import { JobService } from '../job.service';
import { DIALOG_SELECTOR, accessibleName, text, textOfIds } from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { VisitView } from '../visit-view';
import { VisitSheet } from './visit-sheet';
import { forceDate, pickDate } from '../../../shared/ui/date-field/date-field.testing';
import { forceTime, pickTime } from '../../../shared/ui/time-field/time-field.testing';

/*
 * The overlap warning of the Visit sheet (Design Note 3.3-T4; layout `add_visit_overlap`): Add visit and Edit visit load
 * the Provider's Visits around the picked Date once per Date (`JobService.visitsOn`, stubbed here), compare them and
 * `otherVisits` with the window typed, and name the earliest overlap in an amber status banner under End time. It is
 * not an error: Save still emits. "Now" is the Provider's Wed, 11/25/2026, 9:00 AM. Everything is found by role,
 * accessible name and visible text only.
 */

const TODAY = '2026-11-25';
const DAY_BEFORE = '2026-11-24';
const NEXT_DAY = '2026-11-26';
const NOW: VisitNow = { date: TODAY, time: '09:00' };

function dayVisit(
  visitId: string,
  date: string,
  startTime: string,
  endTime: string,
): DayVisitResponse {
  return { visitId, jobId: 'job-other', date, startTime, endTime };
}

const SAME_DAY = dayVisit('visit-same', TODAY, '10:00:00', '12:00:00');
const OVERNIGHT_BEFORE = dayVisit('visit-before', DAY_BEFORE, '22:00:00', '01:00:00');
const EARLY_NEXT_DAY = dayVisit('visit-next', NEXT_DAY, '00:30:00', '02:00:00');

const EDITED: VisitView = {
  date: TODAY,
  startTime: '10:00:00',
  endTime: '12:00:00',
  purpose: 'Paint the fence',
};

@Component({
  selector: 'app-visit-sheet-overlap-host',
  imports: [VisitSheet],
  template: `
    <app-visit-sheet
      [visit]="visit()"
      [jobStatus]="jobStatus()"
      [unsaved]="unsaved()"
      [otherVisits]="otherVisits()"
      [visitId]="visitId()"
      (saved)="saved.push($event)"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly visit = signal<VisitView | null>(null);
  readonly jobStatus = signal<JobStatus | null>(JobStatus.Active);
  readonly unsaved = signal(false);
  readonly otherVisits = signal<readonly VisitView[]>([]);
  readonly visitId = signal<string | null>(null);
  readonly sheet = viewChild.required(VisitSheet);
  readonly saved: VisitView[] = [];
}

describe('VisitSheet overlap warning', () => {
  let fixture: ComponentFixture<Host>;
  /** What the stubbed server answers for each Date; a Date it does not list has no Visits. */
  let serverVisits: Record<string, DayVisitResponse[]>;
  let visitsOn: ReturnType<typeof vi.fn<(date: string) => Observable<DayVisitResponse[]>>>;

  beforeEach(() => {
    waitForStable = true;
    serverVisits = {};
    visitsOn = vi.fn((date: string) => of(serverVisits[date] ?? []));
    TestBed.configureTestingModule({
      providers: [
        { provide: VISIT_NOW, useValue: () => NOW },
        { provide: JobService, useValue: { visitsOn } },
      ],
    });
  });

  afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

  async function open(
    visit: VisitView | null = null,
    {
      jobStatus = JobStatus.Active as JobStatus | null,
      unsaved = false,
      otherVisits = [] as readonly VisitView[],
      visitId = null as string | null,
    } = {},
  ): Promise<void> {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    const host = fixture.componentInstance;
    host.visit.set(visit);
    host.jobStatus.set(jobStatus);
    host.unsaved.set(unsaved);
    host.otherVisits.set(otherVisits);
    host.visitId.set(visitId);
    await settle();
  }

  /** Off while a load is held open: a pending load keeps the app from being stable. */
  let waitForStable = true;

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      if (waitForStable) {
        await fixture.whenStable();
      } else {
        await new Promise((resolve) => setTimeout(resolve));
      }
    }
  }

  function sheet(): HTMLElement {
    const found = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      DIALOG_SELECTOR,
    );
    if (!found) {
      throw new Error('No Visit sheet is shown');
    }
    return found;
  }

  function field(name: string): HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement {
    const found = [
      ...sheet().querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement>(
        'input, textarea, button[aria-haspopup="dialog"]',
      ),
    ].find(
      (candidate) => candidate.type !== 'hidden' && accessibleName(candidate).startsWith(name),
    );
    if (!found) {
      throw new Error(`No field labelled "${name}" in the Visit sheet`);
    }
    return found;
  }

  async function type(name: string, value: string): Promise<void> {
    // Date and the times are our pickers (BUG-014): picked in their dialogs; an empty one is set through the control.
    if (name === 'Date') {
      await (value === '' ? forceDate : pickDate)(sheet(), name, value, settle);
      return;
    }
    if (name === 'Start time' || name === 'End time') {
      await (value === '' ? forceTime : pickTime)(sheet(), name, value, settle);
      return;
    }
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function times(start: string, end: string): Promise<void> {
    await type('Start time', start);
    await type('End time', end);
  }

  /** The status messages of the sheet with their text: where the warning shows. */
  function statusTexts(): string[] {
    return [...sheet().querySelectorAll('[role="status"]')].map(text).filter(Boolean);
  }

  /** The warning under End time, or `null`: the status message after End time and before Purpose. */
  function warning(): string | null {
    const end = field('End time');
    const purpose = field('Purpose');
    const found = [...sheet().querySelectorAll<HTMLElement>('[role="status"]')].find(
      (candidate) =>
        text(candidate) !== '' &&
        (end.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
        (purpose.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_PRECEDING) !== 0,
    );
    return found ? text(found) : null;
  }

  function saveButton(): HTMLButtonElement {
    const found = [...sheet().querySelectorAll('button')].find(
      (candidate) => accessibleName(candidate) === 'Save',
    );
    if (!found) {
      throw new Error('No Save button');
    }
    return found;
  }

  describe('loading', () => {
    it('loads the Visits of the Date once when Add visit opens, and not again when the times or the Purpose change', async () => {
      await open();

      expect(visitsOn.mock.calls).toEqual([[TODAY]]);

      await times('11:00', '12:30');
      await type('Purpose', 'Mow the lawn');

      expect(visitsOn).toHaveBeenCalledTimes(1);
    });

    it('loads again for a new Date, and not for an empty Date', async () => {
      await open();

      await type('Date', NEXT_DAY);
      await type('Date', '');

      expect(visitsOn.mock.calls).toEqual([[TODAY], [NEXT_DAY]]);
    });

    it('loads for the Date of the Visit in Edit visit', async () => {
      await open({ ...EDITED, date: NEXT_DAY });

      expect(visitsOn.mock.calls).toEqual([[NEXT_DAY]]);
    });

    it('loads nothing and warns of nothing in view only', async () => {
      await open(EDITED, {
        jobStatus: JobStatus.Canceled,
        otherVisits: [{ ...EDITED, purpose: 'Other' }],
      });

      expect(visitsOn).not.toHaveBeenCalled();
      expect(statusTexts()).toEqual([]);
    });
  });

  describe('the warning', () => {
    it('names a Visit that overlaps the same day', async () => {
      serverVisits[TODAY] = [SAME_DAY];
      await open();

      expect(warning()).toBeNull();
      await times('11:00', '12:30');

      expect(warning()).toBe('You have another visit 10:00 AM–12:00 PM that day.');
    });

    it('shows nothing for windows that only touch', async () => {
      serverVisits[TODAY] = [SAME_DAY];
      await open();

      await times('12:00', '13:00');

      expect(warning()).toBeNull();
      expect(statusTexts()).toEqual([]);
    });

    it('names a Visit of the day before that runs past midnight', async () => {
      serverVisits[TODAY] = [OVERNIGHT_BEFORE];
      await open();

      await times('00:30', '02:00');

      expect(warning()).toBe('You have another visit 10:00 PM–1:00 AM the day before.');
    });

    it('names a Visit of the next day for a window that runs past midnight', async () => {
      serverVisits[TODAY] = [EARLY_NEXT_DAY];
      await open();

      await times('22:00', '01:00');

      expect(warning()).toBe('You have another visit 12:30 AM–2:00 AM the next day.');
    });

    it('names the overlap that starts earliest when there are several', async () => {
      serverVisits[TODAY] = [SAME_DAY, OVERNIGHT_BEFORE];
      await open();

      await times('00:00', '11:00');

      expect(warning()).toBe('You have another visit 10:00 PM–1:00 AM the day before.');
    });

    it('goes when the times no longer overlap', async () => {
      serverVisits[TODAY] = [SAME_DAY];
      await open();
      await times('11:00', '12:30');
      expect(warning()).not.toBeNull();

      await times('13:00', '14:00');

      expect(warning()).toBeNull();
    });

    it('does not compare the edited Visit with itself (visitId)', async () => {
      serverVisits[TODAY] = [SAME_DAY];
      await open(EDITED, { visitId: SAME_DAY.visitId });

      expect(warning()).toBeNull();
      await times('11:00', '12:30');

      expect(warning()).toBeNull();
    });

    it('shows as soon as Edit visit opens on a Visit that already overlaps another', async () => {
      serverVisits[TODAY] = [SAME_DAY, dayVisit('visit-edited', TODAY, '11:00:00', '12:30:00')];
      await open(
        { ...EDITED, startTime: '11:00:00', endTime: '12:30:00' },
        { visitId: 'visit-edited' },
      );

      expect(warning()).toBe('You have another visit 10:00 AM–12:00 PM that day.');
    });

    it('compares the otherVisits the parent passes in', async () => {
      await open(null, {
        unsaved: true,
        otherVisits: [
          { date: TODAY, startTime: '08:00:00', endTime: '09:30:00', purpose: 'Fix the gate' },
        ],
      });

      await times('09:00', '10:00');

      expect(warning()).toBe('You have another visit 8:00 AM–9:30 AM that day.');
    });

    it('drops a late answer for an earlier Date and uses the answer for the new Date', async () => {
      const answers: Record<string, Subject<DayVisitResponse[]>> = {};
      visitsOn.mockImplementation((date: string) => {
        answers[date] = new Subject<DayVisitResponse[]>();
        return answers[date];
      });
      waitForStable = false;
      await open();
      await times('11:00', '12:30');
      await type('Date', NEXT_DAY);

      // The answer for the first Date comes late: used, its Visit dated the new Date would overlap.
      answers[TODAY].next([dayVisit('visit-stale', NEXT_DAY, '10:00:00', '12:00:00')]);
      answers[TODAY].complete();
      await settle();
      expect(warning()).toBeNull();

      answers[NEXT_DAY].next([dayVisit('visit-new', NEXT_DAY, '11:30:00', '13:00:00')]);
      answers[NEXT_DAY].complete();
      await settle();
      expect(warning()).toBe('You have another visit 11:30 AM–1:00 PM that day.');
    });

    it('compares nothing until both times are set', async () => {
      serverVisits[TODAY] = [SAME_DAY];
      await open();

      await type('Start time', '11:00');

      expect(warning()).toBeNull();
    });
  });

  describe('not an error', () => {
    it('is a status banner, marks no field invalid, moves no focus, and Save still emits the Visit', async () => {
      serverVisits[TODAY] = [SAME_DAY];
      await open();
      await times('11:00', '12:30');
      const end = field('End time');
      end.focus();
      await type('Purpose', 'Mow the lawn');
      field('Purpose').focus();

      expect(warning()).not.toBeNull();
      // One live region holds the warning, so it is read once.
      const liveRegions = [
        ...sheet().querySelectorAll('[role="status"], [role="alert"], [aria-live]'),
      ].filter((region) => text(region) !== '');
      expect(liveRegions).toHaveLength(1);
      expect(end.getAttribute('aria-invalid')).toBeNull();
      expect(textOfIds(end.getAttribute('aria-describedby'))).toBe('');
      expect(sheet().querySelector('[role="alert"]')).toBeNull();
      expect(document.activeElement).toBe(field('Purpose'));

      saveButton().click();
      await settle();

      expect(fixture.componentInstance.saved).toEqual([
        { date: TODAY, startTime: '11:00:00', endTime: '12:30:00', purpose: 'Mow the lawn' },
      ]);
    });

    it('shows no warning from the server when the load fails, still compares otherVisits, and Save works', async () => {
      visitsOn.mockImplementation(() => throwError(() => ({ status: 0 })));
      await open(null, {
        unsaved: true,
        otherVisits: [
          { date: TODAY, startTime: '13:00:00', endTime: '14:00:00', purpose: 'Fix the gate' },
        ],
      });

      await times('11:00', '12:30');
      expect(warning()).toBeNull();

      await times('13:30', '15:00');
      expect(warning()).toBe('You have another visit 1:00 PM–2:00 PM that day.');

      await type('Purpose', 'Mow the lawn');
      saveButton().click();
      await settle();

      expect(fixture.componentInstance.saved).toHaveLength(1);
    });
  });
});
