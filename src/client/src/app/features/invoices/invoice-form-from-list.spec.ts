import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, Route, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  InvoiceResponse,
  JobListResponse,
  LineItemRequest,
  ProviderProfileResponse,
  SwaggerException,
} from '../../api/generated/api-client';
import { CurrentUserService } from '../../auth/current-user.service';
import { PROVIDER_ROUTES } from '../../layout/provider-shell/provider-routes';
import { DocumentDraftService } from '../../shared/documents/document-draft.service';
import { DocumentFormService } from '../../shared/documents/document-form.service';
import { DocumentSheet } from '../../shared/documents/document-sheet/document-sheet';
import {
  DOCUMENT_LOAD_ERROR_MESSAGE,
  DocumentLineItem,
} from '../../shared/documents/document-views';
import {
  CATALOG_ITEMS,
  ITEMS,
  LINE_ITEMS,
  ME,
  OtherScreen,
  TAX_LINE,
  accessibleName,
  companyProfile,
  controlsNamed,
  estimateJob,
  inOrder,
  isInactive,
  savedInvoice,
  text,
} from '../../shared/documents/documents.testing';
import { returnStateOf } from '../../shared/history/return-target';
import { CatalogItemService } from '../../shared/items/catalog-item.service';
import { JobListService } from '../../shared/jobs/job-list.service';
import { ToastKind, ToastService } from '../../shared/ui/toast/toast.service';
import { jobListItem, jobListVisit } from '../jobs/jobs.testing';
import { InvoicesHost, headerBack, headerTitle } from './invoices.testing';

/*
 * The new Invoice form opened from the Invoices list (Design Note 5.6-T1, data flow 2 to 8, the table of section 1: one
 * test for each row; layouts `layouts/invoice-from-list/` as in 4.14, with "invoice" for "estimate") at
 * `/more/estimates-and-invoices/new-invoice`, with the app's own route entry, the real screen header and Choose job.
 * The list and Tax & Time zone are stand-ins. The server is stubbed at `DocumentFormService` (profile, createInvoice),
 * `JobListService` (the Jobs list) and `/api/me` at a `CurrentUserService` stub. Line items come through the document
 * sheet's `items` model, as in the Invoice form's own spec. Found by role, accessible name and visible text.
 */

const LIST_URL = '/more/estimates-and-invoices';
const INVOICES_LIST_URL = `${LIST_URL}?tab=invoices`;
const ORIGIN_URL = `${LIST_URL}?q=duct&tab=invoices`;
const FORM_URL = '/more/estimates-and-invoices/new-invoice';
const SETTINGS_URL = '/more/tax-and-time-zone';
const CUSTOMER_TEXT = "Customer's data appears after Job is chosen.";
const TAKEN_TOAST = "That job can't take an invoice any more. Choose another job.";
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";
const POP_UP_TEXT = "This invoice has taxable items, but your tax rate isn't set up yet.";

const DUCTS = jobListItem('Duct cleaning, upstairs unit', {
  id: 'j-ducts',
  customerName: 'Dana Pryor',
  address: '14 Oak St, Austin, TX 78701',
  customerPhones: ['5125550187', '5125550111'],
  nextVisit: jobListVisit('2026-12-01', 'Clean the ducts'),
});
const DECK = jobListItem('Deck board repair', {
  id: 'j-deck',
  customerName: 'Owen Talbot',
  address: '3 Mill Rd, Pflugerville, TX 78660',
});
const WITH_ESTIMATE = jobListItem('Kitchen faucet replacement', {
  id: 'j-estimate',
  hasEstimate: true,
});
const WITH_INVOICE = jobListItem('Porch light repair', { id: 'j-invoice', hasInvoice: true });

type CreateInvoice = (
  jobId: string,
  items: readonly LineItemRequest[],
) => Observable<InvoiceResponse>;

/** The Invoices list's route lets the router in (a guard that says no stands for a navigation that does not happen). */
let listOpens: boolean;

function jobsAnswer(
  items = [DUCTS, WITH_ESTIMATE, WITH_INVOICE, DECK],
): Observable<JobListResponse> {
  return of({ today: '2026-11-30', items: [...items] });
}

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function problem(status: number, code: ApiProblemDetailsCode, jobIdCode?: ApiFieldErrorCode) {
  return {
    type: 't',
    title: 'x',
    status,
    code,
    errors: jobIdCode ? [{ field: 'jobId', code: jobIdCode }] : undefined,
  };
}

function refusedOnItems(code: string): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'items', code }],
  };
}

describe('DocumentFormPage from the Invoices list', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let createInvoice: ReturnType<typeof vi.fn<CreateInvoice>>;
  let createEstimate: ReturnType<typeof vi.fn>;
  let readJob: ReturnType<typeof vi.fn>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let readJobs: ReturnType<typeof vi.fn<() => Observable<JobListResponse>>>;

  const formRoute = PROVIDER_ROUTES.find((route) => route.path === FORM_URL.slice(1)) as Route;

  beforeEach(async () => {
    listOpens = true;
    createInvoice = vi.fn(() => of(savedInvoice()));
    createEstimate = vi.fn();
    readJob = vi.fn();
    readProfile = vi.fn(() => of(companyProfile()));
    readJobs = vi.fn(() => jobsAnswer());
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: InvoicesHost,
            children: [
              formRoute,
              {
                path: LIST_URL.slice(1),
                title: 'Estimates & Invoices',
                component: OtherScreen,
                canActivate: [() => listOpens],
              },
              { path: SETTINGS_URL.slice(1), title: 'Tax & Time zone', component: OtherScreen },
            ],
          },
        ]),
        {
          provide: DocumentFormService,
          useValue: {
            create: createEstimate,
            createInvoice,
            job: readJob,
            profile: readProfile,
            get: vi.fn(),
          },
        },
        { provide: JobListService, useValue: { list: readJobs } },
        {
          provide: CatalogItemService,
          useValue: { list: () => of([...CATALOG_ITEMS]), create: vi.fn(), update: vi.fn() },
        },
        {
          provide: CurrentUserService,
          useValue: {
            user: signal(ME).asReadonly(),
            loaded: signal(true).asReadonly(),
            timeZoneId: signal(ME.timeZoneId).asReadonly(),
            reload: () => Promise.resolve(),
          },
        },
      ],
    });
    location = TestBed.inject(Location) as SpyLocation;
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  function host() {
    return harness.fixture.debugElement.query(By.directive(InvoicesHost));
  }

  function toast(): string | undefined {
    return host().injector.get(ToastService).toast()?.message;
  }

  /** The kind of the toast on screen, which sets its icon (BUG-066). */
  function toastKind(): ToastKind | undefined {
    return host().injector.get(ToastService).toast()?.kind;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** Opens the list, then the form over it as Add invoice does, with "Invoices" back to the list, its tab and search. */
  async function openForm(): Promise<void> {
    await harness.navigateByUrl(ORIGIN_URL);
    await settle();
    await TestBed.inject(Router).navigateByUrl(FORM_URL, {
      state: returnStateOf({ label: 'Invoices', url: ORIGIN_URL }),
    });
    await settle();
  }

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  /** The Job field: the button named by "Job" and what it shows. */
  function jobField(): HTMLButtonElement | null {
    return (
      [...root().querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
        /^Job\b/.test(accessibleName(candidate)),
      ) ?? null
    );
  }

  function save(): HTMLElement {
    const found = button('Save');
    expect(found, 'Save').not.toBeNull();
    return found!;
  }

  function chooseJob(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        (candidate) => accessibleName(candidate) === 'Choose job',
      ) ?? null
    );
  }

  function jobCard(title: string): HTMLButtonElement | undefined {
    return [...(chooseJob()?.querySelectorAll<HTMLButtonElement>('li button') ?? [])].find((card) =>
      text(card).startsWith(title),
    );
  }

  /** Opens Choose job from the Job field and taps the card of `title`. */
  async function choose(title: string): Promise<void> {
    await tap(jobField(), 'the Job field');
    await tap(jobCard(title), title);
  }

  function dialogNamed(name: string, role = 'alertdialog'): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>(`[role="${role}"]`)].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  function discardDialog(): HTMLElement | null {
    return dialogNamed('Discard changes?');
  }

  async function giveItems(items: readonly DocumentLineItem[] = LINE_ITEMS): Promise<void> {
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(sheet, 'the document sheet on the form').not.toBeNull();
    (sheet.componentInstance as DocumentSheet).items.set(items);
    await settle();
  }

  function itemNames(): string[] {
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    return (sheet.componentInstance as DocumentSheet).items().map((item) => item.name);
  }

  function routeData(): Record<string, unknown> {
    let route: ActivatedRouteSnapshot = TestBed.inject(Router).routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.data;
  }

  /** The For card, found by its heading. */
  function forCard(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('app-document-sheet section')].find(
        (section) => accessibleName(section) === 'For',
      ) ?? null
    );
  }

  describe('opening', () => {
    it('shows "‹ Invoices", the title "New invoice" and no bell, on a full-screen route of the Invoice kind (mode, route and origin)', async () => {
      await openForm();

      expect(headerTitle(root())).toBe('New invoice');
      expect(TestBed.inject(Title).getTitle()).toBe('New invoice');
      expect(headerBack(root(), 'Invoices'), '‹ Invoices').not.toBeNull();
      expect(headerBack(root(), 'Estimates'), 'not ‹ Estimates').toBeNull();
      expect(controlsNamed(root(), 'Notifications')).toHaveLength(0);
      expect(routeData()).toMatchObject({ fullScreen: true, fromList: true, kind: 'invoice' });
    });

    it('reads only the profile when it opens, not the Jobs and not a Job', async () => {
      await openForm();

      expect(readProfile).toHaveBeenCalledOnce();
      expect(readJob).not.toHaveBeenCalled();
      expect(readJobs).not.toHaveBeenCalled();
    });

    it('shows the Invoice words (kind): "Invoice", "Number and date after Save · Due on receipt", never "Estimate"', async () => {
      await openForm();

      const whole = text(root());
      expect(whole).toContain('Number and date after Save · Due on receipt');
      expect(inOrder(whole, ['Green Lawn Care', 'Invoice', 'Number and date after Save'])).toBe(
        true,
      );
      expect(whole).not.toContain('Estimate');
    });

    it('shows "Job *" with "Choose job" above the sheet, the For card text, no title, $0.00 and Save inactive (the Job field, the For card, the empty For text)', async () => {
      await openForm();

      const field = jobField();
      expect(field, 'the Job field').not.toBeNull();
      expect(accessibleName(field!)).toMatch(/^Job\b.*, required Choose job$/);
      expect(field!.getAttribute('aria-haspopup')).toBe('dialog');
      const whole = text(root());
      const order = [
        'Job',
        'Choose job',
        'Green Lawn Care',
        'Number and date after Save',
        'For',
        CUSTOMER_TEXT,
        'Items',
        'Choose items',
        'Subtotal',
        'Total',
        'Cancel',
        'Save',
      ];
      expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
        true,
      );
      expect(whole).toMatch(/Subtotal\s*\$0\.00/);
      expect(whole).not.toMatch(TAX_LINE);
      expect(isInactive(save())).toBe(true);
    });

    it('with no return target, "‹ Invoices" goes to the Invoices tab of the list (origin and header back)', async () => {
      await harness.navigateByUrl(FORM_URL);
      await settle();

      expect(headerBack(root(), 'Invoices'), '‹ Invoices').not.toBeNull();
      await tap(headerBack(root(), 'Invoices'), '‹ Invoices');
      await settleAfterBack();

      expect(url()).toBe(INVOICES_LIST_URL);
    });

    it('the limit text of Choose items at 20 rows is the Invoice one (row limit text)', async () => {
      await openForm();

      await giveItems(
        Array.from({ length: 20 }, (_, index) => ({ ...LINE_ITEMS[0], id: `r-${index}` })),
      );

      expect(text(root())).toContain('An invoice can have up to 20 items.');
      expect(text(root())).not.toContain('An estimate can have up to 20 items.');
    });
  });

  describe('Choose job', () => {
    it('opens over the form from the Job field, reading the Jobs on each opening, with only the Jobs that take an Invoice', async () => {
      await openForm();

      await tap(jobField(), 'the Job field');

      expect(chooseJob(), 'Choose job').not.toBeNull();
      expect(readJobs).toHaveBeenCalledOnce();
      expect(jobCard('Duct cleaning, upstairs unit')).toBeTruthy();
      expect(jobCard('Deck board repair')).toBeTruthy();
      expect(jobCard('Kitchen faucet replacement'), 'has an Estimate').toBeUndefined();
      expect(jobCard('Porch light repair'), 'has an Invoice').toBeUndefined();
      expect(url()).toBe(FORM_URL);

      await tap(button('Close'), '✕');
      await tap(jobField(), 'the Job field');

      expect(readJobs).toHaveBeenCalledTimes(2);
    });

    it('a tap on a card closes the sheet and fills the Job field, the title and the For card from the list item', async () => {
      await openForm();

      await choose('Duct cleaning, upstairs unit');

      expect(chooseJob()).toBeNull();
      expect(accessibleName(jobField()!)).toMatch(/^Job\b.*Duct cleaning, upstairs unit$/);
      expect(text(forCard()!)).not.toContain(CUSTOMER_TEXT);
      const whole = text(root());
      const order = [
        'Number and date after Save',
        'Duct cleaning, upstairs unit',
        'For',
        'Dana Pryor',
        '14 Oak St, Austin, TX 78701',
        '(512) 555-0187',
      ];
      expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
        true,
      );
      expect(whole).not.toContain('(512) 555-0111');
      expect(readJob).not.toHaveBeenCalled();
    });

    it('choosing again replaces the Job and keeps the Line items', async () => {
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await choose('Deck board repair');

      expect(accessibleName(jobField()!)).toMatch(/Deck board repair$/);
      expect(text(forCard()!)).toContain('Owen Talbot');
      expect(text(forCard()!)).not.toContain('Dana Pryor');
      expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
    });

    it('✕ closes it with nothing changed', async () => {
      await openForm();
      await tap(jobField(), 'the Job field');

      await tap(button('Close'), '✕');

      expect(chooseJob()).toBeNull();
      expect(accessibleName(jobField()!)).toMatch(/Choose job$/);
      expect(text(forCard()!)).toContain(CUSTOMER_TEXT);
    });

    it('Back closes it and keeps the form; the next Back returns to the list', async () => {
      await openForm();
      await tap(jobField(), 'the Job field');

      location.back();
      await settleAfterBack();

      expect(chooseJob()).toBeNull();
      expect(url()).toBe(FORM_URL);
      expect(discardDialog()).toBeNull();

      location.back();
      await settleAfterBack();

      expect(url()).toBe(ORIGIN_URL);
    });
  });

  describe('Save', () => {
    it('is inactive with items and no Job, and with a Job and no items; active with both', async () => {
      await openForm();
      await giveItems();
      expect(isInactive(save()), 'items, no Job').toBe(true);

      await giveItems([]);
      await choose('Duct cleaning, upstairs unit');
      expect(isInactive(save()), 'a Job, no items').toBe(true);

      await giveItems();
      expect(isInactive(save()), 'both').toBe(false);
    });

    it('sends the Line items to createInvoice for the chosen Job once, never create, and goes back to the Invoices list with its tab and search', async () => {
      const answer = new Subject<InvoiceResponse>();
      createInvoice.mockReturnValue(answer);
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await tap(save(), 'Save');
      await tap(save(), 'Save again');

      expect(createInvoice).toHaveBeenCalledOnce();
      expect(createInvoice).toHaveBeenCalledWith('j-ducts', ITEMS);
      expect(createEstimate).not.toHaveBeenCalled();

      answer.next(savedInvoice());
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(ORIGIN_URL);
      expect(readJob).not.toHaveBeenCalled();
    });

    for (const [name, failure] of [
      ['invoice.already_exists', problem(409, ApiProblemDetailsCode.Invoice_already_exists)],
      [
        'invoice.estimate_exists',
        problem(
          400,
          ApiProblemDetailsCode.Validation_failed,
          ApiFieldErrorCode.Invoice_estimate_exists,
        ),
      ],
      [
        'job.locked',
        problem(400, ApiProblemDetailsCode.Validation_failed, ApiFieldErrorCode.Job_locked),
      ],
      [
        'job.completed_locked',
        problem(
          400,
          ApiProblemDetailsCode.Validation_failed,
          ApiFieldErrorCode.Job_completed_locked,
        ),
      ],
      [
        'job.invoiced',
        problem(400, ApiProblemDetailsCode.Validation_failed, ApiFieldErrorCode.Job_invoiced),
      ],
      [
        'a deleted Job (404 resource.not_found)',
        problem(404, ApiProblemDetailsCode.Resource_not_found),
      ],
    ] as const) {
      it(`on ${name} clears the Job, opens Choose job again with a fresh read, keeps the items and says why`, async () => {
        createInvoice.mockReturnValue(throwError(() => failure));
        await openForm();
        await choose('Duct cleaning, upstairs unit');
        await giveItems();
        readJobs.mockReturnValue(jobsAnswer([{ ...DUCTS, hasInvoice: true }, DECK]));

        await tap(save(), 'Save');

        expect(url()).toBe(FORM_URL);
        expect(toast()).toBe(TAKEN_TOAST);
        expect(toastKind(), 'the blue "i"').toBe('changed');
        expect(chooseJob(), 'Choose job again').not.toBeNull();
        expect(readJobs).toHaveBeenCalledTimes(2);
        expect(jobCard('Duct cleaning, upstairs unit')).toBeUndefined();
        expect(jobCard('Deck board repair')).toBeTruthy();
        expect(text(root())).not.toContain(SAVE_ERROR);
        expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
        // `openExisting` is for an Estimate: no Job is read to open anything.
        expect(readJob).not.toHaveBeenCalled();

        await tap(button('Close'), '✕');

        expect(accessibleName(jobField()!)).toMatch(/Choose job$/);
        expect(text(forCard()!)).toContain(CUSTOMER_TEXT);
        expect(isInactive(save())).toBe(true);
      });
    }

    it('on a 404 with no resource.not_found keeps the Job and shows the save banner with Try again', async () => {
      createInvoice.mockReturnValue(
        throwError(() => new SwaggerException('Not Found', 404, '', {}, null)),
      );
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(SAVE_ERROR);
      expect(button('Try again'), 'Try again').not.toBeNull();
      expect(toast()).not.toBe(TAKEN_TOAST);
      expect(chooseJob(), 'Choose job').toBeNull();
      expect(readJobs).toHaveBeenCalledOnce();
      expect(accessibleName(jobField()!)).toMatch(/Duct cleaning, upstairs unit$/);
      expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
    });

    it('the Job field does nothing while Save is on its way', async () => {
      const answer = new Subject<InvoiceResponse>();
      createInvoice.mockReturnValue(answer);
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();
      await tap(save(), 'Save');

      await tap(jobField(), 'the Job field');

      expect(chooseJob()).toBeNull();
      expect(readJobs).toHaveBeenCalledOnce();

      answer.next(savedInvoice());
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(ORIGIN_URL);
    });

    it('when the list does not open after Save, the form starts again empty', async () => {
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();
      listOpens = false;

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(createInvoice).toHaveBeenCalledOnce();
      expect(url()).toBe(FORM_URL);
      expect(accessibleName(jobField()!)).toMatch(/Choose job$/);
      expect(text(forCard()!)).toContain(CUSTOMER_TEXT);
      expect(itemNames()).toEqual([]);
      expect(isInactive(save())).toBe(true);
      expect(toast()).toBeUndefined();
    });

    it('Reload of the conflict banner reads only the profile again and keeps the Job and the items', async () => {
      createInvoice.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();
      await tap(save(), 'Save');
      expect(button('Reload'), 'the conflict banner').not.toBeNull();
      readProfile.mockReturnValue(of(companyProfile({ businessName: 'Lone Star Home Services' })));

      await tap(button('Reload'), 'Reload');

      expect(readProfile).toHaveBeenCalledTimes(2);
      expect(readJob).not.toHaveBeenCalled();
      expect(button('Reload'), 'the banner is gone').toBeNull();
      expect(text(root())).toContain('Lone Star Home Services');
      expect(accessibleName(jobField()!)).toMatch(/Duct cleaning, upstairs unit$/);
      expect(text(forCard()!)).toContain('Dana Pryor');
      expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
    });

    // #634: a 404 of the profile read is never a deleted Job here (there is no Job of the URL to go back to).
    it('Reload of the conflict banner whose profile read answers a 404 keeps the banner, the Job and the items', async () => {
      createInvoice.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();
      await tap(save(), 'Save');
      readProfile.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await tap(button('Reload'), 'Reload');

      expect(url()).toBe(FORM_URL);
      expect(button('Reload'), 'the conflict banner').not.toBeNull();
      expect(accessibleName(jobField()!)).toMatch(/Duct cleaning, upstairs unit$/);
      expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
    });

    it('opened when the profile read answers a 404 shows "Couldn\'t load…" with Try again and stays on the form', async () => {
      readProfile.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await openForm();

      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(DOCUMENT_LOAD_ERROR_MESSAGE);
      expect(button('Try again')).not.toBeNull();
    });

    it('with no signal shows "Couldn\'t save…" as from the Job, and keeps the Job and the items', async () => {
      createInvoice.mockReturnValue(throwError(offline));
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await tap(save(), 'Save');

      expect(text(root())).toContain(SAVE_ERROR);
      expect(chooseJob()).toBeNull();
      expect(accessibleName(jobField()!)).toMatch(/Duct cleaning, upstairs unit$/);
      expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
    });

    it('a Save refused with estimate.too_many_items shows "An invoice can have up to 20 items." with no Try again', async () => {
      createInvoice.mockReturnValue(
        throwError(() => refusedOnItems(ApiFieldErrorCode.Estimate_too_many_items)),
      );
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain('An invoice can have up to 20 items.');
      expect(text(root())).not.toContain('An estimate can have up to 20 items.');
      expect(button('Try again')).toBeNull();
      expect(text(root())).not.toContain(SAVE_ERROR);
    });
  });

  describe('closing', () => {
    it('Cancel with nothing chosen and no items goes back to the list at once', async () => {
      await openForm();

      await tap(button('Cancel'), 'Cancel');
      await settleAfterBack();

      expect(discardDialog()).toBeNull();
      expect(url()).toBe(ORIGIN_URL);
    });

    it('a chosen Job alone counts as a change: Cancel and "‹ Invoices" ask "Discard changes?"; Discard returns to the list', async () => {
      await openForm();
      await choose('Duct cleaning, upstairs unit');

      await tap(headerBack(root(), 'Invoices'), '‹ Invoices');
      expect(discardDialog(), 'from ‹ Invoices').not.toBeNull();
      await tap(button('Keep editing'), 'Keep editing');
      expect(discardDialog()).toBeNull();

      await tap(button('Cancel'), 'Cancel');
      expect(discardDialog(), 'from Cancel').not.toBeNull();
      await tap(button('Discard'), 'Discard');
      await settleAfterBack();

      expect(url()).toBe(ORIGIN_URL);
    });

    it('Back with a chosen Job asks "Discard changes?" and stays on the form', async () => {
      await openForm();
      await choose('Duct cleaning, upstairs unit');

      location.back();
      await settleAfterBack();

      expect(url()).toBe(FORM_URL);
      expect(discardDialog()).not.toBeNull();
    });
  });

  describe('the trip to Tax & Time zone', () => {
    it('says "This invoice has taxable items…" in the pop-up (tax pop-up text)', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxName: undefined, taxRate: 0 })));
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await tap(save(), 'Save');

      expect(createInvoice).not.toHaveBeenCalled();
      expect(text(dialogNamed('Set up tax rate')!)).toContain(POP_UP_TEXT);
    });

    it('keeps the chosen Job with the Line items as an Invoice draft, and Back brings both again with the Job read again', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxName: undefined, taxRate: 0 })));
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();
      await tap(save(), 'Save');
      expect(createInvoice).not.toHaveBeenCalled();

      await tap(button('Go to Settings'), 'Go to Settings');
      await settleAfterBack();
      expect(url()).toBe(SETTINGS_URL);
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Invoice', url: FORM_URL },
      });

      // The rate is set up in Settings: the form reads the profile again on return. The Job changed meanwhile, and
      // is read again too, so the title and the For card show what Save will copy.
      readProfile.mockReturnValue(of(companyProfile()));
      readJob.mockReturnValue(
        of(
          estimateJob({
            id: 'j-ducts',
            description: 'Duct cleaning, both units',
            address: '22 Elm St, Austin, TX 78702',
            customer: {
              id: 'c-dana',
              name: 'Dana Pryor',
              email: 'dana@example.com',
              phone: '5125550187',
            },
          }),
        ),
      );
      location.back();
      await settleAfterBack();

      expect(url()).toBe(FORM_URL);
      expect(readJob).toHaveBeenCalledWith('j-ducts');
      expect(accessibleName(jobField()!)).toMatch(/Duct cleaning, both units$/);
      expect(text(forCard()!)).toContain('Dana Pryor');
      expect(text(forCard()!)).toContain('22 Elm St, Austin, TX 78702');
      expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
      expect(headerBack(root(), 'Invoices'), '‹ Invoices').not.toBeNull();

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(createInvoice).toHaveBeenCalledWith('j-ducts', ITEMS);
      expect(url()).toBe(ORIGIN_URL);
    });

    it('an Estimate draft never reaches the Invoice form, even with the Invoice mark on its entry', async () => {
      await openForm();
      const drafts = host().injector.get(DocumentDraftService);
      const id = drafts.keepChosen(
        {
          id: 'j-ducts',
          description: 'Duct cleaning, upstairs unit',
          customerName: 'Dana Pryor',
        },
        LINE_ITEMS,
        'estimate',
      );

      await harness.navigateByUrl(ORIGIN_URL);
      await settle();
      await TestBed.inject(Router).navigateByUrl(FORM_URL, {
        state: { ...returnStateOf({ label: 'Invoices', url: ORIGIN_URL }), invoiceDraft: id },
      });
      await settle();

      expect(itemNames()).toEqual([]);
      expect(accessibleName(jobField()!)).toMatch(/Choose job$/);
    });
  });
});
