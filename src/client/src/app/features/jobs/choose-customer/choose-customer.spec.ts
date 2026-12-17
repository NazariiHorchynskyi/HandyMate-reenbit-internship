import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  API_BASE_URL,
  CustomerAddressLabel,
  CustomerListItemResponse,
  CustomerResponse,
} from '../../../api/generated/api-client';
import { formatPhone } from '../../../shared/formatting/phone';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ChooseCustomer, ChosenCustomer } from './choose-customer';

/*
 * The Choose customer screen and New customer from it (Design Note 3.2-T2b), tests 3.2-T2c must turn green.
 *
 * The contract is the one of 3.1-T2b (`job-form.spec.ts` on the 3.1 branch): the New Job page shows
 * `<app-choose-customer (chosen)="..." (closed)="...">` in place of its form, which stays mounted with every value
 * kept. The real form (3.1-T2c) is not built, so `NewJobHost` below plays it with the same roles, names and texts:
 * the dialog "New Job", the Customer row button, the fields "Address" and "Job description", Add visit, and Discard.
 * It applies the 3.1 Address rule itself (BUG-008): each Customer chosen that is not the one there replaces the
 * Address with its first one, or clears it.
 *
 * The server is stubbed at the HTTP level (`GET` and `POST /api/customers`), so this spec imports nothing from
 * `features/customers` and keeps working when 3.2-T2c moves that code to `shared/`. Everything on the screen is found
 * by role, accessible name and visible text only, never by CSS class or a child component's tag.
 */

const API = 'http://api.test';
const CUSTOMERS_URL = `${API}/api/customers`;

const LOAD_ERROR = "Couldn't load. Check your signal and try again.";
const NAME_REQUIRED = 'Add a customer name.';
const EMAIL_INVALID = 'Enter an email like name@example.com.';

/*
 * The active Customers in the server's A–Z order. No name holds "lin", a digit or another name; no email holds a
 * digit or any text the name searches use ("z", "jose", "orti", "dental", "lee", "mike"), so a search that also read
 * the email could not pass a name or phone test by chance.
 */
const ANA: CustomerListItemResponse = {
  id: 'id-ana',
  name: 'Ana Ruiz',
  email: 'ana.r@example.com',
  phones: ['5552345678'],
  firstAddress: '12 Oak St, Austin, TX',
};

const BROOKSIDE: CustomerListItemResponse = {
  id: 'id-brookside',
  name: 'Brookside Dental Office',
  email: 'frontdesk@brookside.example.com',
  phones: ['5550104417', '5559876543'],
  firstAddress: '400 Main St, Austin, TX',
};

/** No phone and no Address; the accents and the case are what the name search must ignore. */
const JOSE: CustomerListItemResponse = {
  id: 'id-jose',
  name: 'José Ortiz',
  email: 'jo@example.com',
  phones: [],
  firstAddress: undefined,
};

/** No phone. */
const MIKE: CustomerListItemResponse = {
  id: 'id-mike',
  name: 'Mike Lee',
  email: 'mk@example.com',
  phones: [],
  firstAddress: '9 Elm Ave, Austin, TX',
};

const ITEMS: readonly CustomerListItemResponse[] = [ANA, BROOKSIDE, JOSE, MIKE];

/** Ana Ruiz as `GET /api/customers/{id}` answers. */
const ANA_SAVED: CustomerResponse = {
  id: ANA.id,
  name: ANA.name,
  email: ANA.email,
  phones: ANA.phones,
  addresses: [
    { text: '12 Oak St, Austin, TX', label: CustomerAddressLabel.Home, otherLabel: undefined },
  ],
  onSiteContactName: undefined,
  onSiteContactPhone: undefined,
  privateNotes: undefined,
  version: 3,
  archivedAt: undefined,
  canBeDeleted: true,
};

/** The answer of `POST /api/customers` for the Customer made with New customer. */
const LIN: CustomerResponse = {
  id: 'id-lin',
  name: 'Lin Tran',
  email: 'lin.tran@example.com',
  phones: ['5550102468'],
  addresses: [
    {
      text: '1840 Cedar Hollow Rd, Springfield, IL',
      label: CustomerAddressLabel.Home,
      otherLabel: undefined,
    },
    { text: '7 Pine Ct, Springfield, IL', label: CustomerAddressLabel.Work, otherLabel: undefined },
  ],
  onSiteContactName: undefined,
  onSiteContactPhone: undefined,
  privateNotes: undefined,
  version: 0,
  archivedAt: undefined,
  canBeDeleted: true,
};

/** The Visit the host's Add visit adds. */
const VISIT_LINE = 'Dec 1, 2030, 8:00 AM – 9:00 AM';

/** Plays the New Job form of 3.1-T2c (see the comment at the top). */
@Component({
  selector: 'app-new-job-host',
  imports: [ChooseCustomer],
  template: `
    <div role="dialog" aria-labelledby="new-job-title" [hidden]="choosing()">
      <h2 id="new-job-title">New Job</h2>
      <p>Customer</p>
      <button type="button" (click)="choosing.set(true)">
        @if (customer(); as chosen) {
          <span>{{ chosen.name }}</span>
          <span>{{ chosen.email }}</span>
          @if (chosen.phones.length) {
            <span>{{ phoneOf(chosen) }}</span>
          }
        } @else {
          Choose customer
        }
      </button>
      <label for="job-address">Address</label>
      <input id="job-address" [value]="address()" (input)="address.set(valueOf($event))" />
      <label for="job-description">Job description</label>
      <input
        id="job-description"
        [value]="description()"
        (input)="description.set(valueOf($event))"
      />
      <p>Visits</p>
      @for (visit of visits(); track $index) {
        <p>{{ visit }}</p>
      }
      <button type="button" (click)="addVisit()">Add visit</button>
      <button type="button" (click)="discard()">Discard</button>
    </div>
    @if (choosing()) {
      <app-choose-customer [notice]="notice()" (chosen)="onChosen($event)" (closed)="onClosed()" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class NewJobHost {
  readonly choosing = signal(false);
  readonly notice = signal<string | null>(null);
  readonly customer = signal<ChosenCustomer | null>(null);
  readonly address = signal('');
  readonly description = signal('');
  readonly visits = signal<readonly string[]>([]);
  readonly discarded = signal(false);

  /** Every `chosen` and `closed` of Choose customer, in order. */
  readonly chosenEvents: ChosenCustomer[] = [];
  closedEvents = 0;

  protected phoneOf(customer: ChosenCustomer): string {
    return formatPhone(customer.phones[0]);
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected addVisit(): void {
    this.visits.update((visits) => [...visits, VISIT_LINE]);
  }

  /**
   * The 3.1 rule (BUG-008): a Customer that is not the one there replaces the Address with its first one, or clears it;
   * the same Customer again keeps an Address that is there and fills an empty one.
   */
  protected onChosen(customer: ChosenCustomer): void {
    this.chosenEvents.push(customer);
    if (this.customer()?.id !== customer.id || this.address().trim() === '') {
      this.address.set(customer.addresses[0]?.text ?? '');
    }
    this.customer.set(customer);
    this.choosing.set(false);
  }

  protected onClosed(): void {
    this.closedEvents++;
    this.choosing.set(false);
  }

  /** Discard sends nothing (3.1-T2b); the test checks that nothing else is sent either. */
  protected discard(): void {
    this.discarded.set(true);
  }
}

function json(body: unknown): Blob {
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

describe('ChooseCustomer', () => {
  let fixture: ComponentFixture<NewJobHost>;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        ToastService,
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NewJobHost);
    // In the document, so styles that hide an element count for `isShown`, as in a browser.
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
  });

  afterEach(() => {
    (fixture.nativeElement as HTMLElement).remove();
    backend.verify();
  });

  function host(): NewJobHost {
    return fixture.componentInstance;
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /**
   * Lets Angular, promises and the generated client's blob reading run. Not `whenStable()`: it waits for every
   * pending request, and the loading tests keep one open on purpose.
   */
  async function settle(): Promise<void> {
    for (let i = 0; i < 5; i++) {
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    fixture.detectChanges();
  }

  /** Visible text with runs of whitespace as one space. */
  function text(element: Element): string {
    return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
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

  /** The text of the shown parts of `element`. */
  function shownText(element: Element = root()): string {
    const parts: string[] = [];
    const walk = (node: Node): void => {
      if (node.nodeType === Node.TEXT_NODE) {
        parts.push(node.textContent ?? '');
      } else if (node instanceof Element && isShown(node)) {
        node.childNodes.forEach(walk);
      }
    };
    if (isShown(element)) {
      element.childNodes.forEach(walk);
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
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

  /** The accessible name: `aria-labelledby`, else `aria-label`, else the `<label>`, else the shown text. */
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
    return shownText(element);
  }

  const TAPPABLE = 'button, a[href], [role="button"], [role="link"]';

  /** The shown buttons and links of `container`. */
  function tappables(container: ParentNode = root()): HTMLElement[] {
    return [...container.querySelectorAll<HTMLElement>(TAPPABLE)].filter(isShown);
  }

  /** The shown button or link whose accessible name is `name`, or `null`. */
  function findTappable(name: string, container: ParentNode = root()): HTMLElement | null {
    return tappables(container).find((candidate) => accessibleName(candidate) === name) ?? null;
  }

  function tappable(name: string, container: ParentNode = root()): HTMLElement {
    const found = findTappable(name, container);
    if (!found) {
      throw new Error(`No button or link named "${name}" is shown`);
    }
    return found;
  }

  async function tap(name: string, container: ParentNode = root()): Promise<void> {
    tappable(name, container).click();
    await settle();
  }

  /** The shown dialog named `name`, or `null`. */
  function findDialog(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"], dialog')].find(
        (candidate) => accessibleName(candidate) === name && isShown(candidate),
      ) ?? null
    );
  }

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

  function newCustomer(): HTMLElement {
    return dialog('New customer');
  }

  /** True inside the Customer form's "On-site contact" group, which has its own Name and Phone. */
  function inOnSiteContact(element: Element): boolean {
    const group = element.closest('fieldset, [role="group"]');
    return group !== null && text(group).startsWith('On-site contact');
  }

  /**
   * The shown field (input or textarea) of `container` whose label starts with `name`, or `null`. The On-site contact
   * fields are skipped, so "Name" and "Phone" are the Customer's own.
   */
  function findField(
    name: string,
    container: ParentNode = root(),
  ): HTMLInputElement | HTMLTextAreaElement | null {
    return (
      [...container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')]
        .filter((candidate) => isShown(candidate) && !inOnSiteContact(candidate))
        .find(
          (candidate) => candidate.type !== 'hidden' && accessibleName(candidate).startsWith(name),
        ) ?? null
    );
  }

  function field(
    name: string,
    container: ParentNode = root(),
  ): HTMLInputElement | HTMLTextAreaElement {
    const found = findField(name, container);
    if (!found) {
      throw new Error(`No field labelled "${name}" is shown`);
    }
    return found;
  }

  async function typeInto(
    input: HTMLInputElement | HTMLTextAreaElement,
    value: string,
  ): Promise<void> {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function search(value: string): Promise<void> {
    await typeInto(field('Search customers'), value);
  }

  // ---- Choose customer ----

  /** The shown heading "Choose customer" (the title), or `null`. */
  function findTitle(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, [role="heading"]')].find(
        (heading) => isShown(heading) && text(heading) === 'Choose customer',
      ) ?? null
    );
  }

  /** "‹ New job": the button or link named "New job" (a "‹" written as text is allowed in the name). */
  function findBack(): HTMLElement | null {
    return (
      tappables().find(
        (candidate) => accessibleName(candidate).replace(/^‹\s*/, '') === 'New job',
      ) ?? null
    );
  }

  function back(): HTMLElement {
    const found = findBack();
    if (!found) {
      throw new Error('No "‹ New job" button is shown');
    }
    return found;
  }

  function findNewCustomerButton(): HTMLElement | null {
    return findTappable('New customer');
  }

  /** The pending `GET /api/customers` requests, taken off the queue (`match` removes them). */
  function listRequests(): TestRequest[] {
    return backend.match(
      (request) => request.method === 'GET' && request.url.split('?')[0] === CUSTOMERS_URL,
    );
  }

  /** Answers every pending `GET /api/customers` with `items` and no archived Customers. */
  async function answerList(items: readonly CustomerListItemResponse[] = ITEMS): Promise<number> {
    const requests = listRequests();
    for (const request of requests) {
      request.flush(json({ items, archivedCount: 0 }));
    }
    await settle();
    return requests.length;
  }

  /** Taps the Customer row of the New Job form. */
  async function tapCustomerRow(): Promise<void> {
    const shown = ['Choose customer', ...ITEMS.map((item) => item.name), LIN.name];
    const row = tappables(newJob()).find((candidate) =>
      shown.some((name) => text(candidate).includes(name)),
    );
    if (!row) {
      throw new Error('No Customer row in the New Job form');
    }
    row.click();
    await settle();
  }

  /** Opens Choose customer from the New Job form and answers its list with `items`. */
  async function openChooser(items: readonly CustomerListItemResponse[] = ITEMS): Promise<void> {
    await tapCustomerRow();
    await answerList(items);
  }

  /** The text of the New Job form's Customer row. */
  function customerRowText(): string {
    const row = tappables(newJob()).find(
      (candidate) => !['Add visit', 'Discard'].includes(text(candidate)),
    );
    if (!row) {
      throw new Error('No Customer row in the New Job form');
    }
    return text(row);
  }

  /** The shown row of each Customer of `ITEMS` (and Lin), in screen order: the tap target holding the name. */
  function rows(): HTMLElement[] {
    const names = [...ITEMS.map((item) => item.name), LIN.name];
    return tappables().filter((candidate) =>
      names.some((name) => shownText(candidate).includes(name)),
    );
  }

  /** The names of the shown rows, in screen order. */
  function rowNames(): string[] {
    const names = [...ITEMS.map((item) => item.name), LIN.name];
    return rows().map((row) => names.find((name) => shownText(row).includes(name)) ?? '');
  }

  function row(customer: CustomerListItemResponse): HTMLElement {
    const found = rows().filter((candidate) => shownText(candidate).includes(customer.name));
    if (found.length !== 1) {
      throw new Error(`Expected one row for "${customer.name}", found ${found.length}`);
    }
    return found[0];
  }

  async function choose(customer: CustomerListItemResponse): Promise<void> {
    row(customer).click();
    await settle();
  }

  /** The Customer that Choose customer returns for a list row. */
  function chosenOf(customer: CustomerListItemResponse): ChosenCustomer {
    return {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phones: customer.phones,
      addresses: customer.firstAddress ? [{ text: customer.firstAddress }] : [],
    };
  }

  // ---- New customer ----

  function postRequests(): TestRequest[] {
    return backend.match((request) => request.method === 'POST' && request.url === CUSTOMERS_URL);
  }

  async function openNewCustomer(): Promise<void> {
    const button = findNewCustomerButton();
    if (!button) {
      throw new Error('No "New customer" button is shown');
    }
    button.click();
    await settle();
  }

  /** Fills Name and Email of the New customer form. */
  async function fillNewCustomer(name = LIN.name, email = LIN.email): Promise<void> {
    await typeInto(field('Name', newCustomer()), name);
    await typeInto(field('Email', newCustomer()), email);
  }

  /** Taps Save in the New customer form and answers the `POST` with `answer`. */
  async function saveNewCustomer(
    answer: { body: unknown; status: number; statusText: string } = {
      body: LIN,
      status: 201,
      statusText: 'Created',
    },
  ): Promise<TestRequest> {
    await tap('Save', newCustomer());
    const requests = postRequests();
    if (requests.length !== 1) {
      throw new Error(`Expected one POST /api/customers, found ${requests.length}`);
    }
    requests[0].flush(json(answer.body), { status: answer.status, statusText: answer.statusText });
    await settle();
    return requests[0];
  }

  /** Makes Lin Tran with New customer: opens Choose customer, New customer, fills the form and saves. */
  async function createLin(): Promise<void> {
    await openChooser();
    await openNewCustomer();
    await fillNewCustomer();
    await saveNewCustomer();
  }

  describe('opened by the form because the Customer is gone (2.3-T6)', () => {
    const GONE = 'This customer is no longer available. Choose another one.';

    function banner(): HTMLElement | null {
      return root().querySelector('app-choose-customer app-banner');
    }

    function expectBanner(): void {
      expect(banner()?.textContent?.trim()).toBe(GONE);
      expect(banner()!.classList).toContain('banner-warning');
      expect(banner()!.getAttribute('role')).toBe('alert');
      expect(banner()!.querySelector('button, a')).toBeNull();
    }

    beforeEach(() => host().notice.set(GONE));

    // A check that fails while the list loads must not leave its request to the next test.
    afterEach(() => void listRequests());

    it('shows why in an amber banner above the search, with the focus on it, while the list loads and after', async () => {
      await tapCustomerRow();

      expectBanner();
      expect(document.activeElement).toBe(banner());

      expect(await answerList()).toBe(1);

      expectBanner();
      expect(
        banner()!.compareDocumentPosition(field('Search customers')) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      await search('Ana');
      expectBanner();
      expect(rowNames()).toEqual([ANA.name]);
    });

    it('keeps the banner over an empty list', async () => {
      await openChooser([]);

      expect(shownText()).toContain('No customers yet.');
      expectBanner();
    });

    it('keeps the banner over a list that failed to load, and after Try again', async () => {
      await tapCustomerRow();
      for (const request of listRequests()) {
        request.flush(json(problem(500, 'server.unexpected')), { status: 500, statusText: 'x' });
      }
      await settle();

      expect(shownText()).toContain("Couldn't load.");
      expectBanner();

      await tap('Try again');
      await answerList();
      expectBanner();
      expect(rowNames()).toHaveLength(ITEMS.length);
    });

    it('has no banner when the Provider opened it', async () => {
      host().notice.set(null);

      await openChooser();

      expect(banner()).toBeNull();
    });
  });

  describe('opening and back', () => {
    it('opens on a tap on the Customer row with "‹ New job", the title, Search customers and New customer, the form hidden', async () => {
      expect(findTitle()).toBeNull();

      await openChooser();

      expect(findBack()).not.toBeNull();
      expect(findTitle()).not.toBeNull();
      expect(findField('Search customers')).not.toBeNull();
      expect(findNewCustomerButton()).not.toBeNull();
      expect(findDialog('New Job')).toBeNull();
    });

    it('goes back on "‹ New job" with the Customer, Address, description and Visit unchanged', async () => {
      await openChooser();
      await choose(ANA);
      await typeInto(field('Address', newJob()), '55 Typed St, Austin, TX');
      await typeInto(field('Job description', newJob()), 'Fix the leak');
      await tap('Add visit', newJob());
      await openChooser();

      back().click();
      await settle();

      expect(host().closedEvents).toBe(1);
      expect(host().chosenEvents).toHaveLength(1);
      expect(findTitle()).toBeNull();
      expect(customerRowText()).toContain(ANA.name);
      expect(field('Address', newJob()).value).toBe('55 Typed St, Austin, TX');
      expect(field('Job description', newJob()).value).toBe('Fix the leak');
      expect(shownText(newJob())).toContain(VISIT_LINE);
    });

    it('goes back on "‹ New job" with every value unchanged after New customer was opened and cancelled', async () => {
      await openChooser();
      await choose(ANA);
      await typeInto(field('Address', newJob()), '55 Typed St, Austin, TX');
      await typeInto(field('Job description', newJob()), 'Fix the leak');
      await tap('Add visit', newJob());
      await openChooser();
      await openNewCustomer();
      await tap('Cancel', newCustomer());

      back().click();
      await settle();

      expect(host().closedEvents).toBe(1);
      expect(host().chosenEvents).toHaveLength(1);
      expect(customerRowText()).toContain(ANA.name);
      expect(field('Address', newJob()).value).toBe('55 Typed St, Austin, TX');
      expect(field('Job description', newJob()).value).toBe('Fix the leak');
      expect(shownText(newJob())).toContain(VISIT_LINE);
      expect(postRequests()).toEqual([]);
    });
  });

  describe('loading and error', () => {
    it('shows skeleton rows while the list loads', async () => {
      await tapCustomerRow();
      await new Promise((resolve) => setTimeout(resolve, SKELETON_DELAY_MS + 50));
      await settle();

      // Placeholder rows hidden from screen readers inside a busy region: more than an empty wrapper.
      const busy = [...root().querySelectorAll('[aria-busy="true"]')].filter(isShown);
      const placeholders = busy.flatMap((region) => [
        ...region.querySelectorAll('[aria-hidden="true"], [aria-hidden="true"] *'),
      ]);
      expect(busy.length).toBeGreaterThan(0);
      expect(placeholders.length).toBeGreaterThan(1);
      expect(findTitle()).not.toBeNull();
      expect(rowNames()).toEqual([]);

      expect(await answerList()).toBe(1);
      expect(rowNames()).toEqual(ITEMS.map((item) => item.name));
    });

    it('shows the load error with Try again on no signal and on a server error, and Try again asks again and shows the rows', async () => {
      await tapCustomerRow();
      const first = listRequests();
      expect(first).toHaveLength(1);
      first[0].error(new ProgressEvent('error'));
      await settle();

      expect(shownText()).toContain(LOAD_ERROR);
      // The centred message of `LoadError`, not the banner: the text alone cannot tell them apart.
      expect(root().querySelector('app-load-error')).not.toBeNull();
      expect(root().querySelector('app-banner')).toBeNull();
      expect(rowNames()).toEqual([]);

      await tap('Try again');
      const second = listRequests();
      expect(second).toHaveLength(1);
      second[0].flush(json(problem(500, 'server.unexpected')), {
        status: 500,
        statusText: 'Internal Server Error',
      });
      await settle();

      expect(shownText()).toContain(LOAD_ERROR);

      await tap('Try again');

      expect(await answerList()).toBe(1);
      expect(shownText()).not.toContain(LOAD_ERROR);
      expect(rowNames()).toEqual(ITEMS.map((item) => item.name));
    });
  });

  describe('list and rows', () => {
    it("shows the rows in the server's order, from one request that never asks for archived Customers", async () => {
      await tapCustomerRow();
      const requests = listRequests();

      expect(requests).toHaveLength(1);
      expect(requests[0].request.url).not.toMatch(/archived=true/);
      requests[0].flush(json({ items: ITEMS, archivedCount: 0 }));
      await settle();

      expect(rowNames()).toEqual(['Ana Ruiz', 'Brookside Dental Office', 'José Ortiz', 'Mike Lee']);
    });

    it('shows the name, the email and the phone as (555) 234-5678 in a row', async () => {
      await openChooser();

      const shown = shownText(row(ANA));
      expect(shown).toContain(ANA.name);
      expect(shown).toContain(ANA.email);
      expect(shown).toContain('(555) 234-5678');
      expect(shown).not.toContain('5552345678');
    });

    it('shows no phone line for a Customer without a phone', async () => {
      await openChooser();

      const shown = shownText(row(MIKE));
      expect(shown).toContain(MIKE.name);
      expect(shown).toContain(MIKE.email);
      expect(shown).not.toMatch(/\(\d{3}\) \d{3}-\d{4}/);
      // The row is name, email and phone only (3.2-T2a): no Address in place of the phone.
      expect(shown).not.toContain(MIKE.firstAddress);
    });

    it('makes each row one tap target with the name, the email and the phone, and nothing else to tap inside', async () => {
      await openChooser();

      for (const customer of ITEMS) {
        const target = row(customer);
        const shown = shownText(target);
        expect(shown).toContain(customer.name);
        expect(shown).toContain(customer.email);
        if (customer.phones.length) {
          expect(shown).toContain(formatPhone(customer.phones[0]));
        }
        expect(target.querySelectorAll(TAPPABLE)).toHaveLength(0);
        const holdingEmail = tappables().filter((candidate) =>
          shownText(candidate).includes(customer.email),
        );
        expect(holdingEmail).toEqual([target]);
      }
    });
  });

  describe('choosing', () => {
    it('returns to the New Job form with the Customer chosen: name, email and phone in the Customer row', async () => {
      await openChooser();

      await choose(ANA);

      expect(host().chosenEvents).toHaveLength(1);
      expect(host().chosenEvents[0]).toMatchObject(chosenOf(ANA));
      expect(findTitle()).toBeNull();
      const shown = customerRowText();
      expect(shown).toContain(ANA.name);
      expect(shown).toContain(ANA.email);
      expect(shown).toContain('(555) 234-5678');
    });

    it('fills the Address on the first choice', async () => {
      await openChooser();

      await choose(BROOKSIDE);

      expect(host().chosenEvents[0]?.addresses[0]?.text).toBe(BROOKSIDE.firstAddress);
      expect(field('Address', newJob()).value).toBe(BROOKSIDE.firstAddress);
    });

    it('replaces the Customer and the Address on a second choice', async () => {
      await openChooser();
      await choose(ANA);

      await openChooser();
      await choose(MIKE);

      expect(host().chosenEvents).toHaveLength(2);
      // Mike has an Address of his own, so it replaces Ana's (BUG-008).
      expect(host().chosenEvents[1]).toMatchObject(chosenOf(MIKE));
      expect(host().chosenEvents[1].addresses[0]?.text).toBe(MIKE.firstAddress);
      expect(customerRowText()).toContain(MIKE.name);
      expect(customerRowText()).not.toContain(ANA.name);
      expect(field('Address', newJob()).value).toBe(MIKE.firstAddress);
    });
  });

  describe('search', () => {
    it('filters the list at once on one typed character', async () => {
      await openChooser();

      await search('z');

      expect(rowNames()).toEqual([ANA.name, JOSE.name]);
    });

    it('finds a Customer by a part of the name, ignoring case and accents', async () => {
      await openChooser();

      await search('jose');
      expect(rowNames()).toEqual([JOSE.name]);

      await search('ORTÍ');
      expect(rowNames()).toEqual([JOSE.name]);

      await search('dental');
      expect(rowNames()).toEqual([BROOKSIDE.name]);
    });

    it('finds a Customer by phone digits whatever the formatting', async () => {
      await openChooser();

      await search('234-56');
      expect(rowNames()).toEqual([ANA.name]);

      await search('(555) 234');
      expect(rowNames()).toEqual([ANA.name]);

      await search('(555) 010');
      expect(rowNames()).toEqual([BROOKSIDE.name]);

      await search('555 987 6543');
      expect(rowNames()).toEqual([BROOKSIDE.name]);
      expect(shownText(row(BROOKSIDE))).toContain('(555) 987-6543');
    });

    it('finds a Customer without a phone by the name', async () => {
      await openChooser();

      await search('lee');

      expect(rowNames()).toEqual([MIKE.name]);
    });

    it('finds nobody by a part of an email', async () => {
      await openChooser();

      await search('frontdesk');

      expect(rowNames()).toEqual([]);
      expect(shownText()).toContain("No one called 'frontdesk'.");
    });

    it('shows every Customer again when the Search field is cleared', async () => {
      await openChooser();
      await search('mike');
      expect(rowNames()).toEqual([MIKE.name]);

      await search('');

      expect(rowNames()).toEqual(ITEMS.map((item) => item.name));
      expect(listRequests()).toEqual([]);
    });

    it('shows the Clear search button only with text; a tap empties the field, shows every Customer and focuses the field (BUG-015)', async () => {
      await openChooser();
      expect(findTappable('Clear search')).toBeNull();

      await search('mike');
      expect(rowNames()).toEqual([MIKE.name]);

      await tap('Clear search');

      expect(field('Search customers').value).toBe('');
      expect(rowNames()).toEqual(ITEMS.map((item) => item.name));
      expect(document.activeElement).toBe(field('Search customers'));
      expect(findTappable('Clear search')).toBeNull();
      expect(listRequests()).toEqual([]);
    });
  });

  describe('empty and no findings', () => {
    it('with no Customers shows no Search field, "No customers yet.", "Add your first customer." and New customer', async () => {
      await openChooser([]);

      expect(findTitle()).not.toBeNull();
      expect(findField('Search customers')).toBeNull();
      const shown = shownText();
      expect(shown).toContain('No customers yet.');
      expect(shown).toContain('Add your first customer.');
      const button = findNewCustomerButton();
      expect(button).not.toBeNull();
      expect(button!.textContent).not.toContain('+');
      expect(button!.querySelector('svg, img')).toBeNull();
    });

    it('with all Customers archived shows no Search field, "All your customers are archived." and New customer', async () => {
      await tapCustomerRow();
      const requests = listRequests();
      expect(requests).toHaveLength(1);
      requests[0].flush(json({ items: [], archivedCount: 3 }));
      await settle();

      expect(findTitle()).not.toBeNull();
      expect(findField('Search customers')).toBeNull();
      const shown = shownText();
      expect(shown).toContain('All your customers are archived.');
      expect(shown).not.toContain('No customers yet');
      expect(shown).not.toContain('Add your first customer.');
      expect(findNewCustomerButton()).not.toBeNull();
    });

    it('with "Lin" and no match keeps "Lin", says no one is called that and offers the button to add Lin without a "+", with New customer', async () => {
      await openChooser();

      await search('Lin');

      expect(field('Search customers').value).toBe('Lin');
      const shown = shownText();
      expect(shown).toContain("No one called 'Lin'.");
      expect(shown).not.toContain('Check the spelling');
      const line = root().querySelector('app-no-match')!;
      expect(line.querySelector('h3')?.textContent?.trim()).toBe("No one called 'Lin'.");
      const add = findTappable("Add 'Lin' as a new customer");
      expect(line.contains(add)).toBe(true);
      expect(add).not.toBeNull();
      expect(add!.textContent).not.toContain('+');
      expect(add!.querySelector('svg, img')).toBeNull();
      expect(rowNames()).toEqual([]);
      expect(findNewCustomerButton()).not.toBeNull();
    });
  });

  describe('New customer', () => {
    it('has no "+" and is shown with the list, a search and no findings', async () => {
      await openChooser();

      for (const value of ['', 'ana', 'Lin']) {
        await search(value);
        const button = findNewCustomerButton();
        expect(button, `New customer with the search "${value}"`).not.toBeNull();
        expect(button!.textContent).not.toContain('+');
        expect(button!.querySelector('svg, img')).toBeNull();
      }
    });

    it('opens the Customer form with an empty Name when the Search field is empty', async () => {
      await openChooser();

      await openNewCustomer();

      expect(field('Name', newCustomer()).value).toBe('');
    });

    it('opens an empty Name with New customer even with the search text "Lin"', async () => {
      await openChooser();
      await search('Lin');

      await openNewCustomer();

      expect(field('Name', newCustomer()).value).toBe('');
    });

    it('starts the Name with "Lin" from the button to add Lin, which can be changed', async () => {
      await openChooser();
      await search('Lin');

      await tap("Add 'Lin' as a new customer");

      const name = field('Name', newCustomer());
      expect(name.value).toBe('Lin');
      await typeInto(name, 'Lin Tran');
      expect(field('Name', newCustomer()).value).toBe('Lin Tran');
    });

    it('shows the Name and Email errors on an empty form and sends nothing', async () => {
      await openChooser();
      await openNewCustomer();

      await tap('Save', newCustomer());

      const shown = shownText(newCustomer());
      expect(shown).toContain(NAME_REQUIRED);
      expect(shown).toContain(EMAIL_INVALID);
      expect(postRequests()).toEqual([]);
      expect(host().chosenEvents).toEqual([]);
    });

    it('has no "Save to Customers" option', async () => {
      await openChooser();

      await openNewCustomer();

      const form = newCustomer();
      expect(field('Email', form)).toBeTruthy();
      expect(shownText(form)).not.toMatch(/save to customers/i);
      expect(
        [
          ...form.querySelectorAll('input[type="checkbox"], [role="checkbox"], [role="switch"]'),
        ].filter(isShown),
      ).toEqual([]);
    });

    it('sends POST /api/customers on Save and returns to the New Job form with the new Customer and its first Address', async () => {
      await openChooser();
      await openNewCustomer();
      await fillNewCustomer();

      const sent = await saveNewCustomer();

      expect(sent.request.body).toBeTruthy();
      const body = JSON.parse(String(sent.request.body)) as Record<string, unknown>;
      expect(body['name']).toBe(LIN.name);
      expect(body['email']).toBe(LIN.email);
      expect(host().chosenEvents).toHaveLength(1);
      expect(host().chosenEvents[0]).toMatchObject({
        id: LIN.id,
        name: LIN.name,
        email: LIN.email,
        phones: LIN.phones,
      });
      expect(host().chosenEvents[0].addresses[0]?.text).toBe(LIN.addresses[0].text);
      expect(findDialog('New customer')).toBeNull();
      expect(findTitle()).toBeNull();
      expect(customerRowText()).toContain(LIN.name);
      expect(customerRowText()).toContain(LIN.email);
      expect(field('Address', newJob()).value).toBe(LIN.addresses[0].text);
    });

    it('goes back to Choose customer on Cancel and on Escape, sends nothing and keeps the search text', async () => {
      await openChooser();
      await search('Lin');

      for (const close of ['Cancel', 'Escape']) {
        await openNewCustomer();
        if (close === 'Cancel') {
          await tap('Cancel', newCustomer());
        } else {
          newCustomer().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
          );
          await settle();
        }

        expect(findDialog('New customer'), close).toBeNull();
        expect(findTitle(), close).not.toBeNull();
        expect(field('Search customers').value, close).toBe('Lin');
        expect(shownText(), close).toContain("No one called 'Lin'.");
      }
      expect(postRequests()).toEqual([]);
      expect(host().chosenEvents).toEqual([]);
      expect(host().closedEvents).toBe(0);
    });

    it('sends no Job, delete or archive request when the New Job form is discarded after a Customer was made here', async () => {
      await createLin();
      expect(customerRowText()).toContain(LIN.name);

      await tap('Discard', newJob());

      expect(host().discarded()).toBe(true);
      backend.expectNone((request) => request.url.includes('/api/jobs'));
      backend.expectNone((request) => request.method !== 'GET');
    });

    it('shows no toast after Save: the chosen Customer on the New Job form shows it was saved', async () => {
      await createLin();

      expect(customerRowText()).toContain(LIN.name);
      expect(TestBed.inject(ToastService).toast()).toBeNull();
    });

    it('saves a new Customer with "Save anyway" in the duplicate phone banner: a second POST with saveAnyway, chosen and no toast', async () => {
      await openChooser();
      await openNewCustomer();
      await fillNewCustomer();
      await typeInto(field('Phone', newCustomer()), '(555) 234-5678');
      const first = await saveNewCustomer({
        body: problem(409, 'customer.duplicate_phone', {
          duplicate: { id: ANA.id, name: ANA.name },
        }),
        status: 409,
        statusText: 'Conflict',
      });
      expect(JSON.parse(String(first.request.body))['saveAnyway']).toBeUndefined();

      await tap('Save anyway', newCustomer());
      const second = postRequests();
      expect(second).toHaveLength(1);
      const body = JSON.parse(String(second[0].request.body)) as Record<string, unknown>;
      expect(body['saveAnyway']).toBe(true);
      expect(body['name']).toBe(LIN.name);
      expect(body['phones']).toEqual(['5552345678']);
      second[0].flush(json(LIN), { status: 201, statusText: 'Created' });
      await settle();

      expect(host().chosenEvents).toHaveLength(1);
      expect(host().chosenEvents[0]).toMatchObject({
        id: LIN.id,
        name: LIN.name,
        email: LIN.email,
      });
      expect(findDialog('New customer')).toBeNull();
      expect(customerRowText()).toContain(LIN.name);
      expect(TestBed.inject(ToastService).toast()).toBeNull();
    });

    it('chooses the existing Customer with "Choose {name}" in the duplicate phone banner, with no second POST', async () => {
      await openChooser();
      await openNewCustomer();
      await fillNewCustomer();
      await typeInto(field('Phone', newCustomer()), '(555) 234-5678');

      await saveNewCustomer({
        body: problem(409, 'customer.duplicate_phone', {
          duplicate: { id: ANA.id, name: ANA.name },
        }),
        status: 409,
        statusText: 'Conflict',
      });

      expect(findTappable('Save anyway', newCustomer())).not.toBeNull();
      expect(findTappable('Open existing customer', newCustomer())).toBeNull();

      await tap(`Choose ${ANA.name}`, newCustomer());
      // The 409 carries only the id and name: the build may take the rest from the list or read the Customer.
      for (const request of backend.match(
        (pending) => pending.method === 'GET' && pending.url === `${CUSTOMERS_URL}/${ANA.id}`,
      )) {
        request.flush(json(ANA_SAVED));
      }
      await settle();

      expect(postRequests()).toEqual([]);
      expect(host().chosenEvents).toHaveLength(1);
      expect(host().chosenEvents[0]).toMatchObject(chosenOf(ANA));
      expect(findDialog('New customer')).toBeNull();
      expect(customerRowText()).toContain(ANA.name);
      expect(customerRowText()).toContain(ANA.email);
    });
  });
});
