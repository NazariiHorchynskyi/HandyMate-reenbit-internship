import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Route, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import { API_BASE_URL, SwaggerException } from '../../../api/generated/api-client';
import { formatDate, formatTimeRange } from '../../../shared/formatting/formatting';
import { formatPhone } from '../../../shared/formatting/phone';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CreateJobRequest, CreateVisitRequest, JobResponse, JobService } from '../job.service';
import { JOBS_ROUTES } from '../jobs.routes';
import { NewJobPage } from './new-job-page';

/*
 * The Add job button and the New Job form (Design Note 3.1-T2b, sections 1 and 4), tests 3.1-T2c must turn green. The
 * bar tests are in `main-nav.spec.ts` and `provider-shell.spec.ts`. The layouts of 3.1-T2a still show a button on the
 * Jobs screen, so everything is found by role, accessible name and visible text only, never by CSS class or a child
 * component's tag (`app-new-job-page` is not used at all).
 *
 * The Choose customer screen (Story 3.2) and the Add visit sheet (Story 3.3) do not exist yet, so the specs stand in
 * for them. The contract 3.1-T2c must meet (an assumption, to be settled with 3.2 and 3.3):
 * - the page shows `<app-choose-customer (chosen)="..." (closed)="...">` and `<app-add-visit-sheet (done)="..."
 *   (closed)="...">` in place of the New Job sheet, which stays mounted with every value kept (one sheet at a time, as
 *   the Item picker does); `chosen` returns the Customer (id, name, email, phones, addresses), `done` returns one Visit;
 * - the Add visit sheet (Story 3.3) owns turning the 12-hour time the Provider sees into the 24-hour `HH:mm:ss` of the
 *   request, so the stand-in returns finished request strings (`startTime: '09:00:00'`) and no test here converts;
 * - the specs add the two stand-ins to the page's `imports` with `TestBed.overrideComponent`, so 3.1-T2c needs
 *   placeholder components with these selectors, or its own wiring that the stand-ins replace.
 */

/** What Choose customer returns: the part of `CustomerResponse` the form reads. */
interface ChosenCustomer {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly phones: readonly string[];
  readonly addresses: readonly { readonly text: string }[];
}

const ANN: ChosenCustomer = {
  id: 'c-ann',
  name: 'Ann Lee',
  email: 'ann@example.com',
  phones: ['5552345678'],
  addresses: [{ text: '12 Oak St, Austin, TX' }, { text: '9 Elm Ave, Austin, TX' }],
};

/** No phone and no Address. */
const BOB: ChosenCustomer = {
  id: 'c-bob',
  name: 'Bob Stone',
  email: 'bob@example.com',
  phones: [],
  addresses: [],
};

const CARA: ChosenCustomer = {
  id: 'c-cara',
  name: 'Cara Diaz',
  email: 'cara@example.com',
  phones: ['5559876543'],
  addresses: [{ text: '3 Pine Rd, Round Rock, TX' }],
};

/** The Customer that New customer makes inside the stand-in for Choose customer. */
const DAN: ChosenCustomer = {
  id: 'c-dan',
  name: 'Dan Ross',
  email: 'dan@example.com',
  phones: [],
  addresses: [],
};

const CUSTOMERS: readonly ChosenCustomer[] = [ANN, BOB, CARA];

const CUSTOMER_HINT = 'Choose customer';
const CUSTOMER_REQUIRED = 'Choose a customer.';
const DESCRIPTION_REQUIRED = 'Add a Job description.';
const VISIT_REQUIRED = 'Add at least one visit.';
const DESCRIPTION_TOO_LONG = 'Use up to 100 characters.';

/** The Visit number `n` (1 to 5): on different days and at different times, so each is told apart by its time. */
function visitOf(n: number): CreateVisitRequest {
  const hour = String(7 + n).padStart(2, '0');
  const endHour = String(8 + n).padStart(2, '0');
  return {
    date: `2030-12-0${n}`,
    startTime: `${hour}:00:00`,
    endTime: `${endHour}:00:00`,
    purpose: `Purpose ${n}`,
  };
}

/** The time of a Visit as the form shows it: the 24-hour `HH:mm:ss` of the request as 12-hour times (2:30 PM). */
function shownTime(visit: CreateVisitRequest): string {
  return formatTimeRange(visit.startTime.slice(0, 5), visit.endTime.slice(0, 5));
}

/** What the Add visit stand-in returns next, in order. */
let visitQueue: CreateVisitRequest[] = [];

/** Stands in for the Choose customer screen of Story 3.2. */
@Component({
  selector: 'app-choose-customer',
  template: `
    <div role="dialog" aria-labelledby="choose-customer-title" tabindex="-1">
      <h2 id="choose-customer-title">Choose customer</h2>
      <button type="button" aria-label="Close" (click)="closed.emit()">✕</button>
      @for (customer of customers; track customer.id) {
        <button type="button" (click)="chosen.emit(customer)">{{ customer.name }}</button>
      }
      <button type="button" (click)="addNew()">New customer</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ChooseCustomerStub {
  protected readonly customers = CUSTOMERS;
  readonly chosen = output<ChosenCustomer>();
  readonly closed = output<void>();

  protected addNew(): void {
    this.chosen.emit(DAN);
  }
}

/** Stands in for the Add visit sheet of Story 3.3: one tap returns the next Visit of `visitQueue`. */
@Component({
  selector: 'app-add-visit-sheet',
  template: `
    <div role="dialog" aria-labelledby="add-visit-title" tabindex="-1">
      <h2 id="add-visit-title">Add visit</h2>
      <button type="button" aria-label="Close" (click)="closed.emit()">✕</button>
      <button type="button" (click)="choose()">Choose this visit</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class AddVisitSheetStub {
  readonly done = output<CreateVisitRequest>();
  readonly closed = output<void>();

  protected choose(): void {
    const visit = visitQueue.shift();
    if (!visit) {
      throw new Error('The test queued no Visit for the Add visit stand-in');
    }
    this.done.emit(visit);
  }
}

@Component({
  selector: 'app-jobs-screen-stub',
  template: '<p>Jobs screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class JobsScreen {}

@Component({
  selector: 'app-job-screen-stub',
  template: '<p>Job screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class JobScreen {}

/** The answer of `POST /api/jobs`: the same body as `GET /api/jobs/{id}`; the form reads only `id`. */
const CREATED: JobResponse = {
  id: 'job-1',
  status: 'Active',
  createdOn: '2026-11-24',
  customer: { id: ANN.id, name: ANN.name, email: ANN.email, phone: ANN.phones[0] },
  address: ANN.addresses[0].text,
  description: 'Fix the leak',
  visits: [],
  version: 0,
};

const NETWORK = (): Observable<never> =>
  throwError(() => new SwaggerException('Network', 0, '', {}, null));

/** Waits for the browser (jsdom traverses history in a task of its own), up to about a second. */
async function waitFor(done: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 100 && !done(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  if (!done()) {
    throw new Error(`Timed out after about 1 s waiting for: ${what}`);
  }
}

describe('NewJobPage', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let createJob: Mock<(body: CreateJobRequest) => Observable<JobResponse>>;

  beforeEach(async () => {
    visitQueue = [];
    createJob = vi.fn(() => of(CREATED));
    const newJobRoute = JOBS_ROUTES.find((route) => route.path === 'new');
    if (!newJobRoute) {
      throw new Error('JOBS_ROUTES has no "new" route');
    }
    const routes: Route[] = [
      {
        path: 'jobs',
        children: [
          { path: '', component: JobsScreen },
          newJobRoute,
          { path: ':id', component: JobScreen },
        ],
      },
    ];
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
        { provide: JobService, useValue: { create: createJob } },
        ToastService,
      ],
    });
    TestBed.overrideComponent(NewJobPage, {
      add: { imports: [ChooseCustomerStub, AddVisitSheetStub] },
    });
    backend = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    backend.verify();
  });

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.detectChanges();
    await harness.fixture.whenStable();
  }

  /** Visible text with runs of whitespace as one space. */
  function text(element: Element): string {
    return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  /** The text of the element's own text nodes only. */
  function ownText(element: Element): string {
    return [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** The text of the elements an `aria-labelledby` points to. */
  function labelledBy(element: Element): string {
    const ids = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
    const all = [...root().querySelectorAll('[id]')];
    return ids
      .map((id) => all.find((labeller) => labeller.id === id))
      .map((labeller) => (labeller ? text(labeller) : ''))
      .join(' ')
      .trim();
  }

  /** The accessible name: `aria-labelledby`, else `aria-label`, else the `<label>`, else the text. */
  function accessibleName(element: Element): string {
    const labelled = labelledBy(element);
    if (labelled) {
      return labelled;
    }
    const aria = element.getAttribute('aria-label');
    if (aria) {
      return aria;
    }
    const labels = (element as HTMLInputElement).labels;
    if (labels?.length) {
      return [...labels].map(text).join(' ');
    }
    return text(element);
  }

  /** Not removed from the screen: no ancestor is `hidden`, `aria-hidden`, `inert` or `display: none`. */
  function isShown(element: Element): boolean {
    for (let node: Element | null = element; node; node = node.parentElement) {
      if (
        node.hasAttribute('hidden') ||
        node.getAttribute('aria-hidden') === 'true' ||
        node.hasAttribute('inert') ||
        getComputedStyle(node).display === 'none'
      ) {
        return false;
      }
    }
    return true;
  }

  /** The shown dialog named `name`, or `null`. */
  function findDialog(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        (candidate) => labelledBy(candidate) === name && isShown(candidate),
      ) ?? null
    );
  }

  /** The shown dialog named `name`, or a failed test that says what is missing. */
  function dialog(name: string): HTMLElement {
    const found = findDialog(name);
    if (!found) {
      throw new Error(`No dialog named "${name}" is shown`);
    }
    return found;
  }

  function newJob(): HTMLElement {
    return dialog('New Job');
  }

  /** The button of `container` whose accessible name is `name`. */
  function buttonIn(container: ParentNode, name: string): HTMLButtonElement {
    const found = [...container.querySelectorAll('button')].find(
      (candidate) => accessibleName(candidate) === name,
    );
    if (!found) {
      throw new Error(`No button "${name}" in ${text(container as Element).slice(0, 80)}`);
    }
    return found;
  }

  function hasButton(container: ParentNode, name: string): boolean {
    return [...container.querySelectorAll('button')].some(
      (candidate) => accessibleName(candidate) === name,
    );
  }

  async function tap(container: ParentNode, name: string): Promise<void> {
    buttonIn(container, name).click();
    await settle();
  }

  /** The field (input or textarea) of the New Job form whose label starts with `name`. */
  function field(name: string): HTMLInputElement | HTMLTextAreaElement {
    const found = [
      ...newJob().querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
    ].find(
      (candidate) => candidate.type !== 'hidden' && accessibleName(candidate).startsWith(name),
    );
    if (!found) {
      throw new Error(`No field labelled "${name}" in the New Job form`);
    }
    return found;
  }

  async function type(name: string, value: string): Promise<void> {
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  /** The Customer row: the button that shows the hint or a Customer's name. */
  function customerRow(): HTMLButtonElement {
    const shown = [CUSTOMER_HINT, ...CUSTOMERS.map((customer) => customer.name), DAN.name];
    const found = [...newJob().querySelectorAll('button')].filter((candidate) =>
      shown.some((name) => text(candidate).includes(name)),
    );
    if (found.length === 0) {
      throw new Error('No Customer row in the New Job form');
    }
    if (found.length > 1) {
      throw new Error(
        `More than one Customer row in the New Job form: ${found.map((button) => `"${text(button).slice(0, 40)}"`).join(', ')}`,
      );
    }
    return found[0];
  }

  /** Opens `/jobs/new` from the Jobs screen. */
  async function open(): Promise<void> {
    await harness.navigateByUrl('/jobs');
    await harness.navigateByUrl('/jobs/new');
    await settle();
  }

  /** Taps the Customer row and chooses `customer` in the stand-in for Choose customer. */
  async function chooseCustomer(customer: ChosenCustomer): Promise<void> {
    customerRow().click();
    await settle();
    await tap(dialog('Choose customer'), customer.name);
  }

  /** Taps Add visit and returns `visit` from the stand-in for the Add visit sheet. */
  async function addVisit(visit: CreateVisitRequest): Promise<void> {
    visitQueue.push(visit);
    await tap(newJob(), 'Add visit');
    await tap(dialog('Add visit'), 'Choose this visit');
  }

  /** A form that can be saved: Ann Lee (so the Address is filled), a description and one Visit. */
  async function fillValid(description = 'Fix the leak'): Promise<void> {
    await chooseCustomer(ANN);
    await type('Job description', description);
    await addVisit(visitOf(1));
  }

  async function save(): Promise<void> {
    await tap(newJob(), 'Save');
  }

  /** The order the texts of the New Job form have, by position. */
  function positionsOf(texts: readonly string[]): number[] {
    const whole = text(newJob());
    return texts.map((shown) => whole.indexOf(shown));
  }

  function appearsInOrder(texts: readonly string[]): boolean {
    const positions = positionsOf(texts);
    return positions.every(
      (position, i) => position >= 0 && (i === 0 || position > positions[i - 1]),
    );
  }

  describe('layout', () => {
    it('opens at /jobs/new as the dialog "New Job" with the footer Cancel and Save', async () => {
      await open();

      expect(url()).toBe('/jobs/new');
      expect(findDialog('New Job')).not.toBeNull();
      expect(hasButton(newJob(), 'Cancel')).toBe(true);
      expect(hasButton(newJob(), 'Save')).toBe(true);
    });

    it('has ✕ named Close', async () => {
      await open();

      expect(buttonIn(newJob(), 'Close')).toBeTruthy();
      expect(findDialog('New Job')).not.toBeNull();
    });

    it('shows the parts in the order Customer, Address, Job description, Visits', async () => {
      await open();

      const parts = ['Customer', 'Address', 'Job description', 'Visits'].map((name) => {
        const found = [...newJob().querySelectorAll('*')].find(
          (candidate) => ownText(candidate) === name,
        );
        if (!found) {
          throw new Error(`No part titled "${name}" in the New Job form`);
        }
        return found;
      });

      for (let i = 1; i < parts.length; i++) {
        expect(
          parts[i - 1].compareDocumentPosition(parts[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      }
    });

    it('has Save enabled on an empty form', async () => {
      await open();

      expect(text(customerRow())).toContain(CUSTOMER_HINT);
      expect(buttonIn(newJob(), 'Save').disabled).toBe(false);
    });
  });

  describe('Customer', () => {
    it('shows the hint "Choose customer", and a tap opens Choose customer', async () => {
      await open();

      expect(text(customerRow())).toContain(CUSTOMER_HINT);
      expect(findDialog('Choose customer')).toBeNull();

      customerRow().click();
      await settle();

      expect(findDialog('Choose customer')).not.toBeNull();
    });

    it('shows the name, the email and the phone of a chosen Customer', async () => {
      await open();

      await chooseCustomer(ANN);

      const row = text(customerRow());
      expect(row).toContain(ANN.name);
      expect(row).toContain(ANN.email);
      expect(row).toContain(formatPhone(ANN.phones[0]));
      expect(row).not.toContain(CUSTOMER_HINT);
    });

    it('shows no phone line for a Customer without a phone', async () => {
      await open();

      await chooseCustomer(BOB);

      const row = text(customerRow());
      expect(row).toContain(BOB.name);
      expect(row).toContain(BOB.email);
      expect(row).not.toMatch(/\d/);
    });

    it('opens Choose customer again on a tap on the chosen Customer', async () => {
      await open();
      await chooseCustomer(ANN);
      expect(findDialog('Choose customer')).toBeNull();

      customerRow().click();
      await settle();

      expect(findDialog('Choose customer')).not.toBeNull();
    });
  });

  describe('Address', () => {
    it('is filled with the first Address of the first Customer chosen', async () => {
      await open();
      expect(field('Address').value).toBe('');

      await chooseCustomer(ANN);

      expect(field('Address').value).toBe(ANN.addresses[0].text);
    });

    it('stays empty for a Customer without an Address', async () => {
      await open();

      await chooseCustomer(BOB);

      expect(text(customerRow())).toContain(BOB.name);
      expect(field('Address').value).toBe('');
    });

    it('keeps the filled Address, and then a typed one, when the Customer is changed', async () => {
      await open();
      await chooseCustomer(ANN);

      await chooseCustomer(CARA);

      expect(text(customerRow())).toContain(CARA.name);
      expect(field('Address').value).toBe(ANN.addresses[0].text);

      await type('Address', '55 Typed St, Austin, TX');
      await chooseCustomer(BOB);

      expect(text(customerRow())).toContain(BOB.name);
      expect(field('Address').value).toBe('55 Typed St, Austin, TX');
    });

    it('sends no Customer request when the Address is edited', async () => {
      await open();
      await chooseCustomer(ANN);

      await type('Address', '77 New Rd, Austin, TX');

      expect(field('Address').value).toBe('77 New Rd, Austin, TX');
      backend.expectNone(() => true);
      expect(createJob).not.toHaveBeenCalled();
    });
  });

  describe('Job description', () => {
    it('takes no line break and does not save on Enter', async () => {
      await open();
      await fillValid();

      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      const notPrevented = field('Job description').dispatchEvent(enter);
      await settle();

      expect(notPrevented).toBe(false);
      expect(field('Job description').value).toBe('Fix the leak');

      // A pasted line break is removed too: the value becomes one line.
      await type('Job description', 'Fix\nthe leak');

      expect(field('Job description').value).not.toMatch(/[\n\r]/);
      expect(field('Job description').value).toBe('Fix the leak');
      expect(createJob).not.toHaveBeenCalled();
      expect(findDialog('New Job')).not.toBeNull();
    });

    it('is sent without the spaces at its ends, also at exactly 100 characters', async () => {
      const description = 'a'.repeat(100);
      await open();
      // Bob has no Address, so the request must carry `null` for it, not ''.
      await chooseCustomer(BOB);
      await type('Job description', `   ${description}   `);
      await addVisit(visitOf(1));
      expect(text(customerRow())).toContain(BOB.name);

      await save();

      expect(createJob).toHaveBeenCalledOnce();
      expect(createJob.mock.calls[0][0].description).toBe(description);
      expect(createJob.mock.calls[0][0].address).toBeNull();
    });

    it('shows "Use up to 100 characters." on Save for 101 characters, and sends nothing', async () => {
      await open();
      await fillValid('a'.repeat(101));

      await save();

      expect(text(newJob())).toContain(DESCRIPTION_TOO_LONG);
      expect(createJob).not.toHaveBeenCalled();
    });
  });

  describe('Visits', () => {
    it('lists the Visits by date and start time, not in the order they were added', async () => {
      await open();
      // The last one is on a later day but starts earliest, so the start time alone would list it first.
      const early = {
        ...visitOf(2),
        date: '2030-12-02',
        startTime: '07:30:00',
        endTime: '08:30:00',
      };
      const middle = {
        ...visitOf(2),
        date: '2030-12-02',
        startTime: '09:00:00',
        endTime: '10:00:00',
      };
      const late = {
        ...visitOf(3),
        date: '2030-12-03',
        startTime: '07:00:00',
        endTime: '08:00:00',
      };

      await addVisit(late);
      await addVisit(middle);
      await addVisit(early);

      expect(appearsInOrder([shownTime(early), shownTime(middle), shownTime(late)])).toBe(true);
      expect(text(newJob())).toContain(formatDate(early.date));
      expect(text(newJob())).toContain(formatDate(late.date));
    });

    it('hides Add visit after the 5th Visit', async () => {
      await open();
      for (const n of [1, 2, 3, 4]) {
        await addVisit(visitOf(n));
      }
      expect(hasButton(newJob(), 'Add visit')).toBe(true);

      await addVisit(visitOf(5));

      expect(text(newJob())).toContain(shownTime(visitOf(5)));
      expect(hasButton(newJob(), 'Add visit')).toBe(false);
    });

    it('hides the form while the Add visit sheet is open, and brings it back with every value kept', async () => {
      await open();
      await chooseCustomer(ANN);
      await type('Address', '55 Typed St, Austin, TX');
      await type('Job description', 'Fix the leak');
      visitQueue.push(visitOf(1));

      await tap(newJob(), 'Add visit');

      expect(findDialog('Add visit')).not.toBeNull();
      expect(findDialog('New Job')).toBeNull();

      await tap(dialog('Add visit'), 'Choose this visit');

      expect(findDialog('Add visit')).toBeNull();
      expect(text(customerRow())).toContain(ANN.name);
      expect(field('Address').value).toBe('55 Typed St, Austin, TX');
      expect(field('Job description').value).toBe('Fix the leak');
      expect(text(newJob())).toContain(shownTime(visitOf(1)));
    });
  });

  describe('Save', () => {
    it('shows the three messages, focuses Customer and sends nothing on an empty form', async () => {
      await open();

      await save();

      const shown = text(newJob());
      expect(shown).toContain(CUSTOMER_REQUIRED);
      expect(shown).toContain(DESCRIPTION_REQUIRED);
      expect(shown).toContain(VISIT_REQUIRED);
      expect(document.activeElement).toBe(customerRow());
      expect(createJob).not.toHaveBeenCalled();
    });

    it('shows the description message for a description of spaces only', async () => {
      await open();
      await fillValid('     ');

      await save();

      const shown = text(newJob());
      expect(shown).toContain(DESCRIPTION_REQUIRED);
      expect(shown).not.toContain(CUSTOMER_REQUIRED);
      expect(shown).not.toContain(VISIT_REQUIRED);
      expect(createJob).not.toHaveBeenCalled();
    });

    it('sends the Customer id, Address, trimmed description and Visits once, opens /jobs/{id} and shows no toast', async () => {
      await open();
      await fillValid(' desc ');

      await save();
      await waitFor(() => url() === '/jobs/job-1', 'the Job screen');

      expect(createJob).toHaveBeenCalledExactlyOnceWith({
        customerId: ANN.id,
        address: ANN.addresses[0].text,
        description: 'desc',
        visits: [visitOf(1)],
      });
      expect(TestBed.inject(ToastService).toast()).toBeNull();
    });

    it('shows "Couldn\'t save…" with Try again on no signal and keeps every value', async () => {
      createJob.mockReturnValueOnce(NETWORK());
      await open();
      await fillValid();

      await save();

      expect(text(newJob())).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(hasButton(newJob(), 'Try again')).toBe(true);
      expect(url()).toBe('/jobs/new');
      expect(text(customerRow())).toContain(ANN.name);
      expect(field('Address').value).toBe(ANN.addresses[0].text);
      expect(field('Job description').value).toBe('Fix the leak');
      expect(text(newJob())).toContain(shownTime(visitOf(1)));
    });

    it('sends the same request again on Try again, and opens the Job', async () => {
      createJob.mockReturnValueOnce(NETWORK());
      await open();
      await fillValid();
      await save();
      expect(createJob).toHaveBeenCalledOnce();

      await tap(newJob(), 'Try again');
      await waitFor(() => url() === '/jobs/job-1', 'the Job screen');

      expect(createJob).toHaveBeenCalledTimes(2);
      expect(createJob.mock.calls[1][0]).toStrictEqual(createJob.mock.calls[0][0]);
    });
  });

  describe('Close', () => {
    it('closes at once on an unchanged form and opens the Jobs screen', async () => {
      await open();

      await tap(newJob(), 'Close');
      await waitFor(() => url() === '/jobs', 'the Jobs screen');
      await settle();

      expect(text(root())).toContain('Jobs screen');
      expect(findDialog('New Job')).toBeNull();
      expect(discardDialog(root())).toBeNull();
    });

    it('asks "Discard changes?" on a changed form', async () => {
      await open();
      await type('Job description', 'Fix the leak');

      await tap(newJob(), 'Close');

      const asking = discardDialog(root());
      expect(asking).not.toBeNull();
      expect(text(asking!)).toContain('Discard changes?');
      expect(url()).toBe('/jobs/new');
    });

    it('keeps every value on Keep editing', async () => {
      await open();
      await chooseCustomer(ANN);
      await type('Job description', 'Fix the leak');
      await addVisit(visitOf(1));
      await tap(newJob(), 'Cancel');

      await tap(discardDialog(root())!, 'Keep editing');

      expect(discardDialog(root())).toBeNull();
      expect(url()).toBe('/jobs/new');
      expect(text(customerRow())).toContain(ANN.name);
      expect(field('Address').value).toBe(ANN.addresses[0].text);
      expect(field('Job description').value).toBe('Fix the leak');
      expect(text(newJob())).toContain(shownTime(visitOf(1)));
    });

    it('goes back to Jobs on Discard, sends nothing and leaves a Customer made with New customer', async () => {
      await open();
      customerRow().click();
      await settle();
      await tap(dialog('Choose customer'), 'New customer');
      expect(text(customerRow())).toContain(DAN.name);
      await tap(newJob(), 'Close');

      await tap(discardDialog(root())!, 'Discard');
      await waitFor(() => url() === '/jobs', 'the Jobs screen');
      await settle();

      expect(text(root())).toContain('Jobs screen');
      expect(createJob).not.toHaveBeenCalled();
      backend.expectNone(() => true);
    });
  });
});
