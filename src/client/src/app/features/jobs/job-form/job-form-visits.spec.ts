import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ERROR_MESSAGES } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  CustomerListItemResponse,
  CustomersClient,
} from '../../../api/generated/api-client';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../job.service';
import { DIALOG_SELECTOR, accessibleName, findDialogIn, text, textOfIds } from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { JobForm } from './job-form';
import { forceDate, pickDate } from '../../../shared/ui/date-field/date-field.testing';
import { fieldValue } from '../../../shared/ui/picker-dialog/picker-dialog.testing';
import { forceTime, pickTime } from '../../../shared/ui/time-field/time-field.testing';

/*
 * The Visits of the New job form with the real Visits part, Visit card and Visit sheet (Design Note 3.3-T2b,
 * section 1), as `job-form-real-children.spec.ts` does for Choose customer. A Visit's Save sends nothing: the
 * Visits stay on the form and go with the Job. "Now" is fixed to Wed, 11/25/2026, 9:00 AM. The server is stubbed at
 * the client. Everything is found by role, accessible name and visible text only.
 *
 * These tests fail while the page opens the 3.1 Add visit placeholder; 3.3-T2c puts the Visit sheet in its place.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };

const ANA: CustomerListItemResponse = {
  id: 'id-ana',
  name: 'Ana Ruiz',
  email: 'ana.r@example.com',
  phones: ['5552345678'],
  firstAddress: '12 Oak St, Austin, TX',
};

const VISIT_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Job_visits_required];

interface VisitValues {
  readonly date: string;
  readonly start: string;
  readonly end: string;
  readonly purpose: string;
}

describe('JobForm with the real Visits part and Visit sheet', () => {
  let fixture: ComponentFixture<JobForm>;
  let create: ReturnType<typeof vi.fn>;

  /** The providers every test has; `VISIT_NOW` is added by `beforeEach`, not by the time zone tests. */
  function pageProviders() {
    return [
      provideRouter([]),
      ToastService,
      { provide: JobService, useValue: { create, visitsOn: () => of([]) } },
      {
        provide: CustomersClient,
        useValue: { listCustomers: () => of({ items: [ANA], archivedCount: 0 }) },
      },
    ];
  }

  async function createPage(): Promise<void> {
    fixture = TestBed.createComponent(JobForm);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    await settle();
  }

  beforeEach(async () => {
    create = vi.fn(() => of());
    TestBed.configureTestingModule({
      providers: [...pageProviders(), { provide: VISIT_NOW, useValue: () => NOW }],
    });
    await createPage();
  });

  afterEach(() => {
    (fixture.nativeElement as HTMLElement).remove();
    vi.useRealTimers();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  function findDialog(name: string): HTMLElement | null {
    return findDialogIn(root(), name);
  }

  /** The names of every dialog on the page (`role="dialog"` or a native `<dialog>`). */
  function dialogNames(): string[] {
    return [...document.querySelectorAll(DIALOG_SELECTOR)].map(accessibleName);
  }

  function dialog(name: string): HTMLElement {
    const found = findDialog(name);
    if (!found) {
      throw new Error(`No dialog named "${name}" is shown`);
    }
    return found;
  }

  function newJob(): HTMLElement {
    return dialog('New job');
  }

  function findButton(container: ParentNode, name: string): HTMLButtonElement | null {
    return (
      [...container.querySelectorAll('button')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  async function tap(container: ParentNode, name: string): Promise<void> {
    const found = findButton(container, name);
    if (!found) {
      throw new Error(`No button "${name}" in ${text(container as Element).slice(0, 80)}`);
    }
    found.click();
    await settle();
  }

  /** Taps the row of `container` whose name starts with `name` (a Customer row also shows the email and phone). */
  async function tapRow(container: ParentNode, name: string): Promise<void> {
    const found = [...container.querySelectorAll('button')].find((candidate) =>
      accessibleName(candidate).startsWith(name),
    );
    if (!found) {
      throw new Error(`No row "${name}"`);
    }
    found.click();
    await settle();
  }

  /** The Visit cards of the New job form whose name includes `purpose`. */
  function cards(purpose: string): HTMLButtonElement[] {
    return [...newJob().querySelectorAll('button')].filter((candidate) =>
      accessibleName(candidate).includes(purpose),
    );
  }

  async function tapCard(purpose: string): Promise<void> {
    const [card] = cards(purpose);
    if (!card) {
      throw new Error(`No Visit card for "${purpose}"`);
    }
    card.click();
    await settle();
  }

  function field(
    container: HTMLElement,
    name: string,
  ): HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement {
    const found = [
      ...container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement>(
        'input, textarea, button[aria-haspopup="dialog"]',
      ),
    ].find(
      (candidate) => candidate.type !== 'hidden' && accessibleName(candidate).startsWith(name),
    );
    if (!found) {
      throw new Error(`No field labelled "${name}" in ${accessibleName(container)}`);
    }
    return found;
  }

  async function type(container: HTMLElement, name: string, value: string): Promise<void> {
    // Date and the times are our pickers (BUG-014): picked in their dialogs; an empty one is set through the control.
    if (name === 'Date') {
      await (value === '' ? forceDate : pickDate)(container, name, value, settle);
      return;
    }
    if (name === 'Start time' || name === 'End time') {
      await (value === '' ? forceTime : pickTime)(container, name, value, settle);
      return;
    }
    const input = field(container, name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  /** Taps Add visit, fills the Visit sheet and saves it. */
  async function addVisit(values: VisitValues): Promise<void> {
    await tap(newJob(), 'Add visit');
    const sheet = dialog('New visit');
    await type(sheet, 'Date', values.date);
    await type(sheet, 'Start time', values.start);
    await type(sheet, 'End time', values.end);
    await type(sheet, 'Purpose', values.purpose);
    await tap(dialog('New visit'), 'Save');
  }

  function toast(): unknown {
    return TestBed.inject(ToastService).toast();
  }

  const GATE: VisitValues = {
    date: '2026-11-26',
    start: '09:00',
    end: '10:00',
    purpose: 'Fix the gate',
  };
  const GUTTERS: VisitValues = {
    date: '2026-11-27',
    start: '09:00',
    end: '10:00',
    purpose: 'Clean the gutters',
  };

  it('opens New visit in place of the form, and a valid Save brings the form back with every value and the Visit', async () => {
    await tap(newJob(), 'Choose customer');
    await tapRow(dialog('Choose customer'), ANA.name);
    await type(newJob(), 'Job description', 'Fix the leak');
    const address = field(newJob(), 'Address').value;

    await tap(newJob(), 'Add visit');

    expect(findDialog('New visit')).not.toBeNull();
    expect(findDialog('New job')).toBeNull();

    const sheet = dialog('New visit');
    await type(sheet, 'Date', '2026-11-27');
    await type(sheet, 'Start time', '14:30');
    await type(sheet, 'End time', '16:00');
    await type(sheet, 'Purpose', 'Fix the gate');
    await tap(dialog('New visit'), 'Save');

    expect(findDialog('New visit')).toBeNull();
    expect(text(newJob())).toContain(ANA.name);
    expect(field(newJob(), 'Job description').value).toBe('Fix the leak');
    expect(field(newJob(), 'Address').value).toBe(address);
    expect(cards('Fix the gate')).toHaveLength(1);
    expect(accessibleName(cards('Fix the gate')[0])).toContain('2:30 PM');
    expect(create).not.toHaveBeenCalled();
    expect(toast()).toBeNull();
  });

  it('shows the Visit sheet as the only dialog on the page, in place of the New job sheet, not inside it', async () => {
    await tap(newJob(), 'Add visit');

    expect(dialogNames()).toEqual(['New visit']);

    const sheet = dialog('New visit');
    await type(sheet, 'Start time', GATE.start);
    await type(sheet, 'End time', GATE.end);
    await type(sheet, 'Purpose', GATE.purpose);
    await tap(dialog('New visit'), 'Save');
    expect(dialogNames()).toEqual(['New job']);

    await tapCard(GATE.purpose);

    expect(dialogNames()).toEqual(['Edit visit']);
  });

  it('clears "Add at least one visit." once a Visit is saved', async () => {
    await tap(newJob(), 'Save');
    expect(text(newJob())).toContain(VISIT_REQUIRED);

    await addVisit(GATE);

    expect(text(newJob())).not.toContain(VISIT_REQUIRED);
    expect(create).not.toHaveBeenCalled();
  });

  it('opens Edit visit from a card, and after Save the card shows the change and the list is sorted again', async () => {
    await addVisit(GATE);
    await addVisit(GUTTERS);

    await tapCard(GATE.purpose);

    const sheet = dialog('Edit visit');
    expect(findDialog('New job')).toBeNull();
    expect(field(sheet, 'Purpose').value).toBe(GATE.purpose);
    await type(sheet, 'Date', '2026-11-28');
    await type(sheet, 'Purpose', 'Paint the gate');
    await tap(dialog('Edit visit'), 'Save');

    expect(findDialog('Edit visit')).toBeNull();
    expect(cards(GATE.purpose)).toHaveLength(0);
    expect(cards('Paint the gate')).toHaveLength(1);
    expect(cards(GUTTERS.purpose)).toHaveLength(1);
    const whole = text(newJob());
    expect(whole.indexOf(GUTTERS.purpose)).toBeLessThan(whole.indexOf('Paint the gate'));
    expect(toast()).toBeNull();
  });

  it('removes a Visit on Delete, with no toast, and Add visit comes back after the fifth', async () => {
    for (let n = 1; n <= 5; n++) {
      await addVisit({
        date: `2026-11-${25 + n}`,
        start: '09:00',
        end: '10:00',
        purpose: `Mow lawn ${n}`,
      });
    }
    expect(cards('Mow lawn')).toHaveLength(5);
    expect(findButton(newJob(), 'Add visit')).toBeNull();

    await tapCard('Mow lawn 3');
    await tap(dialog('Edit visit'), 'Delete visit');
    const confirm = [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
      (candidate) => accessibleName(candidate) === 'Delete this visit?',
    );
    expect(confirm).toBeDefined();
    await tap(confirm!, 'Delete');

    expect(findDialog('Edit visit')).toBeNull();
    expect(cards('Mow lawn 3')).toHaveLength(0);
    expect(cards('Mow lawn')).toHaveLength(4);
    expect(findButton(newJob(), 'Add visit')).not.toBeNull();
    expect(toast()).toBeNull();
  });

  // 3.3-T4: the overlap warning compares the form's other unsaved Visits, never the one being edited.
  it('passes its other Visits to the Visit sheet for the overlap warning, without the one being edited', async () => {
    await addVisit({ date: NOW.date, start: '10:00', end: '12:00', purpose: 'Fix the gate' });

    await tap(newJob(), 'Add visit');
    await type(dialog('New visit'), 'Start time', '11:00');
    await type(dialog('New visit'), 'End time', '13:00');
    expect(text(dialog('New visit'))).toContain(
      'You have another visit 10:00 AM–12:00 PM that day.',
    );
    await type(dialog('New visit'), 'Purpose', 'Paint the fence');
    await tap(dialog('New visit'), 'Save');
    expect(cards('Paint the fence')).toHaveLength(1);

    // Compared with itself, the gate would be named: it starts earlier.
    await tapCard('Fix the gate');
    expect(text(dialog('Edit visit'))).toContain(
      'You have another visit 11:00 AM–1:00 PM that day.',
    );
  });

  it('has no Delete visit on the only Visit', async () => {
    await addVisit(GATE);

    await tapCard(GATE.purpose);

    expect(findDialog('Edit visit')).not.toBeNull();
    expect(findButton(dialog('Edit visit'), 'Delete visit')).toBeNull();
  });

  it('leaves the list and the form unchanged on Discard', async () => {
    await type(newJob(), 'Job description', 'Fix the leak');
    await addVisit(GATE);
    await tapCard(GATE.purpose);
    await type(dialog('Edit visit'), 'Purpose', 'Paint the gate');

    await tap(dialog('Edit visit'), 'Close');
    const discard = discardDialog(root());
    expect(discard).not.toBeNull();
    expect(accessibleName(discard!)).toBe('Discard changes?');
    await tap(discard!, 'Discard');

    expect(findDialog('Edit visit')).toBeNull();
    expect(cards(GATE.purpose)).toHaveLength(1);
    expect(text(newJob())).not.toContain('Paint the gate');
    expect(field(newJob(), 'Job description').value).toBe('Fix the leak');
  });

  it('opens Edit visit with the focus back on the edited card after its Save', async () => {
    await addVisit(GATE);
    await addVisit(GUTTERS);

    await tapCard(GATE.purpose);
    await type(dialog('Edit visit'), 'Date', '2026-11-28');
    await type(dialog('Edit visit'), 'Purpose', 'Paint the gate');
    await tap(dialog('Edit visit'), 'Save');

    expect(document.activeElement).toBe(cards('Paint the gate')[0]);
  });

  it('puts the focus on a Visit card after the fifth Visit, as Add visit is gone', async () => {
    for (let n = 1; n <= 5; n++) {
      await addVisit({
        date: `2026-11-${25 + n}`,
        start: '09:00',
        end: '10:00',
        purpose: `Mow lawn ${n}`,
      });
    }

    expect(findButton(newJob(), 'Add visit')).toBeNull();
    expect(cards('Mow lawn')).toContain(document.activeElement);
  });

  it('clears a server error of the Visits when a Visit is deleted', async () => {
    const tooMany = ERROR_MESSAGES[ApiProblemDetailsCode.Job_too_many_visits];
    create.mockReturnValueOnce(
      throwError(() => ({
        status: 400,
        code: ApiProblemDetailsCode.Validation_failed,
        errors: [{ field: 'visits', code: ApiProblemDetailsCode.Job_too_many_visits }],
      })),
    );
    await tap(newJob(), 'Choose customer');
    await tapRow(dialog('Choose customer'), ANA.name);
    await type(newJob(), 'Job description', 'Fix the leak');
    await addVisit(GATE);
    await addVisit(GUTTERS);

    await tap(newJob(), 'Save');
    expect(create).toHaveBeenCalledTimes(1);
    expect(text(newJob())).toContain(tooMany);

    await tapCard(GATE.purpose);
    await tap(dialog('Edit visit'), 'Delete visit');
    const confirm = [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
      (candidate) => accessibleName(candidate) === 'Delete this visit?',
    );
    await tap(confirm!, 'Delete');

    expect(cards(GATE.purpose)).toHaveLength(0);
    expect(text(newJob())).not.toContain(tooMany);
  });

  describe('Back on the Visit sheet', () => {
    function back(): Promise<void> {
      fixture.componentInstance.requestClose();
      return settle();
    }

    it('asks "Discard changes?" on a changed Visit, and nothing closes', async () => {
      await addVisit(GATE);
      await tapCard(GATE.purpose);
      await type(dialog('Edit visit'), 'Purpose', 'Paint the gate');

      await back();

      const discard = discardDialog(root());
      expect(discard).not.toBeNull();
      expect(accessibleName(discard!)).toBe('Discard changes?');
      expect(findDialog('Edit visit')).not.toBeNull();
      expect(field(dialog('Edit visit'), 'Purpose').value).toBe('Paint the gate');
    });

    it('closes only "Delete this visit?" when it is open', async () => {
      await addVisit(GATE);
      await addVisit(GUTTERS);
      await tapCard(GATE.purpose);
      await tap(dialog('Edit visit'), 'Delete visit');
      expect(root().querySelector('[role="alertdialog"]')).not.toBeNull();

      await back();

      expect(root().querySelector('[role="alertdialog"]')).toBeNull();
      expect(findDialog('Edit visit')).not.toBeNull();
      expect(field(dialog('Edit visit'), 'Purpose').value).toBe(GATE.purpose);
    });
  });

  // The page provides VISIT_NOW in the Provider's time zone (provideVisitNow): no fixed "now" here, the clock is fixed
  // at 1:30 AM on Nov 26 in New York (10:30 PM on Nov 25 in Los Angeles), whatever the runner's zone.
  describe("in the Provider's time zone", () => {
    const OVERNIGHT: VisitValues = {
      date: '2026-11-25',
      start: '22:00',
      end: '01:00',
      purpose: 'Check the boiler',
    };
    let timeZoneId: ReturnType<typeof signal<string | null>>;

    beforeEach(async () => {
      (fixture.nativeElement as HTMLElement).remove();
      TestBed.resetTestingModule();
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-26T06:30:00Z'));
      timeZoneId = signal<string | null>('America/Los_Angeles');
      TestBed.configureTestingModule({
        providers: [...pageProviders(), { provide: CurrentUserService, useValue: { timeZoneId } }],
      });
      await createPage();
    });

    /** The errors under Date in the Visit sheet named `name`. */
    function dateErrors(name: string): string {
      return textOfIds(field(dialog(name), 'Date').getAttribute('aria-describedby'));
    }

    /** The date Add visit opens on: today where the Provider works. */
    async function addVisitOpensOn(): Promise<string> {
      await tap(newJob(), 'Add visit');
      const date = fieldValue(field(dialog('New visit'), 'Date'));
      await tap(dialog('New visit'), 'Close');
      return date;
    }

    it('opens New visit on Nov 25 in Los Angeles, and saves the Visit of Nov 25, 10 PM to 1 AM there', async () => {
      expect(await addVisitOpensOn()).toBe('2026-11-25');
      await addVisit(OVERNIGHT);
      expect(text(cards(OVERNIGHT.purpose)[0])).toContain('11/25/2026, 10:00 PM–1:00 AM');

      await tapCard(OVERNIGHT.purpose);
      await tap(dialog('Edit visit'), 'Save');

      expect(dialogNames()).toEqual(['New job']);
      expect(cards(OVERNIGHT.purpose)).toHaveLength(1);
    });

    it('opens New visit on Nov 26 in New York, and refuses the same Visit there as over', async () => {
      await addVisit(OVERNIGHT);
      timeZoneId.set('America/New_York');
      await settle();
      expect(await addVisitOpensOn()).toBe('2026-11-26');

      await tapCard(OVERNIGHT.purpose);
      await tap(dialog('Edit visit'), 'Save');

      expect(dialogNames()).toEqual(['Edit visit']);
      expect(dateErrors('Edit visit')).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_in_past],
      );
    });

    it('keeps Edit visit and what was typed when the time zone changes while it is open', async () => {
      await addVisit(OVERNIGHT);
      await tapCard(OVERNIGHT.purpose);
      await type(dialog('Edit visit'), 'Purpose', 'Check the heater');

      timeZoneId.set('America/New_York');
      await settle();

      expect(dialogNames()).toEqual(['Edit visit']);
      expect(field(dialog('Edit visit'), 'Purpose').value).toBe('Check the heater');
    });
  });
});
