import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Location, PlatformLocation } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Route, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES } from '../../../api/error-messages';
import {
  API_BASE_URL,
  ApiProblemDetailsCode,
  CreateJobRequest,
  CreateVisitRequest,
  JobResponse,
  JobStatus,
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
import { AddVisitSheet } from '../add-visit-sheet/add-visit-sheet';
import { ChooseCustomer } from '../choose-customer/choose-customer';
import { JobService } from '../job.service';
import { NewJobPage } from './new-job-page';

/*
 * The Add job button and the New job sheet (Design Note 3.1-T2c, sections 1 and 4). The bar tests are in
 * `main-nav.spec.ts` and `provider-shell.spec.ts`. The sheet has no route: every test opens it by a tap on Add job in a
 * small host (the bar, a router outlet and the shell's sheet host, with the real `ProviderSheetService`), over the Jobs
 * screen or over the Customers screen. Everything is found by role, accessible name and visible text only, never by
 * CSS class or a child component's tag.
 *
 * The Choose customer screen (Story 3.2) and the Add visit sheet (Story 3.3) are placeholders in 3.1-T2c, so the specs
 * stand in for them. The contract the page has with them:
 * - the page shows `<app-choose-customer (chosen)="..." (closed)="...">` and `<app-add-visit-sheet (done)="..."
 *   (closed)="...">` in place of the New job form (one sheet at a time, as the Item
 *   picker does); the page keeps every value in its signals and draws the form again when the child closes; `chosen` returns the Customer (id, name, email, phones, addresses), `done` returns one Visit;
 * - the Add visit sheet (Story 3.3) owns turning the 12-hour time the Provider sees into the 24-hour `HH:mm:ss` of the
 *   request, so the stand-in returns finished request strings (`startTime: '09:00:00'`) and no test here converts;
 * - the specs replace the two placeholders in the page's `imports` with the stand-ins (`TestBed.overrideComponent`).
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
      <button type="button" (click)="chooseTwice()">Choose this visit twice</button>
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

  /** A double tap: the sheet emits again before the page has removed it. */
  protected chooseTwice(): void {
    const visit = visitQueue.shift();
    if (!visit) {
      throw new Error('The test queued no Visit for the Add visit stand-in');
    }
    this.done.emit(visit);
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
  customer: { id: ANN.id, name: ANN.name, email: ANN.email, phone: ANN.phones[0] },
  address: ANN.addresses[0].text,
  description: 'Fix the leak',
  visits: [],
  version: 0,
};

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
        { provide: JobService, useValue: { create: createJob } },
        ToastService,
      ],
    });
    TestBed.overrideComponent(NewJobPage, {
      remove: { imports: [ChooseCustomer, AddVisitSheet] },
      add: { imports: [ChooseCustomerStub, AddVisitSheetStub] },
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
    it('keeps an Address the Provider typed when the first Customer is chosen', async () => {
      await open();
      await type('Address', '55 Typed St, Austin, TX');

      await chooseCustomer(ANN);

      expect(text(customerRow())).toContain(ANN.name);
      expect(field('Address').value).toBe('55 Typed St, Austin, TX');
    });

    it('keeps a typed Address when the first Customer has none, and a later Customer does not fill it', async () => {
      await open();
      await type('Address', '55 Typed St, Austin, TX');

      await chooseCustomer(BOB);
      await chooseCustomer(ANN);

      expect(field('Address').value).toBe('55 Typed St, Austin, TX');
    });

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
      expect(findDialog(SHEET)).not.toBeNull();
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
    it('shows no message for an Address of exactly 250 characters, with its ends trimmed', async () => {
      const address = 'a'.repeat(250);
      await open();
      await fillValid();
      await type('Address', `  ${address}  `);

      await save();

      expect(text(newJob())).not.toContain(TOO_LONG);
      expect(field('Address').getAttribute('aria-invalid')).toBeNull();
      expect(field('Address').value).toBe(address);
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
      expect(document.querySelector('app-new-job-page')).toBeNull();
      expect(onSheetEntry()).toBe(false);
      expect(location().path()).toBe('/jobs');

      location().back();
      await waitFor(() => url() === '/customers', 'the screen before the sheet');

      expect(url()).toBe('/customers');
    });
  });
});
