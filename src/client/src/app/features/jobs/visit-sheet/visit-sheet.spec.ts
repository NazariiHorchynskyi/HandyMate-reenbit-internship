import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ERROR_MESSAGES } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { DIALOG_SELECTOR, accessibleName, findDialogIn, text, textOfIds } from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../visit-now';
import { VisitView } from '../visit-view';
import { VisitSheet } from './visit-sheet';

/*
 * The Visit sheet (Design Note 3.3-T2b, sections 1 and 2): Add visit, Edit visit and view only in one sheet. A host
 * binds `visit`, `canDelete` and `locked` and records `saved`, `deleted` and `closed`. "Now" is the Provider's
 * Wed, 11/25/2026, 9:00 AM unless a test sets another. The Date and time fields are the phone's own (`type="date"`
 * and `type="time"`): the tests set `yyyy-MM-dd` and `HH:mm` values and fire `input`. Everything is found by role,
 * accessible name and visible text only; an error is "under" a field when the field's `aria-describedby` names it.
 *
 * Not pinned (no BA decision yet): where "(next day)" sits, the line of the view-only sheet, the sentence in
 * "Delete this visit?".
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

@Component({
  selector: 'app-visit-sheet-host',
  imports: [VisitSheet],
  template: `
    <app-visit-sheet
      [visit]="visit()"
      [canDelete]="canDelete()"
      [locked]="locked()"
      (saved)="saved.push($event)"
      (deleted)="deleted = deleted + 1"
      (closed)="closed = closed + 1"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly visit = signal<VisitView | null>(null);
  readonly canDelete = signal(false);
  readonly locked = signal(false);
  readonly saved: VisitView[] = [];
  deleted = 0;
  closed = 0;
}

describe('VisitSheet', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    now = NINE_AM;
    TestBed.configureTestingModule({
      providers: [{ provide: VISIT_NOW, useValue: () => now }],
    });
  });

  afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

  /** Opens the sheet for `visit` (`null`: Add visit). */
  async function open(
    visit: VisitView | null = null,
    { canDelete = false, locked = false } = {},
  ): Promise<void> {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    host().visit.set(visit);
    host().canDelete.set(canDelete);
    host().locked.set(locked);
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
  function field(name: string): HTMLInputElement | HTMLTextAreaElement {
    const found = [
      ...sheet().querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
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
    return [...sheet().querySelectorAll<HTMLInputElement>('input, textarea, select')].filter(
      (candidate) => candidate.type !== 'hidden' && !candidate.disabled && !candidate.readOnly,
    );
  }

  async function type(name: string, value: string): Promise<void> {
    const input = field(name);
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

  describe('Add visit', () => {
    it('is titled "Add visit", with ✕ named "Close", Cancel and Save, and no Delete visit', async () => {
      await open(null, { canDelete: true });

      const dialog = findDialog('Add visit');
      expect(dialog).not.toBeNull();
      expect(findButton(dialog!, 'Close')).not.toBeNull();
      expect(findButton(dialog!, 'Cancel')).not.toBeNull();
      expect(findButton(dialog!, 'Save')).not.toBeNull();
      expect(findButton(dialog!, 'Delete visit')).toBeNull();
    });

    it("opens on today's date, no earlier day can be picked, and the other fields are empty", async () => {
      await open();

      expect(field('Date').type).toBe('date');
      expect(field('Date').value).toBe(TODAY);
      expect(field('Date').getAttribute('min')).toBe(TODAY);
      expect(field('Start time').type).toBe('time');
      expect(field('Start time').value).toBe('');
      expect(field('End time').type).toBe('time');
      expect(field('End time').value).toBe('');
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
      expect(findDialog('Add visit')).not.toBeNull();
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

    it('takes an end earlier than the start as the next day: no error, "(next day)" shown, and it saves', async () => {
      await open();
      expect(text(sheet())).not.toContain('(next day)');

      await fill({ start: '08:00', end: '10:00', purpose: 'Night check' });
      expect(text(sheet())).not.toContain('(next day)');

      await type('Start time', '22:00');
      await type('End time', '01:00');
      expect(text(sheet())).toContain('(next day)');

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
      expect(field('Date').value).toBe(LATER_VISIT.date);
      expect(field('Start time').value.slice(0, 5)).toBe('10:00');
      expect(field('End time').value.slice(0, 5)).toBe('12:00');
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
      const min = field('Date').getAttribute('min');
      expect(min === null || min <= OVERNIGHT_VISIT.date).toBe(true);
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

    it('asks "Delete this visit?": Keep visit keeps the sheet and emits nothing, Delete emits deleted', async () => {
      await open(LATER_VISIT, { canDelete: true });

      await tap(sheet(), 'Delete visit');
      const confirm = findAlertDialog('Delete this visit?');
      expect(confirm).not.toBeNull();

      await tap(confirm!, 'Keep visit');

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

    it('opens a Visit dated today or later view only when locked', async () => {
      await open({ ...LATER_VISIT, date: TODAY }, { canDelete: true, locked: true });

      expectViewOnly();
      expect(shown()).toContain(LATER_VISIT.purpose);

      host().visit.set(LATER_VISIT);
      await settle();

      expectViewOnly();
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

    it('refuses the date it opened on in Add visit once midnight has passed, under Date', async () => {
      now = { date: TODAY, time: '23:59' };
      await open();
      expect(field('Date').value).toBe(TODAY);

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
      expect(findDialog('Add visit')).not.toBeNull();
      expect(field('Purpose').value).toBe('Mow the lawn');
      expect(host().closed).toBe(0);
    });

    it('asks "Discard changes?" for an edit typed back to its original value', async () => {
      await open(LATER_VISIT, { canDelete: true });
      await type('Purpose', 'Paint the gate');
      await type('Purpose', LATER_VISIT.purpose);

      await tap(sheet(), 'Close');

      const dialog = discardDialog(root());
      expect(dialog).not.toBeNull();
      expect(accessibleName(dialog!)).toBe('Discard changes?');
      expect(host().closed).toBe(0);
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
});
