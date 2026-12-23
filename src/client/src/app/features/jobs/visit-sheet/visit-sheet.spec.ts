import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ERROR_MESSAGES } from '../../../api/error-messages';
import { ApiProblemDetailsCode, JobStatus } from '../../../api/generated/api-client';
import { forceDate, pickDate } from '../../../shared/ui/date-field/date-field.testing';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import {
  fieldValue,
  pickerButton,
  pickerField,
} from '../../../shared/ui/picker-dialog/picker-dialog.testing';
import { forceTime, pickTime } from '../../../shared/ui/time-field/time-field.testing';
import { JobService } from '../job.service';
import { DIALOG_SELECTOR, accessibleName, findDialogIn, text, textOfIds } from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { VisitView } from '../visit-view';
import { VisitSheet, VisitSheetError } from './visit-sheet';

/*
 * The Visit sheet (Design Note 3.3-T2b, sections 1 and 2): Add visit, Edit visit and view only in one sheet. A host
 * binds `visit`, `canDelete` and `jobStatus` and records `saved`, `deleted` and `closed`. "Now" is the Provider's
 * Wed, 11/25/2026, 9:00 AM unless a test sets another. The Date and time fields are ours (BUG-014): the tests pick a
 * day in the calendar dialog and the hour, minute and AM or PM on the wheels, and set a value no picker gives (empty,
 * or a day before the earliest one) through the control. Everything is found by role, accessible name and visible
 * text only; an error is "under" a field when the field's `aria-describedby` names it.
 *
 * The failures of a request the page sent (Design Note 3.3-T3): `saving`, `error`, `retried`, `reloaded`.
 *
 * No "(next day)" shows anywhere (developer decision of 27 Nov). Not pinned (no BA decision yet): the line of the
 * view-only sheet, the sentence in "Delete this visit?".
 */

const TODAY = '2026-11-25';
const NINE_AM: VisitNow = { date: TODAY, time: '09:00' };

const DATE_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_required];
const START_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_start_time_required];
const END_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_end_time_required];
const END_NOT_AFTER_START = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_end_not_after_start];
const PURPOSE_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_purpose_required];
const TOO_LONG = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_purpose_too_long];
const DATE_IN_PAST = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_in_past];
const PAST_LOCKED = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_past_locked];

const LATER_VISIT: VisitView = {
  date: '2026-11-27',
  startTime: '10:00:00',
  endTime: '12:00:00',
  purpose: 'Paint the fence',
};

/** Yesterday, 10:00 PM to 1:00 AM today: over at 1:00 AM. */
const OVERNIGHT_VISIT: VisitView = {
  date: '2026-11-24',
  startTime: '22:00:00',
  endTime: '01:00:00',
  purpose: 'Check the boiler',
};

/** Nov 30, 10:00 PM to 1:00 AM on Dec 1: over at 1:00 AM on Dec 1. */
const MONTH_END_OVERNIGHT_VISIT: VisitView = {
  date: '2026-11-30',
  startTime: '22:00:00',
  endTime: '01:00:00',
  purpose: 'Check the heat pump',
};

let now: VisitNow = NINE_AM;

/** The Visit sheet's fields: Purpose, and the Date and time fields, which are buttons that open a dialog. */
const FIELD_SELECTOR = 'input, textarea, button[aria-haspopup="dialog"]';

@Component({
  selector: 'app-visit-sheet-host',
  imports: [VisitSheet],
  template: `
    <app-visit-sheet
      [visit]="visit()"
      [canDelete]="canDelete()"
      [jobStatus]="jobStatus()"
      [unsaved]="unsaved()"
      [saving]="saving()"
      [error]="error()"
      (saved)="saved.push($event)"
      (deleted)="deleted = deleted + 1"
      (closed)="closed = closed + 1"
      (retried)="retried = retried + 1"
      (reloaded)="reloaded = reloaded + 1"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly visit = signal<VisitView | null>(null);
  readonly canDelete = signal(false);
  readonly jobStatus = signal<JobStatus | null>(JobStatus.Active);
  readonly unsaved = signal(false);
  readonly saving = signal(false);
  readonly error = signal<VisitSheetError | null>(null);
  readonly sheet = viewChild.required(VisitSheet);
  readonly saved: VisitView[] = [];
  deleted = 0;
  closed = 0;
  retried = 0;
  reloaded = 0;
}

describe('VisitSheet', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    now = NINE_AM;
    TestBed.configureTestingModule({
      providers: [
        { provide: VISIT_NOW, useValue: () => now },
        { provide: JobService, useValue: { visitsOn: () => of([]) } },
      ],
    });
  });

  afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

  /** Opens the sheet for `visit` (`null`: New visit). */
  async function open(
    visit: VisitView | null = null,
    { canDelete = false, jobStatus = JobStatus.Active as JobStatus | null, unsaved = false } = {},
  ): Promise<void> {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    host().visit.set(visit);
    host().canDelete.set(canDelete);
    host().jobStatus.set(jobStatus);
    host().unsaved.set(unsaved);
    await settle();
  }

  function host(): Host {
    return fixture.componentInstance;
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  /** What `aria-describedby` of the element says: the errors under a field. */
  function description(element: Element): string {
    return textOfIds(element.getAttribute('aria-describedby'));
  }

  /** The dialog named `name` (`role="dialog"` or a native `<dialog>`), or `null`. */
  function findDialog(name: string): HTMLElement | null {
    return findDialogIn(root(), name);
  }

  /** The Visit sheet, whatever its title (`role="dialog"` or a native `<dialog>`). */
  function sheet(): HTMLElement {
    const found = root().querySelector<HTMLElement>(DIALOG_SELECTOR);
    if (!found) {
      throw new Error('No Visit sheet is shown');
    }
    return found;
  }

  function findButton(container: ParentNode, name: string): HTMLButtonElement | null {
    return (
      [...container.querySelectorAll('button')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  function button(container: ParentNode, name: string): HTMLButtonElement {
    const found = findButton(container, name);
    if (!found) {
      throw new Error(`No button "${name}" in ${text(container as Element).slice(0, 80)}`);
    }
    return found;
  }

  async function tap(container: ParentNode, name: string): Promise<void> {
    button(container, name).click();
    await settle();
  }

  /** The confirm dialog named `name` (such as "Delete this visit?"), or `null`. */
  function findAlertDialog(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  /** The field of the sheet whose label starts with `name`: Date, Start time, End time or Purpose. */
  function field(name: string): HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement {
    const found = [
      ...sheet().querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement>(
        FIELD_SELECTOR,
      ),
    ].find(
      (candidate) => candidate.type !== 'hidden' && accessibleName(candidate).startsWith(name),
    );
    if (!found) {
      throw new Error(`No field labelled "${name}" in the Visit sheet`);
    }
    return found;
  }

  /** The fields a person can type in or pick a value in. */
  function editableFields(): Element[] {
    return [...sheet().querySelectorAll<HTMLInputElement>(`${FIELD_SELECTOR}, select`)].filter(
      (candidate) => candidate.type !== 'hidden' && !candidate.disabled && !isReadOnly(candidate),
    );
  }

  /** A text field takes no typing, or a Date or time field opens nothing (`aria-disabled`). */
  function isReadOnly(element: Element): boolean {
    return element instanceof HTMLButtonElement
      ? element.getAttribute('aria-disabled') === 'true'
      : (element as HTMLInputElement).readOnly;
  }

  /** The earliest day the Date field's calendar offers: opens it, reads it and closes it with Cancel. */
  async function earliestDay(): Promise<string> {
    const date = pickerField(sheet(), 'Date');
    date.click();
    await settle();
    const dialog = findDialog('Select date')!;
    const min = (dialog.querySelector('calendar-date') as HTMLElement & { min: string }).min;
    pickerButton(dialog, 'Cancel').click();
    await settle();
    return min;
  }

  /** The day the Date field's calendar rings as today: opens it, reads it and closes it with Cancel. */
  async function calendarToday(): Promise<string> {
    pickerField(sheet(), 'Date').click();
    await settle();
    const dialog = findDialog('Select date')!;
    const today = (dialog.querySelector('calendar-date') as HTMLElement & { today: string }).today;
    pickerButton(dialog, 'Cancel').click();
    await settle();
    return today;
  }

  /**
   * Types in Purpose, picks Date and the times in their dialogs; an empty Date or time, or a day before today (a sheet
   * left open past midnight), is set through the control, as no picker gives it.
   */
  async function type(name: string, value: string): Promise<void> {
    if (name === 'Date') {
      await (value === '' || value < now.date ? forceDate : pickDate)(sheet(), name, value, settle);
      return;
    }
    if (name === 'Start time' || name === 'End time') {
      await (value === '' ? forceTime : pickTime)(sheet(), name, value, settle);
      return;
    }
    const input = field(name) as HTMLInputElement | HTMLTextAreaElement;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function fill(values: { date?: string; start: string; end: string; purpose: string }) {
    if (values.date !== undefined) {
      await type('Date', values.date);
    }
    await type('Start time', values.start);
    await type('End time', values.end);
    await type('Purpose', values.purpose);
  }

  async function save(): Promise<void> {
    await tap(sheet(), 'Save');
  }

  /** The text of the sheet and the values of its fields: what a view-only sheet shows, in whichever form. */
  function shown(): string {
    const values = [...sheet().querySelectorAll<HTMLInputElement>('input, textarea')].map(
      (input) => input.value,
    );
    return [text(sheet()), ...values].join(' ');
  }

  /** The sheet is view only: no Save, no Delete visit and no field to type in. */
  function expectViewOnly(): void {
    expect(findButton(sheet(), 'Save')).toBeNull();
    expect(findButton(sheet(), 'Delete visit')).toBeNull();
    expect(editableFields()).toEqual([]);
  }

  describe('New visit', () => {
    it('is titled "New visit", with ✕ named "Close", Cancel and Save, and no Delete visit', async () => {
      await open(null, { canDelete: true });

      const dialog = findDialog('New visit');
      expect(dialog).not.toBeNull();
      expect(findButton(dialog!, 'Close')).not.toBeNull();
      expect(findButton(dialog!, 'Cancel')).not.toBeNull();
      expect(findButton(dialog!, 'Save')).not.toBeNull();
      expect(findButton(dialog!, 'Delete visit')).toBeNull();
    });

    it("opens on today's date, no earlier day can be picked, and the other fields are empty", async () => {
      await open();

      expect(field('Date').getAttribute('aria-haspopup')).toBe('dialog');
      expect(fieldValue(field('Date'))).toBe(TODAY);
      expect(await earliestDay()).toBe(TODAY);
      expect(field('Start time').getAttribute('aria-haspopup')).toBe('dialog');
      expect(fieldValue(field('Start time'))).toBe('');
      expect(field('End time').getAttribute('aria-haspopup')).toBe('dialog');
      expect(fieldValue(field('End time'))).toBe('');
      expect(field('Purpose').value).toBe('');
    });

    it('shows each required message under its field on an empty Save, focuses Start time and emits nothing', async () => {
      await open();

      await save();

      expect(description(field('Start time'))).toContain(START_REQUIRED);
      expect(description(field('End time'))).toContain(END_REQUIRED);
      expect(description(field('Purpose'))).toContain(PURPOSE_REQUIRED);
      expect(description(field('Date'))).not.toContain(DATE_REQUIRED);
      expect(document.activeElement).toBe(field('Start time'));
      expect(findDialog('New visit')).not.toBeNull();
      expect(host().saved).toEqual([]);
      expect(host().closed).toBe(0);
    });

    it('shows "Choose a date." under a cleared Date and focuses it', async () => {
      await open();
      await fill({ date: '', start: '08:00', end: '10:00', purpose: 'Mow the lawn' });

      await save();

      expect(description(field('Date'))).toContain(DATE_REQUIRED);
      expect(document.activeElement).toBe(field('Date'));
      expect(host().saved).toEqual([]);
    });

    it('refuses an end equal to the start, under End time', async () => {
      await open();
      await fill({ start: '08:00', end: '08:00', purpose: 'Mow the lawn' });

      await save();

      expect(description(field('End time'))).toContain(END_NOT_AFTER_START);
      expect(description(field('Start time'))).not.toContain(END_NOT_AFTER_START);
      expect(document.activeElement).toBe(field('End time'));
      expect(host().saved).toEqual([]);
    });

    // Developer decision of 27 Nov: no "(next day)" anywhere.
    it('takes an end earlier than the start as the next day: no error, no "(next day)", and it saves', async () => {
      await open();
      await fill({ start: '08:00', end: '10:00', purpose: 'Night check' });

      await type('Start time', '22:00');
      await type('End time', '01:00');
      expect(text(sheet())).not.toContain('(next day)');
      expect(description(field('End time'))).not.toContain('(next day)');

      await save();

      expect(description(field('End time'))).not.toContain(END_NOT_AFTER_START);
      expect(host().saved).toEqual([
        { date: TODAY, startTime: '22:00:00', endTime: '01:00:00', purpose: 'Night check' },
      ]);
    });

    it('shows "Add a purpose." for a Purpose of spaces only', async () => {
      await open();
      await fill({ start: '08:00', end: '10:00', purpose: '    ' });

      await save();

      expect(description(field('Purpose'))).toContain(PURPOSE_REQUIRED);
      expect(host().saved).toEqual([]);
    });

    it('keeps all 101 characters of a long Purpose and says it is too long on Save', async () => {
      const long = 'a'.repeat(101);
      await open();
      await fill({ start: '08:00', end: '10:00', purpose: long });

      const maxLength = field('Purpose').getAttribute('maxlength');
      expect(maxLength === null || Number(maxLength) > 100).toBe(true);
      expect(field('Purpose').value).toBe(long);
      expect(description(field('Purpose'))).not.toContain(TOO_LONG);

      await save();

      expect(description(field('Purpose'))).toContain(TOO_LONG);
      expect(field('Purpose').value).toBe(long);
      expect(host().saved).toEqual([]);
    });

    it('takes no line break and does not save on Enter in Purpose', async () => {
      await open();
      await fill({ start: '08:00', end: '10:00', purpose: 'Mow the lawn' });

      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      const notPrevented = field('Purpose').dispatchEvent(enter);
      await settle();

      expect(notPrevented).toBe(false);
      expect(field('Purpose').value).toBe('Mow the lawn');

      // A pasted line break is removed too: the value becomes one line.
      await type('Purpose', 'Mow\nthe lawn');

      expect(field('Purpose').value).not.toMatch(/[\n\r]/);
      expect(field('Purpose').value).toBe('Mow the lawn');
      expect(host().saved).toEqual([]);
    });

    it('refuses a date before today for a Visit that is over, under Date', async () => {
      await open();
      await fill({ date: '2026-11-23', start: '10:00', end: '12:00', purpose: 'Mow the lawn' });

      await save();

      expect(description(field('Date'))).toContain(DATE_IN_PAST);
      expect(host().saved).toEqual([]);
    });

    it('saves once the errors of an empty Save are fixed', async () => {
      await open();
      await save();
      expect(host().saved).toEqual([]);

      await fill({ start: '08:00', end: '10:00', purpose: 'Mow the lawn' });
      await save();

      expect(host().saved).toEqual([
        { date: TODAY, startTime: '08:00:00', endTime: '10:00:00', purpose: 'Mow the lawn' },
      ]);
    });

    it('saves a Purpose of exactly 100 characters whole', async () => {
      const purpose = 'b'.repeat(100);
      await open();
      await fill({ start: '08:00', end: '10:00', purpose });

      await save();

      expect(description(field('Purpose'))).not.toContain(TOO_LONG);
      expect(host().saved).toEqual([
        { date: TODAY, startTime: '08:00:00', endTime: '10:00:00', purpose },
      ]);
    });

    it('counts a Purpose in Unicode form C, as the server does, and emits it so', async () => {
      // 100 letters "é", each written as "e" and a combining acute accent: 200 code units, 100 letters.
      const decomposed = 'e\u0301'.repeat(100);
      await open();
      await fill({ start: '08:00', end: '10:00', purpose: decomposed });

      await save();

      expect(description(field('Purpose'))).not.toContain(TOO_LONG);
      expect(host().saved).toEqual([
        { date: TODAY, startTime: '08:00:00', endTime: '10:00:00', purpose: '\u00e9'.repeat(100) },
      ]);
    });

    it('emits the Visit as the request takes it: yyyy-MM-dd, HH:mm:ss and the trimmed Purpose', async () => {
      await open();
      await fill({ date: '2026-11-27', start: '14:30', end: '16:00', purpose: '  Fix the gate  ' });

      await save();

      expect(host().saved).toEqual([
        { date: '2026-11-27', startTime: '14:30:00', endTime: '16:00:00', purpose: 'Fix the gate' },
      ]);
      expect(host().closed).toBe(0);
      expect(host().deleted).toBe(0);
    });
  });

  describe('Edit visit', () => {
    it('is titled "Edit visit" and filled with the Visit\'s date, times and Purpose', async () => {
      await open(LATER_VISIT, { canDelete: true });

      expect(findDialog('Edit visit')).not.toBeNull();
      expect(fieldValue(field('Date'))).toBe(LATER_VISIT.date);
      expect(fieldValue(field('Start time')).slice(0, 5)).toBe('10:00');
      expect(fieldValue(field('End time')).slice(0, 5)).toBe('12:00');
      expect(field('Purpose').value).toBe(LATER_VISIT.purpose);
    });

    it('emits the changed Visit as the request takes it on Save', async () => {
      await open(LATER_VISIT, { canDelete: true });
      await type('End time', '13:30');
      await type('Purpose', '  Paint the gate  ');

      await save();

      expect(host().saved).toEqual([
        {
          date: LATER_VISIT.date,
          startTime: '10:00:00',
          endTime: '13:30:00',
          purpose: 'Paint the gate',
        },
      ]);
      expect(host().closed).toBe(0);
    });

    it('shows "Choose a start time." under a cleared Start time and emits nothing', async () => {
      await open(LATER_VISIT, { canDelete: true });
      await type('Start time', '');

      await save();

      expect(description(field('Start time'))).toContain(START_REQUIRED);
      expect(findDialog('Edit visit')).not.toBeNull();
      expect(host().saved).toEqual([]);
    });

    it('lets a Visit from yesterday that is not over yet keep its own Date', async () => {
      now = { date: TODAY, time: '00:59' };
      await open(OVERNIGHT_VISIT, { canDelete: true });

      expect(findDialog('Edit visit')).not.toBeNull();
      expect(await earliestDay()).toBe(OVERNIGHT_VISIT.date);
      expect(await calendarToday()).toBe(now.date);
    });

    it('offers no day before today for a later Visit', async () => {
      await open(LATER_VISIT, { canDelete: true });

      expect(await earliestDay()).toBe(TODAY);
    });

    it('has Delete visit above Save with canDelete, and none without it', async () => {
      await open(LATER_VISIT, { canDelete: true });

      const remove = button(sheet(), 'Delete visit');
      const save = button(sheet(), 'Save');
      expect(remove.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

      host().canDelete.set(false);
      await settle();

      expect(findButton(sheet(), 'Delete visit')).toBeNull();
      expect(findButton(sheet(), 'Save')).not.toBeNull();
    });

    it('asks "Delete this visit?": Keep keeps the sheet and emits nothing, Delete emits deleted', async () => {
      await open(LATER_VISIT, { canDelete: true });

      await tap(sheet(), 'Delete visit');
      const confirm = findAlertDialog('Delete this visit?');
      expect(confirm).not.toBeNull();

      await tap(confirm!, 'Keep');

      expect(root().querySelector('[role="alertdialog"]')).toBeNull();
      expect(findDialog('Edit visit')).not.toBeNull();
      expect(field('Purpose').value).toBe(LATER_VISIT.purpose);
      expect(host().deleted).toBe(0);
      expect(host().saved).toEqual([]);
      expect(host().closed).toBe(0);

      await tap(sheet(), 'Delete visit');
      const again = findAlertDialog('Delete this visit?');
      expect(again).not.toBeNull();
      await tap(again!, 'Delete');

      expect(root().querySelector('[role="alertdialog"]')).toBeNull();
      expect(host().deleted).toBe(1);
      expect(host().saved).toEqual([]);
      expect(host().closed).toBe(0);
    });
  });

  describe('View only', () => {
    it('shows a Visit dated two days ago with its values, no Save, no Delete visit and no field to type in', async () => {
      const old: VisitView = {
        date: '2026-11-23',
        startTime: '10:00:00',
        endTime: '12:00:00',
        purpose: 'Trim the hedge',
      };
      await open(old, { canDelete: true });

      expectViewOnly();
      expect(shown()).toContain(old.purpose);
      expect(shown()).toMatch(/11\/23\/2026|Nov 23|2026-11-23/);
      expect(shown()).toContain('10:00');
      expect(shown()).toContain('12:00');

      await tap(sheet(), 'Close');

      expect(discardDialog(root())).toBeNull();
      expect(host().closed).toBe(1);
    });

    it('opens a Visit dated today whose end has passed as Edit visit, with fields to type in', async () => {
      await open(
        { date: TODAY, startTime: '07:00:00', endTime: '08:00:00', purpose: 'Water the plants' },
        { canDelete: true },
      );

      expect(findDialog('Edit visit')).not.toBeNull();
      expect(editableFields().length).toBeGreaterThan(0);
      expect(findButton(sheet(), 'Save')).not.toBeNull();
    });

    it('opens a Visit from yesterday that ends at 1:00 AM as Edit visit at 12:59 AM, and saves it with its own date', async () => {
      now = { date: TODAY, time: '00:59' };
      await open(OVERNIGHT_VISIT, { canDelete: true });

      expect(findDialog('Edit visit')).not.toBeNull();
      expect(editableFields().length).toBeGreaterThan(0);

      await save();

      expect(host().saved).toEqual([OVERNIGHT_VISIT]);
    });

    it('opens the same Visit view only at 1:00 AM', async () => {
      now = { date: TODAY, time: '01:00' };
      await open(OVERNIGHT_VISIT, { canDelete: true });

      expectViewOnly();
      expect(shown()).toContain(OVERNIGHT_VISIT.purpose);
    });

    it('opens a Visit from yesterday that ended at noon view only at 12:30 AM', async () => {
      now = { date: TODAY, time: '00:30' };
      const yesterday: VisitView = {
        date: '2026-11-24',
        startTime: '10:00:00',
        endTime: '12:00:00',
        purpose: 'Rake the leaves',
      };
      await open(yesterday, { canDelete: true });

      expectViewOnly();
      expect(shown()).toContain(yesterday.purpose);
    });

    it('opens a Visit of Nov 30 that ends at 1:00 AM as Edit visit on Dec 1 at 12:59 AM', async () => {
      now = { date: '2026-12-01', time: '00:59' };
      await open(MONTH_END_OVERNIGHT_VISIT, { canDelete: true });

      expect(findDialog('Edit visit')).not.toBeNull();
      expect(editableFields().length).toBeGreaterThan(0);
      expect(findButton(sheet(), 'Save')).not.toBeNull();
    });

    it('opens the same Visit of Nov 30 view only on Dec 1 at 1:00 AM', async () => {
      now = { date: '2026-12-01', time: '01:00' };
      await open(MONTH_END_OVERNIGHT_VISIT, { canDelete: true });

      expectViewOnly();
      expect(shown()).toContain(MONTH_END_OVERNIGHT_VISIT.purpose);
    });

    it('opens a Visit dated today or later view only for a Job that is not Active', async () => {
      await open(
        { ...LATER_VISIT, date: TODAY },
        { canDelete: true, jobStatus: JobStatus.Canceled },
      );

      expectViewOnly();
      expect(shown()).toContain(LATER_VISIT.purpose);

      host().visit.set(LATER_VISIT);
      await settle();

      expectViewOnly();
    });
  });

  describe('View only, what it shows', () => {
    const OVER_LINE = "This visit is over. It can't be changed.";
    const OLD: VisitView = {
      date: '2026-11-23',
      startTime: '10:00:00',
      endTime: '12:00:00',
      purpose: 'Trim the hedge',
    };

    it('shows the line "This visit is over" for a Visit that is over', async () => {
      await open(OLD, { canDelete: true });

      const line = sheet().querySelector('app-lock-line')!;
      expect(text(line)).toBe(OVER_LINE);
      expect(
        getComputedStyle(line).getPropertyValue('margin-block-start'),
        'the gap under the values',
      ).toBe('var(--spacing-5)');
    });

    // BUG-051: the line names the Job's status when the Visit itself is not over.
    it.each([
      [JobStatus.Completed, "This job is completed. Its visits can't be changed."],
      [JobStatus.Canceled, "This job is canceled. Its visits can't be changed."],
    ])('says why a Visit of a %s Job that is not over is locked', async (jobStatus, line) => {
      await open(LATER_VISIT, { canDelete: true, jobStatus });

      expectViewOnly();
      expect(text(sheet().querySelector('app-lock-line')!)).toBe(line);
      expect(text(sheet())).not.toContain(OVER_LINE);
    });

    it.each([JobStatus.Completed, JobStatus.Canceled])(
      'keeps the "over" line, and only it, for a Visit that is over on a %s Job',
      async (jobStatus) => {
        await open(OLD, { canDelete: true, jobStatus });

        expectViewOnly();
        expect(text(sheet())).toContain(OVER_LINE);
        expect(text(sheet())).not.toContain('This job is');
      },
    );

    it('is view only with no line for a status it does not know', async () => {
      await open(LATER_VISIT, { jobStatus: 'Paused' as JobStatus });

      expectViewOnly();
      expect(text(sheet())).not.toContain("can't be changed");
    });

    it('shows the date as MM/DD/YYYY and the times as 12-hour times', async () => {
      await open(OLD, { canDelete: true });

      const shownText = text(sheet());
      expect(shownText).toContain('11/23/2026');
      expect(shownText).toContain('10:00 AM');
      expect(shownText).toContain('12:00 PM');
    });

    it('shows the end of an overnight Visit that is over as its time"', async () => {
      now = { date: TODAY, time: '01:00' };
      await open(OVERNIGHT_VISIT, { canDelete: true });

      expectViewOnly();
      expect(text(sheet())).toContain('10:00 PM');
      expect(text(sheet())).toContain('1:00 AM');
    });

    it('closes at once on Back (requestClose)', async () => {
      await open(OLD, { canDelete: true });

      host().sheet().requestClose();
      await settle();

      expect(discardDialog(root())).toBeNull();
      expect(host().closed).toBe(1);
    });
  });

  describe('Unsaved (the New job form, developer decision of 27 Nov)', () => {
    const OLD: VisitView = {
      date: '2026-11-23',
      startTime: '10:00:00',
      endTime: '12:00:00',
      purpose: 'Trim the hedge',
    };

    it('opens a Visit that is over as Edit visit, with Delete visit with canDelete', async () => {
      await open(OLD, { canDelete: true, unsaved: true });

      expect(findDialog('Edit visit')).not.toBeNull();
      expect(editableFields().length).toBeGreaterThan(0);
      expect(findButton(sheet(), 'Delete visit')).not.toBeNull();
    });

    it('refuses its Save under Date with "Choose today or a later date." and emits nothing', async () => {
      await open(OLD, { canDelete: true, unsaved: true });

      await save();

      expect(description(field('Date'))).toContain(DATE_IN_PAST);
      expect(text(sheet())).not.toContain(PAST_LOCKED);
      expect(document.activeElement).toBe(field('Date'));
      expect(host().saved).toEqual([]);
    });

    it('saves it once the date is today', async () => {
      await open(OLD, { canDelete: true, unsaved: true });
      await save();

      await type('Date', TODAY);
      await save();

      expect(host().saved).toEqual([{ ...OLD, date: TODAY }]);
    });

    it('is still view only for a Job that is not Active', async () => {
      await open(OLD, { canDelete: true, unsaved: true, jobStatus: JobStatus.Canceled });

      expectViewOnly();
    });

    it('offers today as the earliest day, not the past date of the Visit', async () => {
      await open(OLD, { canDelete: true, unsaved: true });

      expect(await earliestDay()).toBe(TODAY);
    });

    it('deletes it on Delete in "Delete this visit?"', async () => {
      await open(OLD, { canDelete: true, unsaved: true });

      await tap(sheet(), 'Delete visit');
      await tap(findAlertDialog('Delete this visit?')!, 'Delete');

      expect(host().deleted).toBe(1);
      expect(text(sheet())).not.toContain(PAST_LOCKED);
    });
  });

  describe('Delete of a Visit that became over', () => {
    it('removes nothing and says the Visit is over when it ends between opening the sheet and Delete', async () => {
      now = { date: TODAY, time: '00:59' };
      await open(OVERNIGHT_VISIT, { canDelete: true });
      await tap(sheet(), 'Delete visit');

      now = { date: TODAY, time: '01:00' };
      await tap(findAlertDialog('Delete this visit?')!, 'Delete');

      expect(root().querySelector('[role="alertdialog"]')).toBeNull();
      expect(host().deleted).toBe(0);
      expect(text(sheet())).toContain(PAST_LOCKED);
      expect(document.activeElement?.textContent).toContain(PAST_LOCKED);
    });
  });

  describe('"Now" read when the sheet opens', () => {
    it('keeps Edit visit, what was typed and the earliest day when "now" changes while it is open', async () => {
      const nowSignal = signal<VisitNow>({ date: TODAY, time: '00:59' });
      TestBed.configureTestingModule({
        providers: [{ provide: VISIT_NOW, useValue: () => nowSignal() }],
      });
      await open(OVERNIGHT_VISIT, { canDelete: true });
      await type('Purpose', 'Check the heater');
      const min = await earliestDay();

      nowSignal.set({ date: TODAY, time: '01:00' });
      await settle();

      expect(findDialog('Edit visit')).not.toBeNull();
      expect(field('Purpose').value).toBe('Check the heater');
      expect(await earliestDay()).toBe(min);
    });
  });

  describe('"Choose today or a later date." after Save', () => {
    it('stays while the Purpose is typed in, and goes when the Date is today', async () => {
      await open();
      await fill({ date: '2026-11-23', start: '10:00', end: '12:00', purpose: 'Mow the lawn' });
      await save();
      expect(description(field('Date'))).toContain(DATE_IN_PAST);

      await type('Purpose', 'Mow the yard');
      expect(description(field('Date'))).toContain(DATE_IN_PAST);

      await type('Date', TODAY);
      expect(description(field('Date'))).not.toContain(DATE_IN_PAST);
    });
  });

  describe('"Now" read again on Save', () => {
    it('saves nothing and says the Visit is over when it ends between opening the sheet and Save', async () => {
      now = { date: TODAY, time: '00:59' };
      await open(OVERNIGHT_VISIT, { canDelete: true });
      expect(findDialog('Edit visit')).not.toBeNull();

      now = { date: TODAY, time: '01:00' };
      await save();

      expect(host().saved).toEqual([]);
      expect(text(sheet())).toContain(PAST_LOCKED);
    });

    it('refuses the date it opened on in New visit once midnight has passed, under Date', async () => {
      now = { date: TODAY, time: '23:59' };
      await open();
      expect(fieldValue(field('Date'))).toBe(TODAY);

      now = { date: '2026-11-26', time: '00:01' };
      await fill({ start: '08:00', end: '09:00', purpose: 'Mow the lawn' });
      await save();

      expect(description(field('Date'))).toContain(DATE_IN_PAST);
      expect(host().saved).toEqual([]);
    });
  });

  describe('Discard', () => {
    it('asks "Discard changes?" on ✕ with changes, and Keep editing keeps the values', async () => {
      await open();
      await type('Purpose', 'Mow the lawn');

      await tap(sheet(), 'Close');

      const dialog = discardDialog(root());
      expect(dialog).not.toBeNull();
      expect(accessibleName(dialog!)).toBe('Discard changes?');

      await tap(dialog!, 'Keep editing');

      expect(discardDialog(root())).toBeNull();
      expect(findDialog('New visit')).not.toBeNull();
      expect(field('Purpose').value).toBe('Mow the lawn');
      expect(host().closed).toBe(0);
    });

    // Decision D2 of 3.3-T2c: a value typed back to the one the sheet opened with is no change.
    it('closes at once, with no "Discard changes?", for an edit typed back to its original value', async () => {
      await open(LATER_VISIT, { canDelete: true });
      await type('Purpose', 'Paint the gate');
      await type('Purpose', LATER_VISIT.purpose);

      await tap(sheet(), 'Close');

      expect(discardDialog(root())).toBeNull();
      expect(host().closed).toBe(1);
    });

    it('emits closed and nothing else on Discard', async () => {
      await open(LATER_VISIT, { canDelete: true });
      await type('Purpose', 'Paint the gate');

      await tap(sheet(), 'Cancel');
      const dialog = discardDialog(root());
      expect(dialog).not.toBeNull();
      expect(accessibleName(dialog!)).toBe('Discard changes?');
      await tap(dialog!, 'Discard');

      expect(host().closed).toBe(1);
      expect(host().saved).toEqual([]);
      expect(host().deleted).toBe(0);
    });

    it('closes at once on ✕ or Cancel with no changes', async () => {
      await open();

      await tap(sheet(), 'Close');

      expect(discardDialog(root())).toBeNull();
      expect(host().closed).toBe(1);

      // A second sheet, for Edit visit: the first one goes first.
      fixture.destroy();
      (fixture.nativeElement as HTMLElement).remove();
      await open(LATER_VISIT, { canDelete: true });

      await tap(sheet(), 'Cancel');

      expect(discardDialog(root())).toBeNull();
      expect(host().closed).toBe(1);
      expect(host().saved).toEqual([]);
    });
  });

  describe('A request on its way and its failures (Design Note 3.3-T3)', () => {
    const NETWORK_TEXT =
      "Couldn't save. Check your signal and try again. Nothing you typed is lost.";
    const NETWORK: VisitSheetError = {
      kind: 'banner',
      variant: 'danger',
      message: NETWORK_TEXT,
      action: 'retry',
    };
    const CONFLICT_TEXT = 'This was changed on another device. Reload to see the latest.';
    const CONFLICT: VisitSheetError = {
      kind: 'banner',
      variant: 'warning',
      message: CONFLICT_TEXT,
      action: 'reload',
    };
    const ONE_LINE = 'Keep it on one line.';

    /** The banner on top of the sheet: the element that holds `message`. */
    function banner(message: string): HTMLElement | null {
      return (
        [...sheet().querySelectorAll<HTMLElement>('app-banner')].find((candidate) =>
          text(candidate).includes(message),
        ) ?? null
      );
    }

    async function show(error: VisitSheetError | null): Promise<void> {
      host().error.set(error);
      await settle();
    }

    it('has a busy footer while saving: Save spins, Cancel, Save and Delete are disabled, ✕ and Esc close nothing', async () => {
      await open(LATER_VISIT, { canDelete: true });
      await type('Purpose', 'Paint the gate');
      host().saving.set(true);
      await settle();

      expect(button(sheet(), 'Save').disabled).toBe(true);
      expect(button(sheet(), 'Save').getAttribute('aria-busy')).toBe('true');
      expect(button(sheet(), 'Cancel').disabled).toBe(true);
      expect(button(sheet(), 'Delete visit').disabled).toBe(true);

      await tap(sheet(), 'Close');
      sheet().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();

      expect(discardDialog(root())).toBeNull();
      expect(host().closed).toBe(0);
      expect(field('Purpose').value).toBe('Paint the gate');
    });

    // A browser takes no typing in a read-only field; jsdom would still take a scripted `input` event, so the
    // attribute is what is pinned.
    it('makes the four fields read-only while saving, and editable again after', async () => {
      await open(LATER_VISIT, { canDelete: true });
      expect(editableFields()).toHaveLength(4);

      host().saving.set(true);
      await settle();

      expect(editableFields()).toEqual([]);
      for (const name of ['Date', 'Start time', 'End time', 'Purpose']) {
        expect(isReadOnly(field(name)), name).toBe(true);
      }

      host().saving.set(false);
      await settle();

      expect(editableFields()).toHaveLength(4);
    });

    it('shows the danger banner with Try again, keeps the values, takes the focus; Try again emits `retried`', async () => {
      await open(LATER_VISIT);
      await type('Purpose', 'Paint the gate');

      await show(NETWORK);

      const failure = banner(NETWORK_TEXT)!;
      expect(failure).not.toBeNull();
      expect(failure.classList.contains('banner-danger')).toBe(true);
      expect(document.activeElement).toBe(failure);
      expect(field('Purpose').value).toBe('Paint the gate');

      await tap(failure, 'Try again');

      expect(host().retried).toBe(1);
      expect(host().reloaded).toBe(0);
    });

    it('saves again with the current fields on `retry-save`, and not when they are invalid', async () => {
      await open(LATER_VISIT);
      await save();
      expect(host().saved).toHaveLength(1);
      await show({ ...NETWORK, action: 'retry-save' } as VisitSheetError);
      await type('Purpose', 'Paint the gate again');

      await tap(banner(NETWORK_TEXT)!, 'Try again');

      expect(host().saved).toHaveLength(2);
      expect(host().saved[1]).toEqual({ ...LATER_VISIT, purpose: 'Paint the gate again' });
      expect(host().retried).toBe(0);
      expect(host().reloaded).toBe(0);

      await type('Purpose', '');
      await tap(banner(NETWORK_TEXT)!, 'Try again');

      expect(host().saved).toHaveLength(2);
      expect(description(field('Purpose'))).toContain(PURPOSE_REQUIRED);
    });

    it('shows the amber banner with Reload, and Reload emits `reloaded`, not `retried`', async () => {
      await open(LATER_VISIT);

      await show(CONFLICT);

      const conflict = banner(CONFLICT_TEXT)!;
      expect(conflict).not.toBeNull();
      expect(conflict.classList.contains('banner-warning')).toBe(true);
      expect(document.activeElement).toBe(conflict);

      await tap(conflict, 'Reload');

      expect(host().reloaded).toBe(1);
      expect(host().retried).toBe(0);
    });

    it('shows a banner with no action for any other code', async () => {
      await open(LATER_VISIT);

      await show({ kind: 'banner', variant: 'danger', message: 'Too many attempts.' });

      const failure = banner('Too many attempts.')!;
      expect(failure).not.toBeNull();
      expect(failure.querySelector('button')).toBeNull();
    });

    it('does nothing on the banner action while a request is on its way, and the action shows busy', async () => {
      await open(LATER_VISIT);
      await show(NETWORK);
      host().saving.set(true);
      await settle();

      const action = button(banner(NETWORK_TEXT)!, 'Try again');
      expect(action.disabled).toBe(true);
      expect(action.getAttribute('aria-busy')).toBe('true');
      action.click();
      await settle();

      expect(host().retried).toBe(0);
    });

    it('shows each server text under its field, focuses the first, and a text goes when its field changes', async () => {
      await open(LATER_VISIT);
      await save();
      expect(host().saved).toHaveLength(1);

      await show({
        kind: 'fields',
        errors: [
          { field: 'purpose', message: ONE_LINE },
          { field: 'end', message: END_NOT_AFTER_START },
          { field: 'date', message: DATE_IN_PAST },
        ],
      });

      expect(description(field('Purpose'))).toContain(ONE_LINE);
      expect(description(field('End time'))).toContain(END_NOT_AFTER_START);
      expect(description(field('Date'))).toContain(DATE_IN_PAST);
      expect(description(field('Start time'))).toBe('');
      expect(document.activeElement).toBe(field('Date'));
      expect(field('Purpose').getAttribute('aria-invalid')).toBe('true');

      await type('Purpose', 'Paint the gate');

      expect(description(field('Purpose'))).not.toContain(ONE_LINE);
      expect(description(field('End time'))).toContain(END_NOT_AFTER_START);
      expect(field('Purpose').getAttribute('aria-invalid')).toBeNull();
    });

    it('shows no server text once the page clears the error', async () => {
      await open(LATER_VISIT);
      await show({ kind: 'fields', errors: [{ field: 'purpose', message: ONE_LINE }] });
      expect(description(field('Purpose'))).toContain(ONE_LINE);

      await show(null);

      expect(description(field('Purpose'))).not.toContain(ONE_LINE);
    });

    it('keeps every typed value across a failure', async () => {
      await open();
      await fill({ date: '2026-11-27', start: '14:30', end: '16:00', purpose: 'Fix the gate' });
      await save();
      expect(host().saved).toHaveLength(1);

      await show(NETWORK);

      expect(fieldValue(field('Date'))).toBe('2026-11-27');
      expect(fieldValue(field('Start time'))).toBe('14:30');
      expect(fieldValue(field('End time'))).toBe('16:00');
      expect(field('Purpose').value).toBe('Fix the gate');
    });

    it('is not busy and has no banner where the page gives nothing (the New job form)', async () => {
      await open(LATER_VISIT, { unsaved: true });

      expect(button(sheet(), 'Save').disabled).toBe(false);
      expect(sheet().querySelector('app-banner')).toBeNull();
    });
  });

  describe('Date and time fields (BUG-014)', () => {
    it('shows the Date as MM/DD/YYYY and the times as 12-hour text, whatever the phone', async () => {
      await open(
        { ...LATER_VISIT, startTime: '18:13:00', endTime: '19:30:00' },
        { canDelete: true },
      );

      expect(text(field('Date'))).toBe('11/27/2026');
      expect(text(field('Start time'))).toBe('6:13 PM');
      expect(text(field('End time'))).toBe('7:30 PM');
      expect(accessibleName(field('Date'))).toContain('11/27/2026');
    });

    it('shows "Choose time" in an empty time field', async () => {
      await open();

      expect(text(field('Start time'))).toBe('Choose time');
      expect(text(field('End time'))).toBe('Choose time');
    });

    it('opens the date dialog on a tap on the Date label, and the time dialog on the Start time label', async () => {
      await open();

      root().querySelector<HTMLLabelElement>('label[for="visit-date"]')!.click();
      await settle();
      expect(findDialog('Select date')).not.toBeNull();
      pickerButton(findDialog('Select date')!, 'Cancel').click();
      await settle();

      root().querySelector<HTMLLabelElement>('label[for="visit-start"]')!.click();
      await settle();
      expect(findDialog('Select time')).not.toBeNull();
    });

    it('opens an empty End time one hour after the Start time', async () => {
      await open();
      await type('Start time', '18:13');

      field('End time').click();
      await settle();

      const dialog = findDialog('Select time')!;
      const middle = [...dialog.querySelectorAll('[role="listbox"]')].map((wheel) =>
        wheel.querySelector('[aria-selected="true"]')?.textContent?.trim(),
      );
      expect(middle).toEqual(['7', '13', 'PM']);
    });

    it('closes an open date dialog first on Back, as Cancel, and keeps the sheet and its values', async () => {
      await open();
      await type('Purpose', 'Mow the lawn');
      field('Date').click();
      await settle();
      expect(findDialog('Select date')).not.toBeNull();

      host().sheet().requestClose();
      await settle();

      expect(findDialog('Select date')).toBeNull();
      expect(discardDialog(root())).toBeNull();
      expect(findDialog('New visit')).not.toBeNull();
      expect(fieldValue(field('Date'))).toBe(TODAY);
      expect(document.activeElement).toBe(field('Date'));
      expect(host().closed).toBe(0);

      host().sheet().requestClose();
      await settle();

      expect(discardDialog(root())).not.toBeNull();
    });

    it('closes an open time dialog first on Back, as Cancel', async () => {
      await open(LATER_VISIT, { canDelete: true });
      field('End time').click();
      await settle();

      host().sheet().requestClose();
      await settle();

      expect(findDialog('Select time')).toBeNull();
      expect(fieldValue(field('End time'))).toBe('12:00');
      expect(host().closed).toBe(0);

      host().sheet().requestClose();
      await settle();

      expect(host().closed).toBe(1);
    });

    it('closes the date dialog on Esc and on its scrim, and the sheet with what was typed stays open', async () => {
      await open();
      await type('Purpose', 'Mow the lawn');

      field('Date').click();
      await settle();
      findDialog('Select date')!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      await settle();
      expect(findDialog('Select date')).toBeNull();

      field('Date').click();
      await settle();
      findDialog('Select date')!.parentElement!.querySelector<HTMLElement>('.scrim')!.click();
      await settle();

      expect(findDialog('Select date')).toBeNull();
      expect(discardDialog(root())).toBeNull();
      expect(findDialog('New visit')).not.toBeNull();
      expect(field('Purpose').value).toBe('Mow the lawn');
      expect(host().closed).toBe(0);
    });

    it('changes nothing when a picker is opened and cancelled: the sheet still closes at once', async () => {
      await open(LATER_VISIT, { canDelete: true });
      field('Start time').click();
      await settle();

      pickerButton(findDialog('Select time')!, 'Cancel').click();
      await settle();
      await tap(sheet(), 'Close');

      expect(discardDialog(root())).toBeNull();
      expect(host().closed).toBe(1);
    });

    it('opens no picker while saving', async () => {
      await open(LATER_VISIT, { canDelete: true });
      host().saving.set(true);
      await settle();

      field('Date').click();
      field('Start time').click();
      await settle();

      expect(findDialog('Select date')).toBeNull();
      expect(findDialog('Select time')).toBeNull();
    });
  });
});
