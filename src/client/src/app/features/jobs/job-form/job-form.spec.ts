import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Location, PlatformLocation } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Route, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import {
  ERROR_MESSAGES,
  FALLBACK_ERROR_MESSAGE,
  SAVE_NETWORK_ERROR_MESSAGE,
} from '../../../api/error-messages';
import {
  API_BASE_URL,
  ApiProblemDetailsCode,
  CreateJobRequest,
  CreateVisitRequest,
  JobResponse,
  JobStatus,
  SwaggerException,
} from '../../../api/generated/api-client';
import { MainNav } from '../../../layout/provider-shell/main-nav/main-nav';
import {
  PROVIDER_ROUTES,
  ProviderAction,
  navItemsOf,
} from '../../../layout/provider-shell/provider-routes';
import { ProviderSheetService } from '../../../layout/provider-shell/provider-sheet.service';
import { SheetHost } from '../../../layout/provider-shell/sheet-host/sheet-host';
import { formatDate, formatTimeRange } from '../../../shared/formatting/formatting';
import { formatPhone } from '../../../shared/formatting/phone';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ChooseCustomer } from '../choose-customer/choose-customer';
import { JobService } from '../job.service';
import { VisitSheet } from '../visit-sheet/visit-sheet';
import { JobForm } from './job-form';

/*
 * The Add job button and the New job sheet (Design Note 3.1-T2c, sections 1 and 4). The bar tests are in
 * `main-nav.spec.ts` and `provider-shell.spec.ts`. The sheet has no route: every test opens it by a tap on Add job in a
 * small host (the bar, a router outlet and the shell's sheet host, with the real `ProviderSheetService`), over the Jobs
 * screen or over the Customers screen. Everything is found by role, accessible name and visible text only, never by
 * CSS class or a child component's tag.
 *
 * The specs stand in for the Choose customer screen (Story 3.2) and the Visit sheet (Story 3.3; its own tests are in
 * `visit-sheet.spec.ts` and `job-form-visits.spec.ts`). The contract the page has with them:
 * - the page shows `<app-choose-customer (chosen)="..." (closed)="...">` and `<app-visit-sheet (saved)="..."
 *   (closed)="...">` in place of the New job form (one sheet at a time, as the Item
 *   picker does); the page keeps every value in its signals and draws the form again when the child closes; `chosen` returns the Customer (id, name, email, phones, addresses), `saved` returns one Visit;
 * - the Visit sheet owns turning what the Provider picks into the `HH:mm:ss` of the request, so the stand-in returns
 *   finished request strings (`startTime: '09:00:00'`) and no test here converts;
 * - Back on the Visit sheet calls its `requestClose()`, which the stand-in answers with `closed`;
 * - the specs replace the two children in the page's `imports` with the stand-ins (`TestBed.overrideComponent`).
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

const SHEET = 'New job';
const CUSTOMER_HINT = 'Choose customer';
const CUSTOMER_REQUIRED = 'Choose a customer.';
const CUSTOMER_GONE = 'This customer is no longer available. Choose another one.';
const DESCRIPTION_REQUIRED = 'Add a job description.';
const VISIT_REQUIRED = 'Add at least one visit.';
const TOO_LONG = 'This is too long. Please shorten it.';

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
  return formatTimeRange(visit.startTime ?? '', visit.endTime ?? '');
}

/** What the Visit sheet stand-in returns next, in order. */
let visitQueue: CreateVisitRequest[] = [];

/** Stands in for the Choose customer screen of Story 3.2. */
@Component({
  selector: 'app-choose-customer',
  template: `
    <div role="dialog" aria-labelledby="choose-customer-title" tabindex="-1">
      <h2 id="choose-customer-title">Choose customer</h2>
      @if (notice(); as why) {
        <p>{{ why }}</p>
      }
      <button type="button" aria-label="Close" (click)="closed.emit()">✕</button>
      @for (customer of customers; track customer.id) {
        <button type="button" (click)="choose(customer)">{{ customer.name }}</button>
      }
      <button type="button" (click)="addNew()">New customer</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ChooseCustomerStub {
  protected readonly customers = CUSTOMERS;
  /** Why the screen opened by itself. */
  readonly notice = input<string | null>(null);
  readonly chosen = output<ChosenCustomer>();
  readonly closed = output<void>();

  /** A new object on each tap, as the real Choose customer builds one: the page must tell Customers apart by id. */
  protected choose(customer: ChosenCustomer): void {
    this.chosen.emit({ ...customer });
  }

  protected addNew(): void {
    this.chosen.emit({ ...DAN });
  }
}

/** Stands in for the Visit sheet of Story 3.3 (Add visit): one tap returns the next Visit of `visitQueue`. */
@Component({
  selector: 'app-visit-sheet',
  template: `
    <div role="dialog" aria-labelledby="add-visit-title" tabindex="-1">
      <h2 id="add-visit-title">Add visit</h2>
      <button type="button" aria-label="Close" (click)="closed.emit()">✕</button>
      <button type="button" (click)="choose()">Choose this visit</button>
      <button type="button" (click)="chooseTwice()">Choose this visit twice</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class VisitSheetStub {
  /** The real sheet's inputs; the stand-in always acts as Add visit. */
  readonly visit = input<unknown>(null);
  readonly canDelete = input(false);
  readonly locked = input(false);
  readonly unsaved = input(false);
  readonly otherVisits = input<unknown>([]);

  readonly saved = output<CreateVisitRequest>();
  readonly closed = output<void>();

  /** Back: the real sheet closes as its ✕ does. */
  requestClose(): void {
    this.closed.emit();
  }

  protected choose(): void {
    const visit = visitQueue.shift();
    if (!visit) {
      throw new Error('The test queued no Visit for the Visit sheet stand-in');
    }
    this.saved.emit(visit);
  }

  /** A double tap: the sheet emits again before the page has removed it. */
  protected chooseTwice(): void {
    const visit = visitQueue.shift();
    if (!visit) {
      throw new Error('the The test queued no Visit for the Visit sheet stand-in');
    }
    this.saved.emit(visit);
    this.saved.emit(visit);
  }
}

@Component({
  selector: 'app-jobs-screen-stub',
  template: '<p>Jobs screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class JobsScreen {}

@Component({
  selector: 'app-customers-screen-stub',
  template: '<p>Customers screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class CustomersScreen {}

@Component({
  selector: 'app-job-screen-stub',
  template: '<p>Job screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class JobScreen {}

/** The shell in small: the bar, the screen, and the host of the sheet that the bar's Add job opens. */
@Component({
  selector: 'app-shell-stub',
  imports: [MainNav, RouterOutlet, SheetHost],
  providers: [ProviderSheetService],
  template: `
    <app-main-nav [items]="items" (activated)="open($event)" />
    <main><router-outlet /></main>
    <ng-container appSheetHost />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ShellStub {
  protected readonly items = navItemsOf(PROVIDER_ROUTES);
  private readonly sheets = inject(ProviderSheetService);

  protected open(action: ProviderAction): void {
    void this.sheets.open(action.loadSheet);
  }
}

/** The answer of `POST /api/jobs`: the same body as `GET /api/jobs/{id}`; the form reads only `id`. */
const CREATED: JobResponse = {
  id: 'job-1',
  status: JobStatus.Active,
  createdOn: '2026-11-24',
  canceledOn: undefined,
  paidOn: undefined,
  estimate: undefined,
  invoice: undefined,
  customer: { id: ANN.id, name: ANN.name, email: ANN.email, phone: ANN.phones[0] },
  address: ANN.addresses[0].text,
  description: 'Fix the leak',
  visits: [],
  version: 0,
  canBeDeleted: true,
  hasDraftDocuments: false,
  hasExpenses: false,
  expenses: [],
  expensesTotal: 0,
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

describe('JobForm', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let createJob: Mock<(body: CreateJobRequest) => Observable<JobResponse>>;
  /** The tests of "the server's answers" use the real `JobService` over `HttpTestingController`; the others stub `create`. */
  let withServer = false;

  beforeEach(async () => {
    visitQueue = [];
    withServer = false;
    createJob = vi.fn(() => of(CREATED));
    const routes: Route[] = [
      {
        path: '',
        component: ShellStub,
        children: [
          {
            path: 'jobs',
            children: [
              { path: '', component: JobsScreen },
              { path: ':id', component: JobScreen },
            ],
          },
          { path: 'customers', component: CustomersScreen },
        ],
      },
    ];
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
        {
          provide: JobService,
          // Read when the sheet first asks for it, so a nested `beforeEach` can switch to the real service.
          useFactory: () => (withServer ? new JobService() : { create: createJob }),
        },
        ToastService,
      ],
    });
    TestBed.overrideComponent(JobForm, {
      remove: { imports: [ChooseCustomer, VisitSheet] },
      add: { imports: [ChooseCustomerStub, VisitSheetStub] },
    });
    backend = TestBed.inject(HttpTestingController);
    // The app does this in its initial navigation, which the harness skips: the router follows browser Back.
    TestBed.inject(Router).setUpLocationChangeListener();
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
    return dialog(SHEET);
  }

  function location(): Location {
    return TestBed.inject(Location);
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

  /** The field (input or textarea) of the New job form whose label starts with `name`. */
  function field(name: string): HTMLInputElement | HTMLTextAreaElement {
    const found = [
      ...newJob().querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
    ].find(
      (candidate) => candidate.type !== 'hidden' && accessibleName(candidate).startsWith(name),
    );
    if (!found) {
      throw new Error(`No field labelled "${name}" in the New job form`);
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
      throw new Error('No Customer row in the New job form');
    }
    if (found.length > 1) {
      throw new Error(
        `More than one Customer row in the New job form: ${found.map((button) => `"${text(button).slice(0, 40)}"`).join(', ')}`,
      );
    }
    return found[0];
  }

  /** The Add job button of the bar. */
  function addJobButton(): HTMLButtonElement {
    return buttonIn(root().querySelector('app-main-nav')!, 'Add job');
  }

  /** Waits for the browser (history moves are tasks of their own) and renders. */
  async function backSettle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      harness.detectChanges();
    }
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  /** Taps Add job over `screen` (the Jobs screen by default); the sheet is lazy-loaded, so it waits for the dialog. */
  async function open(screen = '/jobs'): Promise<void> {
    await harness.navigateByUrl(screen);
    await settle();
    addJobButton().click();
    await waitFor(() => {
      harness.detectChanges();
      return findDialog(SHEET) !== null;
    }, 'the New job sheet');
    await settle();
  }

  /** The browser's state says that the sheet's history entry is the current one. */
  function onSheetEntry(): boolean {
    return (location().getState() as Record<string, unknown> | null)?.['providerSheet'] === true;
  }

  /** Taps the Customer row and chooses `customer` in the stand-in for Choose customer. */
  async function chooseCustomer(customer: ChosenCustomer): Promise<void> {
    customerRow().click();
    await settle();
    await tap(dialog('Choose customer'), customer.name);
  }

  /** Taps Add visit and returns `visit` from the stand-in for the Visit sheet. */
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

  /** The order the texts of the New job form have, by position. */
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
    it('opens on a tap on Add job as the dialog "New job" with the footer Cancel and Save, and no route change', async () => {
      await harness.navigateByUrl('/jobs');
      await settle();
      expect(findDialog(SHEET)).toBeNull();

      await open();

      expect(url()).toBe('/jobs');
      expect(findDialog(SHEET)).not.toBeNull();
      expect(hasButton(newJob(), 'Cancel')).toBe(true);
      expect(hasButton(newJob(), 'Save')).toBe(true);
    });

    it.each([
      ['Jobs', '/jobs'],
      ['Customers', '/customers'],
    ])('shows over the %s screen, which stays drawn under it', async (screen, path) => {
      await open(path);

      expect(url()).toBe(path);
      expect(text(root())).toContain(`${screen} screen`);
      expect(findDialog(SHEET)).not.toBeNull();
    });

    it('adds one history entry with the same URL, and a second tap on Add job opens nothing more', async () => {
      await harness.navigateByUrl('/jobs');
      await settle();
      const pushed = vi.spyOn(TestBed.inject(PlatformLocation), 'pushState');

      await open();
      addJobButton().click();
      await settle();

      expect(pushed).toHaveBeenCalledOnce();
      expect(location().path()).toBe('/jobs');
      expect(onSheetEntry()).toBe(true);
      expect(
        [...root().querySelectorAll('[role="dialog"]')].filter((candidate) => isShown(candidate)),
      ).toHaveLength(1);
    });

    it('has ✕ named Close', async () => {
      await open();

      expect(buttonIn(newJob(), 'Close')).toBeTruthy();
      expect(findDialog(SHEET)).not.toBeNull();
    });

    it('shows the parts in the order Customer, Address, Job description, Visits', async () => {
      await open();

      const parts = ['Customer', 'Address', 'Job description', 'Visits'].map((name) => {
        const found = [...newJob().querySelectorAll('*')].find(
          (candidate) => ownText(candidate) === name,
        );
        if (!found) {
          throw new Error(`No part titled "${name}" in the New job form`);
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
    it('follows each change of the Customer: filled, cleared for a Customer without one, filled again', async () => {
      await open();
      expect(field('Address').value).toBe('');

      await chooseCustomer(ANN);

      expect(field('Address').value).toBe(ANN.addresses[0].text);

      await chooseCustomer(BOB);

      expect(text(customerRow())).toContain(BOB.name);
      expect(field('Address').value).toBe('');

      await chooseCustomer(CARA);

      expect(text(customerRow())).toContain(CARA.name);
      expect(field('Address').value).toBe(CARA.addresses[0].text);
    });

    it("replaces an Address typed before the first Customer with that Customer's first Address", async () => {
      await open();
      await type('Address', '55 Typed St, Austin, TX');

      await chooseCustomer(ANN);

      expect(text(customerRow())).toContain(ANN.name);
      expect(field('Address').value).toBe(ANN.addresses[0].text);
    });

    it('clears an Address typed before the first Customer when that Customer has none', async () => {
      await open();
      await type('Address', '55 Typed St, Austin, TX');

      await chooseCustomer(BOB);

      expect(text(customerRow())).toContain(BOB.name);
      expect(field('Address').value).toBe('');
    });

    it('replaces an Address edited by hand when the Customer is changed, and keeps the rest of the form', async () => {
      await open();
      await chooseCustomer(ANN);
      await type('Address', '55 Typed St, Austin, TX');
      await type('Job description', 'Fix the leak');
      await addVisit(visitOf(1));

      await chooseCustomer(CARA);

      expect(field('Address').value).toBe(CARA.addresses[0].text);
      expect(field('Job description').value).toBe('Fix the leak');
      expect(text(newJob())).toContain(shownTime(visitOf(1)));
    });

    it('keeps an Address edited by hand when the same Customer is chosen again', async () => {
      await open();
      await chooseCustomer(ANN);
      await type('Address', '55 Typed St, Austin, TX');

      await chooseCustomer(ANN);

      expect(text(customerRow())).toContain(ANN.name);
      expect(field('Address').value).toBe('55 Typed St, Austin, TX');
    });

    it('fills an emptied Address when the same Customer is chosen again', async () => {
      await open();
      await chooseCustomer(ANN);
      await type('Address', '');

      await chooseCustomer(ANN);

      expect(field('Address').value).toBe(ANN.addresses[0].text);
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
      expect(findDialog(SHEET)).not.toBeNull();
    });

    it('is sent without the spaces at its ends, also at exactly 100 characters', async () => {
      const description = 'a'.repeat(100);
      await open();
      // Bob has no Address, so the request must leave it out, not send ''.
      await chooseCustomer(BOB);
      await type('Job description', `   ${description}   `);
      await addVisit(visitOf(1));
      expect(text(customerRow())).toContain(BOB.name);

      await save();

      expect(createJob).toHaveBeenCalledOnce();
      expect(createJob.mock.calls[0][0].description).toBe(description);
      expect(createJob.mock.calls[0][0].address).toBeUndefined();
    });

    it('shows "This is too long. Please shorten it." on Save for 101 characters, and sends nothing', async () => {
      await open();
      await fillValid('a'.repeat(101));

      await save();

      expect(text(newJob())).toContain(TOO_LONG);
      expect(document.activeElement).toBe(field('Job description'));
      expect(createJob).not.toHaveBeenCalled();
    });

    it('stops nothing while typing: 101 characters stay in the field until Save', async () => {
      await open();

      await type('Job description', 'a'.repeat(101));

      expect(field('Job description').value).toHaveLength(101);
      expect(text(newJob())).not.toContain(TOO_LONG);
    });
  });

  describe('Address rules', () => {
    it('sends an Address of exactly 250 characters, with its ends trimmed', async () => {
      const address = 'a'.repeat(250);
      await open();
      await fillValid();
      await type('Address', `  ${address}  `);

      await save();

      expect(createJob).toHaveBeenCalledOnce();
      expect(createJob.mock.calls[0][0].address).toBe(address);
    });

    it('shows "This is too long. Please shorten it." under an Address of 251 characters, focuses it and sends nothing', async () => {
      await open();
      await fillValid();
      await type('Address', 'a'.repeat(251));

      await save();

      const shown = text(newJob());
      expect(shown).toContain(TOO_LONG);
      expect(shown).not.toContain(CUSTOMER_REQUIRED);
      expect(shown).not.toContain(DESCRIPTION_REQUIRED);
      expect(document.activeElement).toBe(field('Address'));
      expect(field('Address').getAttribute('aria-invalid')).toBe('true');
      expect(createJob).not.toHaveBeenCalled();
    });

    it('shows the Customer Address text for a character that is not allowed, and sends nothing', async () => {
      await open();
      await fillValid();
      await type('Address', '12 Oak St @ home');

      await save();

      expect(text(newJob())).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Customer_address_invalid],
      );
      expect(document.activeElement).toBe(field('Address'));
      expect(createJob).not.toHaveBeenCalled();
    });

    it('takes the letters, digits and signs of a Customer Address, and no Address at all', async () => {
      await open();
      await fillValid();
      await type('Address', `Calle Peña 12 (rear) 1/2 - "A&B" Frank's #4!`);

      await save();

      expect(createJob).toHaveBeenCalledOnce();
      expect(createJob.mock.calls[0][0].address).toBe(
        `Calle Peña 12 (rear) 1/2 - "A&B" Frank's #4!`,
      );
    });

    it('leaves the Address out for an Address of spaces only', async () => {
      await open();
      await fillValid();
      await type('Address', '    ');

      await save();

      expect(createJob.mock.calls[0][0].address).toBeUndefined();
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
      expect(text(newJob())).toContain(formatDate(early.date ?? ''));
      expect(text(newJob())).toContain(formatDate(late.date ?? ''));
    });

    it('adds one Visit when the Add visit sheet emits twice before it goes away', async () => {
      await open();
      visitQueue.push(visitOf(1));
      await tap(newJob(), 'Add visit');

      await tap(dialog('Add visit'), 'Choose this visit twice');

      expect(findDialog('Add visit')).toBeNull();
      const shown = text(newJob());
      expect(shown.split(shownTime(visitOf(1)))).toHaveLength(2);
      expect(document.activeElement).toBe(buttonIn(newJob(), 'Add visit'));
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
      expect(findDialog(SHEET)).toBeNull();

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
      await settle();
      expect(findDialog(SHEET)).toBeNull();
      expect(text(root())).toContain('Job screen');
    });

    it('opens /jobs/{id} in place of the sheet entry, so Back returns to where Add job was tapped', async () => {
      await harness.navigateByUrl('/customers');
      await open('/customers');
      await fillValid();

      await save();
      await waitFor(() => url() === '/jobs/job-1', 'the Job screen');
      await backSettle();

      expect(onSheetEntry()).toBe(false);
      location().back();
      await waitFor(() => url() === '/customers', 'the Customers screen');
      await backSettle();

      expect(text(root())).toContain('Customers screen');
      expect(findDialog(SHEET)).toBeNull();
    });

    it('sends once on a double tap on Save, with Save busy while the request is on its way', async () => {
      const answer = new Subject<JobResponse>();
      createJob.mockReturnValueOnce(answer);
      await open();
      await fillValid();

      const button = buttonIn(newJob(), 'Save');
      button.click();
      button.click();
      await settle();

      expect(createJob).toHaveBeenCalledOnce();
      expect(buttonIn(newJob(), 'Save').disabled).toBe(true);
      expect(buttonIn(newJob(), 'Save').getAttribute('aria-busy')).toBe('true');
      expect(buttonIn(newJob(), 'Cancel').disabled).toBe(true);

      answer.next(CREATED);
      answer.complete();
      await waitFor(() => url() === '/jobs/job-1', 'the Job screen');

      expect(createJob).toHaveBeenCalledOnce();
    });

    it('shows "Couldn\'t save…" with Try again on no signal and keeps every value', async () => {
      createJob.mockReturnValueOnce(NETWORK());
      await open();
      await fillValid();

      await save();

      expect(text(newJob())).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(hasButton(newJob(), 'Try again')).toBe(true);
      expect(url()).toBe('/jobs');
      expect(onSheetEntry()).toBe(true);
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

  describe("the server's answers (the real JobService over HTTP)", () => {
    const JOBS_URL = 'http://api.test/api/jobs';

    beforeEach(() => {
      withServer = true;
    });

    function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
      return { type: 'about:blank', title: 'x', status, code, errors };
    }

    /** The one `POST /api/jobs` that is waiting: its body, and a way to answer it. */
    function sent(): {
      body: Record<string, unknown>;
      answer: (body: unknown, status: number) => void;
    } {
      const request = backend.expectOne(JOBS_URL);
      expect(request.request.method).toBe('POST');
      return {
        body: JSON.parse(request.request.body as string) as Record<string, unknown>,
        answer: (body, status) =>
          request.flush(new Blob([typeof body === 'string' ? body : JSON.stringify(body)]), {
            status,
            statusText: 'x',
          }),
      };
    }

    /** Taps Save and answers the request with `status` and `body`; waits (the client reads a Blob, which takes a task) until `handled`. */
    async function saveAnswered(
      status: number,
      body: unknown,
      handled: () => boolean,
    ): Promise<Record<string, unknown>> {
      await save();
      const request = sent();
      request.answer(body, status);
      await waitFor(() => {
        harness.detectChanges();
        return handled();
      }, 'the answer to be handled');
      await settle();
      return request.body;
    }

    /** What stays on the form after a failed Save: every value. */
    function expectValuesKept(): void {
      expect(findDialog(SHEET)).not.toBeNull();
      expect(url()).toBe('/jobs');
      expect(onSheetEntry()).toBe(true);
      expect(text(customerRow())).toContain(ANN.name);
      expect(field('Address').value).toBe(ANN.addresses[0].text);
      expect(field('Job description').value).toBe('Fix the leak');
      expect(text(newJob())).toContain(shownTime(visitOf(1)));
    }

    /** Saves, and the server answers that the Customer is gone (with `others` wrong too); waits until the form has handled it. */
    async function saveForGoneCustomer(
      others: readonly { field: string; code: string }[] = [],
    ): Promise<void> {
      await saveAnswered(
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          ...others,
          { field: 'customerId', code: ApiProblemDetailsCode.Job_customer_not_found },
        ]),
        () => findDialog(SHEET) === null || !buttonIn(newJob(), 'Save').disabled,
      );
    }

    it('sends POST /api/jobs once with the Customer id, Address, trimmed description and Visits, then opens /jobs/{id}', async () => {
      await open();
      await fillValid(' desc ');

      const body = await saveAnswered(201, CREATED, () => url() === '/jobs/job-1');

      expect(body).toEqual({
        customerId: ANN.id,
        address: ANN.addresses[0].text,
        description: 'desc',
        visits: [visitOf(1)],
      });
      await settle();
      expect(findDialog(SHEET)).toBeNull();
      expect(text(root())).toContain('Job screen');
    });

    it('leaves the Address out of the request for a Customer without one', async () => {
      await open();
      await chooseCustomer(BOB);
      await type('Job description', 'Fix the leak');
      await addVisit(visitOf(1));

      const body = await saveAnswered(201, CREATED, () => url() === '/jobs/job-1');

      expect(body).not.toHaveProperty('address');
    });

    it('shows each text under its part, focuses the first and keeps every value on a 400 with field errors', async () => {
      await open();
      await fillValid();

      await saveAnswered(
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'visits', code: ApiProblemDetailsCode.Job_too_many_visits },
          { field: 'description', code: ApiProblemDetailsCode.Job_description_too_long },
          { field: 'address', code: ApiProblemDetailsCode.Job_address_invalid },
        ]),
        () => text(newJob()).includes(ERROR_MESSAGES[ApiProblemDetailsCode.Job_too_many_visits]),
      );

      const shown = text(newJob());
      expect(shown).toContain(ERROR_MESSAGES[ApiProblemDetailsCode.Job_address_invalid]);
      expect(shown).toContain(ERROR_MESSAGES[ApiProblemDetailsCode.Job_description_too_long]);
      expect(shown).toContain(ERROR_MESSAGES[ApiProblemDetailsCode.Job_too_many_visits]);
      expect(field('Address').getAttribute('aria-invalid')).toBe('true');
      expect(field('Job description').getAttribute('aria-invalid')).toBe('true');
      // Focus goes to the first part in screen order, whatever order the server sent them in.
      expect(document.activeElement).toBe(field('Address'));
      expect(hasButton(newJob(), 'Try again')).toBe(false);
      expectValuesKept();
    });

    it('focuses Job description for errors of Job description and Visits, and its text goes when it is edited', async () => {
      const invalid = ERROR_MESSAGES[ApiProblemDetailsCode.Job_description_invalid];
      await open();
      await fillValid();

      await saveAnswered(
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'description', code: ApiProblemDetailsCode.Job_description_invalid },
          { field: 'visits', code: ApiProblemDetailsCode.Job_visits_required },
        ]),
        () => text(newJob()).includes(invalid),
      );

      expect(text(newJob())).toContain(ERROR_MESSAGES[ApiProblemDetailsCode.Job_visits_required]);
      expect(document.activeElement).toBe(field('Job description'));
      expectValuesKept();

      await type('Job description', 'Fix the leak now');

      expect(text(newJob())).not.toContain(invalid);
    });

    it('job.customer_not_found opens Choose customer with why, whatever else is wrong; another Customer comes back to every other value, and Save sends them', async () => {
      await open();
      await fillValid();

      await saveForGoneCustomer([
        { field: 'address', code: ApiProblemDetailsCode.Job_address_invalid },
      ]);

      expect(findDialog('Choose customer')).not.toBeNull();
      expect(findDialog(SHEET)).toBeNull();
      expect(text(dialog('Choose customer'))).toContain(CUSTOMER_GONE);

      await tap(dialog('Choose customer'), CARA.name);

      expect(text(newJob())).not.toContain(CUSTOMER_GONE);
      expect(text(newJob())).not.toContain(CUSTOMER_REQUIRED);
      expect(text(customerRow())).toContain(CARA.name);
      // The rule of Story 3.1: another Customer brings their own Address.
      expect(field('Address').value).toBe(CARA.addresses[0].text);
      expect(field('Job description').value).toBe('Fix the leak');
      expect(text(newJob())).toContain(shownTime(visitOf(1)));

      const body = await saveAnswered(201, CREATED, () => url() === '/jobs/job-1');
      expect(body).toEqual({
        customerId: CARA.id,
        address: CARA.addresses[0].text,
        description: 'Fix the leak',
        visits: [visitOf(1)],
      });
    });

    it('shows "Couldn\'t save…" with Try again when there is no signal, and keeps every value', async () => {
      await open();
      await fillValid();

      await save();
      backend.expectOne(JOBS_URL).error(new ProgressEvent('error'), { status: 0 });
      await waitFor(() => {
        harness.detectChanges();
        return text(newJob()).includes(SAVE_NETWORK_ERROR_MESSAGE);
      }, 'the banner');

      expect(hasButton(newJob(), 'Try again')).toBe(true);
      expectValuesKept();
    });

    it.each([
      ['a 503 with no body', 503, ''],
      ['server.unexpected', 500, problem(500, ApiProblemDetailsCode.Server_unexpected)],
    ])(
      'shows "Couldn\'t save…" with Try again on %s, and keeps every value',
      async (_, status, body) => {
        await open();
        await fillValid();

        await saveAnswered(status, body, () => text(newJob()).includes(SAVE_NETWORK_ERROR_MESSAGE));

        expect(hasButton(newJob(), 'Try again')).toBe(true);
        expectValuesKept();
      },
    );

    /*
     * Only Edit job gets a conflict or a gone Job (`toJobError` maps them for any caller): a create that ever got one
     * shows the plain banner, and asks no one to read a Job (nothing listens to `reloadRequested` here).
     */
    it.each([
      [
        'resource.changed_elsewhere',
        409,
        problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere),
      ],
      ['a bare 409', 409, ''],
      ['resource.not_found', 404, problem(404, ApiProblemDetailsCode.Resource_not_found)],
      ['a bare 404', 404, ''],
    ])(
      'shows "Something went wrong…" with no Try again or Reload on %s, and keeps every value',
      async (_, status, body) => {
        await open();
        await fillValid();

        await saveAnswered(status, body, () => text(newJob()).includes(FALLBACK_ERROR_MESSAGE));

        expect(hasButton(newJob(), 'Try again')).toBe(false);
        expect(hasButton(newJob(), 'Reload')).toBe(false);
        expect(text(newJob())).not.toContain(
          ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere],
        );
        expectValuesKept();
      },
    );

    it('sends the same request again on Try again, and opens the Job', async () => {
      await open();
      await fillValid();
      await save();
      const first = sent();
      first.answer('', 502);
      await waitFor(() => {
        harness.detectChanges();
        return hasButton(newJob(), 'Try again');
      }, 'Try again');

      buttonIn(newJob(), 'Try again').click();
      await settle();
      const again = sent();
      again.answer(CREATED, 201);
      await waitFor(() => url() === '/jobs/job-1', 'the Job screen');

      expect(again.body).toEqual(first.body);
    });

    it.each([
      [
        'a Visit code (visit.date_in_past)',
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'visits[0].date', code: ApiProblemDetailsCode.Visit_date_in_past },
        ]),
        ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_in_past],
      ],
      [
        'validation.failed with no field errors',
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed),
        ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
      ],
      [
        'a 429',
        429,
        problem(429, ApiProblemDetailsCode.Rate_limit_exceeded),
        ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
      ],
    ])(
      'shows %s as a banner with the text of the code, no Try again, and keeps every value',
      async (_, status, body, message) => {
        await open();
        await fillValid();

        await saveAnswered(status, body, () => text(newJob()).includes(message));

        expect(text(newJob())).not.toContain(SAVE_NETWORK_ERROR_MESSAGE);
        expect(hasButton(newJob(), 'Try again')).toBe(false);
        expectValuesKept();
      },
    );

    it('focuses Add visit for a visits error, and the text goes when a Visit is added', async () => {
      const required = ERROR_MESSAGES[ApiProblemDetailsCode.Job_visits_required];
      await open();
      await fillValid();

      await saveAnswered(
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'visits', code: ApiProblemDetailsCode.Job_visits_required },
        ]),
        () => text(newJob()).includes(required),
      );

      expect(document.activeElement).toBe(buttonIn(newJob(), 'Add visit'));

      await addVisit(visitOf(2));

      expect(text(newJob())).not.toContain(required);
    });

    it('removes the text of an Address server error when the Address is typed in', async () => {
      const invalid = ERROR_MESSAGES[ApiProblemDetailsCode.Job_address_invalid];
      await open();
      await fillValid();

      await saveAnswered(
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'address', code: ApiProblemDetailsCode.Job_address_invalid },
        ]),
        () => text(newJob()).includes(invalid),
      );

      await type('Address', '14 Oak St, Austin, TX');

      expect(text(newJob())).not.toContain(invalid);
    });

    it('removes the text of an Address server error when a new Customer replaces the Address', async () => {
      const invalid = ERROR_MESSAGES[ApiProblemDetailsCode.Job_address_invalid];
      await open();
      await fillValid();

      await saveAnswered(
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'address', code: ApiProblemDetailsCode.Job_address_invalid },
        ]),
        () => text(newJob()).includes(invalid),
      );
      expect(field('Address').getAttribute('aria-invalid')).toBe('true');

      await chooseCustomer(CARA);

      expect(field('Address').value).toBe(CARA.addresses[0].text);
      expect(text(newJob())).not.toContain(invalid);
      expect(field('Address').getAttribute('aria-invalid')).toBeNull();
    });

    it('closing Choose customer without a choice leaves no Customer: "Choose a customer." shows, the rest stays, Save sends nothing, and the reason is not shown again', async () => {
      await open();
      await fillValid();
      await saveForGoneCustomer();
      expect(findDialog('Choose customer')).not.toBeNull();

      await tap(dialog('Choose customer'), 'Close');

      expect(text(customerRow())).toContain(CUSTOMER_HINT);
      expect(document.activeElement).toBe(customerRow());
      expect(text(newJob())).toContain(CUSTOMER_REQUIRED);
      expect(text(newJob())).not.toContain(CUSTOMER_GONE);
      expect(field('Address').value).toBe(ANN.addresses[0].text);
      expect(field('Job description').value).toBe('Fix the leak');
      expect(text(newJob())).toContain(shownTime(visitOf(1)));

      await save();
      backend.expectNone(JOBS_URL);

      customerRow().click();
      await settle();
      expect(text(dialog('Choose customer'))).not.toContain(CUSTOMER_GONE);
    });

    it('Back closes the Choose customer that opened by itself, as its ✕ does', async () => {
      await open();
      await fillValid();
      await saveForGoneCustomer();
      expect(findDialog('Choose customer')).not.toBeNull();

      location().back();
      await backSettle();

      expect(findDialog('Choose customer')).toBeNull();
      expect(text(newJob())).toContain(CUSTOMER_REQUIRED);
      expect(onSheetEntry()).toBe(true);
    });

    it('sends the request again on Save after a banner with no Try again, and clears the banner', async () => {
      const message = ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_in_past];
      await open();
      await fillValid();
      const first = await saveAnswered(
        400,
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'visits[0].date', code: ApiProblemDetailsCode.Visit_date_in_past },
        ]),
        () => text(newJob()).includes(message),
      );

      await save();
      expect(text(newJob())).not.toContain(message);
      const again = sent();
      again.answer(CREATED, 201);
      await waitFor(() => url() === '/jobs/job-1', 'the Job screen');

      expect(again.body).toEqual(first);
    });
  });

  describe('Close', () => {
    describe.each([
      ['Jobs', '/jobs'],
      ['Customers', '/customers'],
    ])('over the %s screen', (screen, path) => {
      it.each(['Close', 'Cancel'])(
        '%s closes at once on an unchanged form and leaves the screen as it was',
        async (name) => {
          await open(path);

          await tap(newJob(), name);
          await backSettle();

          expect(url()).toBe(path);
          expect(text(root())).toContain(`${screen} screen`);
          expect(findDialog(SHEET)).toBeNull();
          expect(discardDialog(root())).toBeNull();
          expect(onSheetEntry()).toBe(false);
          expect(location().path()).toBe(path);
        },
      );

      it('closes on Esc, and the next Back leaves the screen, not a second sheet entry', async () => {
        const before = path === '/jobs' ? '/customers' : '/jobs';
        await harness.navigateByUrl(before);
        await open(path);

        newJob().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await backSettle();
        expect(findDialog(SHEET)).toBeNull();
        expect(url()).toBe(path);

        location().back();
        await waitFor(() => url() === before, 'the screen before');
        await backSettle();

        expect(url()).toBe(before);
        expect(findDialog(SHEET)).toBeNull();
      });

      it('closes on Back as ✕ does, and the screen is as it was', async () => {
        await open(path);

        location().back();
        await waitFor(() => findDialog(SHEET) === null, 'the sheet to close');
        await backSettle();

        expect(url()).toBe(path);
        expect(text(root())).toContain(`${screen} screen`);
        expect(onSheetEntry()).toBe(false);
        expect(discardDialog(root())).toBeNull();
      });
    });

    it('asks "Discard changes?" on Back with a changed form, and keeps the sheet and its history entry', async () => {
      await open();
      await type('Job description', 'Fix the leak');

      location().back();
      await backSettle();

      expect(text(discardDialog(root())!)).toContain('Discard changes?');
      expect(findDialog(SHEET)).not.toBeNull();
      expect(field('Job description').value).toBe('Fix the leak');
      expect(onSheetEntry()).toBe(true);
      expect(url()).toBe('/jobs');
    });

    it('closes the Add visit sheet on Back, with every value kept, and the next Back closes the form', async () => {
      await open();
      await type('Job description', 'Fix the leak');
      await tap(newJob(), 'Add visit');
      expect(findDialog('Add visit')).not.toBeNull();

      location().back();
      await backSettle();

      expect(findDialog('Add visit')).toBeNull();
      expect(field('Job description').value).toBe('Fix the leak');
      expect(onSheetEntry()).toBe(true);
    });

    it('closes Choose customer on Back, with the form back as it was', async () => {
      await open();
      customerRow().click();
      await settle();
      expect(findDialog('Choose customer')).not.toBeNull();

      location().back();
      await backSettle();

      expect(findDialog('Choose customer')).toBeNull();
      expect(text(customerRow())).toContain(CUSTOMER_HINT);
      expect(onSheetEntry()).toBe(true);
    });

    it('gives Choose customer and Add visit their own ✕, which brings the form back', async () => {
      await open();
      await chooseCustomer(ANN);
      customerRow().click();
      await settle();

      await tap(dialog('Choose customer'), 'Close');

      expect(findDialog('Choose customer')).toBeNull();
      expect(text(customerRow())).toContain(ANN.name);
      expect(document.activeElement).toBe(customerRow());

      await tap(newJob(), 'Add visit');
      await tap(dialog('Add visit'), 'Close');

      expect(findDialog('Add visit')).toBeNull();
      expect(findDialog(SHEET)).not.toBeNull();
      expect(buttonIn(newJob(), 'Add visit')).toBe(document.activeElement);
    });

    it('asks "Discard changes?" on a changed form', async () => {
      await open();
      await type('Job description', 'Fix the leak');

      await tap(newJob(), 'Close');

      const asking = discardDialog(root());
      expect(asking).not.toBeNull();
      expect(text(asking!)).toContain('Discard changes?');
      expect(url()).toBe('/jobs');
    });

    it('keeps every value on Keep editing', async () => {
      await open();
      await chooseCustomer(ANN);
      await type('Job description', 'Fix the leak');
      await addVisit(visitOf(1));
      await tap(newJob(), 'Cancel');

      await tap(discardDialog(root())!, 'Keep editing');

      expect(discardDialog(root())).toBeNull();
      expect(url()).toBe('/jobs');
      expect(findDialog(SHEET)).not.toBeNull();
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
      await backSettle();

      expect(url()).toBe('/jobs');
      expect(text(root())).toContain('Jobs screen');
      expect(findDialog(SHEET)).toBeNull();
      expect(onSheetEntry()).toBe(false);
      expect(createJob).not.toHaveBeenCalled();
      backend.expectNone(() => true);
    });

    it('leaves nothing after Discard: a fresh sheet is empty', async () => {
      await open();
      await chooseCustomer(ANN);
      await type('Job description', 'Fix the leak');
      await tap(newJob(), 'Close');
      await tap(discardDialog(root())!, 'Discard');
      await backSettle();

      await open();

      expect(text(customerRow())).toContain(CUSTOMER_HINT);
      expect(field('Address').value).toBe('');
      expect(field('Job description').value).toBe('');
    });
  });

  describe('reload with the sheet open', () => {
    it('shows the screen without the sheet, and Back still reaches the screen before it', async () => {
      await harness.navigateByUrl('/customers');
      await open('/jobs');
      await type('Job description', 'Fix the leak');
      expect(onSheetEntry()).toBe(true);

      // A reload starts the app again on the same history entry: the old shell is gone, and a new one starts on it.
      harness.fixture.destroy();
      const restarted = TestBed.createComponent(ShellStub);
      restarted.detectChanges();
      await waitFor(() => !onSheetEntry(), 'the new shell to step over the sheet entry');

      expect(restarted.nativeElement.querySelector('[role="dialog"]')).toBeNull();
      expect(document.querySelector('app-job-form')).toBeNull();
      expect(onSheetEntry()).toBe(false);
      expect(location().path()).toBe('/jobs');

      location().back();
      await waitFor(() => url() === '/customers', 'the screen before the sheet');

      expect(url()).toBe('/customers');
    });
  });
});
