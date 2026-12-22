import { provideLocationMocks } from '@angular/common/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Route, Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  CatalogItemType,
  InvoiceResponse,
  EstimateStatus,
  InvoiceStatus,
  JobListResponse,
  JobResponse,
  LineItemRequest,
  ProviderProfileResponse,
} from '../../api/generated/api-client';
import { CurrentUserService } from '../../auth/current-user.service';
import { PROVIDER_ROUTES } from '../../layout/provider-shell/provider-routes';
import { DocumentFormService } from '../../shared/documents/document-form.service';
import { DocumentSheet } from '../../shared/documents/document-sheet/document-sheet';
import {
  CATALOG_ITEMS,
  ITEMS,
  JOB_ID,
  LINE_ITEMS,
  ME,
  OtherScreen,
  accessibleName,
  companyProfile,
  controlsNamed,
  estimateJob,
  isInactive,
  savedInvoice,
  text,
} from '../../shared/documents/documents.testing';
import { APP_HISTORY } from '../../shared/history/app-history';
import { returnStateOf } from '../../shared/history/return-target';
import { CatalogItemService } from '../../shared/items/catalog-item.service';
import { JobListService } from '../../shared/jobs/job-list.service';
import { LIVE_GATHER_MS } from '../../shared/realtime/live-refresh';
import { DocumentChangedEvent } from '../../shared/realtime/realtime-contract';
import { RealtimeService } from '../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  documentChanged,
  realtimeStub,
} from '../../shared/realtime/realtime.testing';
import { VISIT_NOW, VisitNow } from '../../shared/time/visit-now';
import { Toast, ToastService } from '../../shared/ui/toast/toast.service';
import { JobService } from '../jobs/job.service';
import { JOBS_ROUTES } from '../jobs/jobs.routes';
import { jobListItem } from '../jobs/jobs.testing';
import { InvoiceService } from './invoice.service';
import { INVOICES_ROUTES } from './invoices.routes';
import { InvoicesHost } from './invoices.testing';

/*
 * The live updates of the Invoice forms (Story 6.7, live updates T3, Design Note decision 8 and E2): a `DocumentChanged`
 * for the Invoice being edited or revised, or a `Created` Invoice of the Job of a New invoice form. Nothing typed: #634's
 * flow at once; typed changes: the amber banner, and nothing typed is lost. The twin of `estimate-form-live.spec.ts`.
 */

const NOW: VisitNow = { date: '2026-12-10', time: '09:00' };
const JOB_URL = `/jobs/${JOB_ID}`;
const NEW_URL = `${JOB_URL}/invoices/new`;
const INVOICE_URL = `${JOB_URL}/invoices/i-1`;
const EDIT_URL = `${INVOICE_URL}/edit`;
const REVISE_URL = `${INVOICE_URL}/revise`;
const CHANGED_ELSEWHERE = 'This was changed on another device. Reload to see the latest.';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const CANT_CHANGE = { message: "This invoice can't be changed any more.", icon: false };
const ALREADY_HAS_INVOICE = { message: 'This job already has an invoice.', icon: false };
const ADDED_ROW = 'Gutter cleaning';

/** The Pending I-0001 as the Edit invoice form reads it: version 3. */
function pending(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return { ...savedInvoice('i-1'), createdOn: '2026-12-08', version: 3, ...more };
}

/** I-0001 at version 4, edited on another device: one more row. */
function editedElsewhere(): InvoiceResponse {
  const base = pending();
  return {
    ...base,
    version: 4,
    items: [
      ...base.items,
      {
        id: 'ii-9',
        name: ADDED_ROW,
        unitPrice: 80,
        type: CatalogItemType.Service,
        taxable: false,
        quantity: 1,
      } as unknown as InvoiceResponse['items'][number],
    ],
  };
}

/** The Rejected I-0001 of the Revise invoice form: version 3. */
function rejected(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return pending({
    status: InvoiceStatus.Rejected,
    customerComment: 'Can you do $250?',
    rejectedOn: '2026-12-09',
    ...more,
  });
}

/** The Job with an Invoice: it takes no new one. */
const JOB_WITH_INVOICE = estimateJob({
  invoice: {
    id: 'i-9',
    number: 'I-0001',
    status: InvoiceStatus.Pending,
    createdOn: '2026-12-09',
    subtotal: 275,
    total: 275,
    version: 0,
  },
});

/** The Job with an Estimate: it takes no new Invoice from the New invoice form. */
const JOB_WITH_ESTIMATE = estimateJob({
  estimate: {
    id: 'e-9',
    number: 'E-0001',
    status: EstimateStatus.Draft,
    createdOn: '2026-12-01',
    total: 275,
    version: 0,
  },
});

/** The Invoice I-0001 of the Job `JOB_ID`, as the hub sends it; `more` says what changed. */
function invoiceChanged(more: Partial<DocumentChangedEvent> = {}): DocumentChangedEvent {
  return documentChanged({ kind: 'invoice', documentId: 'i-1', jobId: JOB_ID, ...more });
}

function problem(status: number, code: ApiProblemDetailsCode): unknown {
  return { type: 't', title: 'x', status, code };
}

type Send = (
  id: string,
  version: number,
  items: readonly LineItemRequest[],
) => Observable<InvoiceResponse>;

describe('DocumentFormPage: live updates of the Invoice forms', () => {
  let harness: RouterTestingHarness;
  let realtime: RealtimeStub;
  let createInvoice: ReturnType<
    typeof vi.fn<(jobId: string, items: readonly LineItemRequest[]) => Observable<InvoiceResponse>>
  >;
  let updateInvoice: ReturnType<typeof vi.fn<Send>>;
  let reviseInvoice: ReturnType<typeof vi.fn<Send>>;
  let readInvoice: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let readJob: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: OtherScreen } : route,
  );

  beforeEach(async () => {
    realtime = realtimeStub();
    createInvoice = vi.fn(() => of(pending({ version: 0 })));
    updateInvoice = vi.fn(() => of(pending({ version: 4 })));
    reviseInvoice = vi.fn(() => of(pending({ version: 4 })));
    readInvoice = vi.fn(() => of(pending()));
    readJob = vi.fn(() => of(estimateJob()));
    readProfile = vi.fn(() => of(companyProfile()));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: InvoicesHost,
            children: [
              { path: 'jobs/:jobId/invoices', data: { tab: TAB }, children: INVOICES_ROUTES },
              { path: 'jobs', data: { tab: TAB }, children: jobsRoutes },
            ],
          },
        ]),
        {
          provide: DocumentFormService,
          useValue: {
            create: vi.fn(),
            createInvoice,
            get: vi.fn(),
            job: readJob,
            profile: readProfile,
            getInvoice: readInvoice,
            updateInvoice,
            reviseInvoice,
            deleteInvoice: vi.fn(() => of(undefined)),
          },
        },
        { provide: InvoiceService, useValue: { get: readInvoice, generateLink: vi.fn() } },
        {
          provide: JobService,
          useValue: { get: vi.fn((): Observable<JobResponse> => of(estimateJob())) },
        },
        {
          provide: CatalogItemService,
          useValue: {
            list: vi.fn(() => of([...CATALOG_ITEMS])),
            create: vi.fn(),
            update: vi.fn(),
            get: vi.fn(),
          },
        },
        { provide: APP_HISTORY, useValue: { backTo: () => Promise.resolve(true) } },
        {
          provide: CurrentUserService,
          useValue: {
            user: signal(ME).asReadonly(),
            loaded: signal(true).asReadonly(),
            timeZoneId: signal(ME.timeZoneId).asReadonly(),
            reload: vi.fn(() => Promise.resolve()),
          },
        },
        { provide: VISIT_NOW, useValue: () => NOW },
        // The shell's live updates connection.
        { provide: RealtimeService, useValue: realtime },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  /** Lets the router handle a step back: it reacts to it in a `setTimeout`. */
  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** The hub sends `event`; the form has gathered it (`LIVE_GATHER_MS`) and acted, and any way back has ended. */
  async function hubSends(...events: DocumentChangedEvent[]): Promise<void> {
    events.forEach((event) => realtime.documentChanges$.next(event));
    await new Promise((resolve) => setTimeout(resolve, LIVE_GATHER_MS + 50));
    await settleAfterBack();
  }

  /** The hub (re)connects (`catchUp$`, nothing replayed); the form has gathered it and acted. */
  async function reconnects(): Promise<void> {
    realtime.catchUp$.next();
    await new Promise((resolve) => setTimeout(resolve, LIVE_GATHER_MS + 50));
    await settleAfterBack();
  }

  /** The toast of the host, which stands in for the shell and outlives the form. */
  function toast(): Toast | null {
    return harness.fixture.debugElement
      .query(By.directive(InvoicesHost))
      .injector.get(ToastService)
      .toast();
  }

  function button(name: string): HTMLElement | null {
    return controlsNamed(root(), name)[0] ?? null;
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function sheet(): DocumentSheet {
    const found = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(found, 'the Invoice sheet').not.toBeNull();
    return found.componentInstance as DocumentSheet;
  }

  /** Types a change through the sheet: the first row's quantity goes up by one. */
  async function changeQuantity(): Promise<void> {
    const [first, ...rest] = sheet().items();
    sheet().items.set([{ ...first, quantity: first.quantity + 1 }, ...rest]);
    await settle();
  }

  /** The Job, then the New invoice form over it, as Add invoice does. */
  async function openNew(): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(NEW_URL);
    await settle();
  }

  /** The Job, its Invoice and the Edit (or Revise) invoice form over it. */
  async function openSaved(formUrl = EDIT_URL): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(INVOICE_URL);
    await settle();
    await TestBed.inject(Router).navigateByUrl(formUrl, {
      state: { returnTarget: { label: 'Job', url: JOB_URL } },
    });
    await settle();
  }

  describe('the Edit invoice form', () => {
    it('with typed changes, an Edited event of a newer version shows the amber banner, keeps what was typed and stays', async () => {
      await openSaved();
      await changeQuantity();
      const typed = sheet().items();
      readInvoice.mockReturnValue(of(editedElsewhere()));

      await hubSends(invoiceChanged({ change: 'Edited', version: 4 }));

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(button('Reload')).not.toBeNull();
      expect(sheet().items()).toEqual(typed);
      expect(text(root())).not.toContain(ADDED_ROW);
      expect(toast()).toBeNull();
    });

    it('with nothing typed, an Edited event of a newer version reads the Invoice again at once and shows it; Save then sends the new version', async () => {
      await openSaved();
      const reads = readInvoice.mock.calls.length;
      readInvoice.mockReturnValue(of(editedElsewhere()));

      await hubSends(invoiceChanged({ change: 'Edited', version: 4 }));

      expect(readInvoice.mock.calls.length).toBeGreaterThan(reads);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toContain(ADDED_ROW);
      expect(isInactive(button('Save')!)).toBe(true);

      await changeQuantity();
      await tap(button('Save'), 'Save');

      expect(updateInvoice).toHaveBeenCalledOnce();
      expect(updateInvoice.mock.calls[0][1]).toBe(4);
    });

    it('with nothing typed, Paid in cash leaves for the Invoice screen with the toast "This invoice can\'t be changed any more."', async () => {
      await openSaved();
      readInvoice.mockReturnValue(of(pending({ status: InvoiceStatus.Paid, version: 4 })));

      await hubSends(invoiceChanged({ change: 'PaidInCash', version: 4 }));

      expect(url()).toBe(INVOICE_URL);
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('with nothing typed, Deleted leaves for where the form was opened from, with no banner and no toast', async () => {
      await openSaved();
      readInvoice.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await hubSends(invoiceChanged({ change: 'Deleted', version: null }));

      expect(url()).toBe(JOB_URL);
      expect(toast()).toBeNull();
    });

    it('an event of the version the form holds, and LinkGenerated, change nothing', async () => {
      await openSaved();
      const reads = readInvoice.mock.calls.length;

      await hubSends(
        invoiceChanged({ change: 'Edited', version: 3 }),
        invoiceChanged({ change: 'LinkGenerated', version: 3 }),
      );

      expect(readInvoice.mock.calls.length).toBe(reads);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    });

    it("an event during the form's own Save waits for it, and the Save's answer (that version) leaves with no banner", async () => {
      const answer = new Subject<InvoiceResponse>();
      updateInvoice.mockReturnValue(answer);
      await openSaved();
      await changeQuantity();
      await tap(button('Save'), 'Save');

      await hubSends(invoiceChanged({ change: 'Edited', version: 4 }));

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);

      answer.next(pending({ version: 4 }));
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(toast()).toBeNull();
    });

    it('with nothing typed when the re-read starts, a change typed while it is on its way is kept: the newer version shows the amber banner instead', async () => {
      await openSaved();
      const answer = new Subject<InvoiceResponse>();
      readInvoice.mockReturnValue(answer);
      await hubSends(invoiceChanged({ version: 4 }));
      await changeQuantity();
      const typed = sheet().items();

      answer.next(editedElsewhere());
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
      expect(text(root())).not.toContain(ADDED_ROW);
      expect(toast()).toBeNull();
    });

    it('with nothing typed when the re-read starts, a change typed while it is on its way is kept: a 404 (deleted) shows the amber banner and stays', async () => {
      await openSaved();
      const answer = new Subject<InvoiceResponse>();
      readInvoice.mockReturnValue(answer);
      await hubSends(invoiceChanged({ change: 'Deleted', version: null }));
      await changeQuantity();
      const typed = sheet().items();

      answer.error(problem(404, ApiProblemDetailsCode.Resource_not_found));
      await settleAfterBack();

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
      expect(toast()).toBeNull();
    });
  });

  describe('the Edit invoice form after a (re)connect (nothing is replayed)', () => {
    it('with nothing typed when the re-read starts, a change typed while it is on its way is kept with no banner when the read finds the same version', async () => {
      await openSaved();
      const answer = new Subject<InvoiceResponse>();
      readInvoice.mockReturnValue(answer);
      await reconnects();
      await changeQuantity();
      const typed = sheet().items();

      answer.next(pending());
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
    });

    it('with nothing typed, reads the Invoice again at once and shows the newer version, with no banner', async () => {
      await openSaved();
      const reads = readInvoice.mock.calls.length;
      readInvoice.mockReturnValue(of(editedElsewhere()));

      await reconnects();

      expect(readInvoice.mock.calls.length).toBeGreaterThan(reads);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(ADDED_ROW);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    });

    it('with typed changes and a newer saved version, shows the amber banner, keeps what was typed and stays', async () => {
      await openSaved();
      await changeQuantity();
      const typed = sheet().items();
      readInvoice.mockReturnValue(of(editedElsewhere()));

      await reconnects();

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
      expect(text(root())).not.toContain(ADDED_ROW);
      expect(toast()).toBeNull();
    });

    it('with typed changes and the same saved version changes nothing', async () => {
      await openSaved();
      await changeQuantity();
      const typed = sheet().items();
      const reads = readInvoice.mock.calls.length;

      await reconnects();

      expect(readInvoice.mock.calls.length).toBe(reads + 1);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
    });
  });

  describe('the Revise invoice form', () => {
    beforeEach(() => readInvoice.mockReturnValue(of(rejected())));

    it('with typed changes, a Revised event of a newer version shows the amber banner, keeps what was typed and stays', async () => {
      await openSaved(REVISE_URL);
      await changeQuantity();
      const typed = sheet().items();

      await hubSends(invoiceChanged({ change: 'Revised', version: 4 }));

      expect(url()).toBe(REVISE_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
      expect(toast()).toBeNull();
    });
  });

  describe('the New invoice form', () => {
    it('with nothing typed, a Created Invoice of its Job goes back to the Job with the toast "This job already has an invoice."', async () => {
      await openNew();
      readJob.mockReturnValue(of(JOB_WITH_INVOICE));

      await hubSends(invoiceChanged({ change: 'Created', documentId: 'i-9', version: 0 }));

      expect(url()).toBe(JOB_URL);
      expect(toast()).toMatchObject(ALREADY_HAS_INVOICE);
    });

    it('with typed changes, a Created Invoice of its Job shows the amber banner, keeps the items and stays', async () => {
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();
      readJob.mockReturnValue(of(JOB_WITH_INVOICE));

      await hubSends(invoiceChanged({ change: 'Created', documentId: 'i-9', version: 0 }));

      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(text(root())).toContain(ITEMS[0].name as string);
      expect(toast()).toBeNull();
    });

    it('with nothing typed when the Job read starts, an item typed while it is on its way is kept: a Job that now has an Invoice shows the amber banner', async () => {
      await openNew();
      const answer = new Subject<JobResponse>();
      readJob.mockReturnValue(answer);
      await hubSends(invoiceChanged({ change: 'Created', documentId: 'i-9', version: 0 }));
      sheet().items.set(LINE_ITEMS);
      await settle();

      answer.next(JOB_WITH_INVOICE);
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(toast()).toBeNull();
    });

    it('with nothing typed when the Job read starts, an item typed while it is on its way is kept: a 404 (Job deleted) shows the amber banner', async () => {
      await openNew();
      const answer = new Subject<JobResponse>();
      readJob.mockReturnValue(answer);
      await hubSends(invoiceChanged({ change: 'Created', documentId: 'i-9', version: 0 }));
      sheet().items.set(LINE_ITEMS);
      await settle();

      answer.error(problem(404, ApiProblemDetailsCode.Resource_not_found));
      await settleAfterBack();

      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(toast()).toBeNull();
    });

    it('after a (re)connect with typed changes, a Job that now has an Invoice shows the amber banner, keeps the items and stays', async () => {
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();
      readJob.mockReturnValue(of(JOB_WITH_INVOICE));

      await reconnects();

      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(toast()).toBeNull();
    });

    it('after a (re)connect with typed changes, a Job that still takes an Invoice changes nothing', async () => {
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();

      await reconnects();

      expect(url()).toBe(NEW_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
    });

    it('with nothing typed, a Created Estimate of its Job goes back to the Job with the toast "This job already has an estimate."', async () => {
      await openNew();
      readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));

      await hubSends(
        documentChanged({ kind: 'estimate', change: 'Created', documentId: 'e-9', jobId: JOB_ID }),
      );

      expect(url()).toBe(JOB_URL);
      expect(toast()).toMatchObject({ message: 'This job already has an estimate.', icon: false });
    });

    it('with typed changes, a Created Estimate of its Job shows the amber banner, keeps the items and stays', async () => {
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();
      readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));

      await hubSends(
        documentChanged({ kind: 'estimate', change: 'Created', documentId: 'e-9', jobId: JOB_ID }),
      );

      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(toast()).toBeNull();
    });

    it('a Created Invoice of another Job changes nothing', async () => {
      await openNew();
      const reads = readJob.mock.calls.length;

      await hubSends(
        invoiceChanged({ change: 'Created', documentId: 'i-8', jobId: 'job-2', version: 0 }),
      );

      expect(readJob.mock.calls.length).toBe(reads);
      expect(url()).toBe(NEW_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    });
  });
});

describe('DocumentFormPage: live updates of the New invoice form from the Invoices list', () => {
  const LIST_URL = '/more/estimates-and-invoices';
  const FORM_URL = `${LIST_URL}/new-invoice`;
  const DUCTS = jobListItem('Duct cleaning, upstairs unit', { id: 'j-ducts' });
  const DECK = jobListItem('Deck board repair', { id: 'j-deck' });
  const formRoute = PROVIDER_ROUTES.find((route) => route.path === FORM_URL.slice(1)) as Route;

  let harness: RouterTestingHarness;
  let realtime: RealtimeStub;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;

  beforeEach(async () => {
    realtime = realtimeStub();
    readProfile = vi.fn(() => of(companyProfile()));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: InvoicesHost,
            children: [
              formRoute,
              { path: LIST_URL.slice(1), title: 'Estimates & Invoices', component: OtherScreen },
            ],
          },
        ]),
        {
          provide: DocumentFormService,
          useValue: {
            create: vi.fn(),
            createInvoice: vi.fn(),
            job: vi.fn(),
            profile: readProfile,
            get: vi.fn(),
          },
        },
        {
          provide: JobListService,
          useValue: {
            list: (): Observable<JobListResponse> =>
              of({ today: '2026-11-30', items: [DUCTS, DECK] }),
          },
        },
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
        // The shell's live updates connection.
        { provide: RealtimeService, useValue: realtime },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function hubSends(...events: DocumentChangedEvent[]): Promise<void> {
    events.forEach((event) => realtime.documentChanges$.next(event));
    await new Promise((resolve) => setTimeout(resolve, LIVE_GATHER_MS + 50));
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  /** The list, then the form over it, as Add invoice does. */
  async function openForm(): Promise<void> {
    await harness.navigateByUrl(LIST_URL);
    await settle();
    await TestBed.inject(Router).navigateByUrl(FORM_URL, {
      state: returnStateOf({ label: 'Invoices', url: LIST_URL }),
    });
    await settle();
  }

  /** The Job field: the button named by "Job". */
  function jobField(): HTMLButtonElement | null {
    return (
      [...root().querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
        /^Job\b/.test(accessibleName(candidate)),
      ) ?? null
    );
  }

  /** Opens Choose job from the Job field and taps the card of `title`. */
  async function choose(title: string): Promise<void> {
    await tap(jobField(), 'the Job field');
    const sheet = [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
      (candidate) => accessibleName(candidate) === 'Choose job',
    );
    const card = [...(sheet?.querySelectorAll<HTMLButtonElement>('li button') ?? [])].find(
      (candidate) => text(candidate).startsWith(title),
    );
    await tap(card, title);
  }

  it('with a Job chosen (a change), a Created Invoice of that Job shows the amber banner and keeps the form and the Job', async () => {
    await openForm();
    await choose(DUCTS.description);
    expect(text(jobField()!)).toContain(DUCTS.description);

    await hubSends(
      documentChanged({ kind: 'invoice', change: 'Created', documentId: 'i-9', jobId: DUCTS.id }),
    );

    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(CHANGED_ELSEWHERE);
    expect(text(jobField()!)).toContain(DUCTS.description);
  });

  it('with a Job chosen (a change), a Created Estimate of that Job shows the amber banner and keeps the form and the Job', async () => {
    await openForm();
    await choose(DUCTS.description);

    await hubSends(
      documentChanged({ kind: 'estimate', change: 'Created', documentId: 'e-9', jobId: DUCTS.id }),
    );

    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(CHANGED_ELSEWHERE);
    expect(text(jobField()!)).toContain(DUCTS.description);
  });

  it('with a Job chosen, a Created Invoice of another Job changes nothing', async () => {
    await openForm();
    await choose(DUCTS.description);

    await hubSends(
      documentChanged({ kind: 'invoice', change: 'Created', documentId: 'i-8', jobId: DECK.id }),
    );

    expect(url()).toBe(FORM_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
  });

  it('with no Job chosen, a Created Invoice changes nothing', async () => {
    await openForm();
    const reads = readProfile.mock.calls.length;

    await hubSends(
      documentChanged({ kind: 'invoice', change: 'Created', documentId: 'i-9', jobId: DUCTS.id }),
      documentChanged({ kind: 'invoice', change: 'Created', documentId: 'i-8', jobId: JOB_ID }),
    );

    expect(readProfile.mock.calls.length).toBe(reads);
    expect(url()).toBe(FORM_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(text(jobField()!)).toContain('Choose job');
  });
});
