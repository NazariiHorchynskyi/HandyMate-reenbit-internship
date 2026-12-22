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
  EstimateResponse,
  EstimateStatus,
  InvoiceStatus,
  JobListResponse,
  JobResponse,
  LineItemRequest,
  ProviderProfileResponse,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { PROVIDER_ROUTES } from '../../../layout/provider-shell/provider-routes';
import { DocumentFormService } from '../../../shared/documents/document-form.service';
import { DocumentSheet } from '../../../shared/documents/document-sheet/document-sheet';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { returnStateOf } from '../../../shared/history/return-target';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import { JobListService } from '../../../shared/jobs/job-list.service';
import { DocumentChangedEvent } from '../../../shared/realtime/realtime-contract';
import { LIVE_GATHER_MS } from '../../../shared/realtime/live-refresh';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  documentChanged,
  realtimeStub,
} from '../../../shared/realtime/realtime.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { Toast, ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../../jobs/job.service';
import { JOBS_ROUTES } from '../../jobs/jobs.routes';
import { jobListItem } from '../../jobs/jobs.testing';
import { EstimateService } from '../estimate.service';
import { ESTIMATES_ROUTES } from '../estimates.routes';
import {
  CATALOG_ITEMS,
  EstimatesHost,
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
  savedEstimate,
  text,
} from '../estimates.testing';

/*
 * The live updates of the Estimate forms (Story 6.7, live updates T3, Design Note decision 8 and E2): a `DocumentChanged`
 * for the Estimate being edited or revised, or a `Created` Estimate of the Job of a New form. Nothing typed: #634's
 * flow at once (the edit and revise forms read the Estimate again, then leave with the toast, leave because it is gone,
 * or show it again; a New form reads its Job and goes back to it with the toast). Typed changes: the amber banner, and
 * nothing typed is lost; an event never takes the form away. The shell's `RealtimeService` is `realtimeStub()`.
 */

const NOW: VisitNow = { date: '2026-12-01', time: '09:00' };
const JOB_URL = `/jobs/${JOB_ID}`;
const NEW_URL = `${JOB_URL}/estimates/new`;
const ESTIMATE_URL = `${JOB_URL}/estimates/e-1`;
const EDIT_URL = `${ESTIMATE_URL}/edit`;
const REVISE_URL = `${ESTIMATE_URL}/revise`;
const CHANGED_ELSEWHERE = 'This was changed on another device. Reload to see the latest.';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const CANT_CHANGE = { message: "This estimate can't be changed any more.", icon: false };
const ALREADY_HAS_ESTIMATE = { message: 'This job already has an estimate.', icon: false };
/** The row another device added in the specs' version 4. */
const ADDED_ROW = 'Gutter cleaning';

/** The Draft E-0001 as the edit form reads it: version 3. */
function draft(more: Partial<EstimateResponse> = {}): EstimateResponse {
  return { ...savedEstimate('e-1'), version: 3, ...more };
}

/** E-0001 at version 4, edited on another device: one more row. */
function editedElsewhere(more: Partial<EstimateResponse> = {}): EstimateResponse {
  const base = draft();
  return {
    ...base,
    version: 4,
    items: [
      ...base.items,
      {
        id: 'i-9',
        name: ADDED_ROW,
        unitPrice: 80,
        type: CatalogItemType.Service,
        taxable: false,
        quantity: 1,
      } as unknown as EstimateResponse['items'][number],
    ],
    ...more,
  };
}

/** The Rejected E-0001 of the revise form: version 3. */
function rejected(more: Partial<EstimateResponse> = {}): EstimateResponse {
  return draft({
    status: EstimateStatus.NotApproved,
    customerComment: 'Can you do $250?',
    notApprovedOn: '2026-12-02',
    ...more,
  });
}

/** The Job with an Estimate: it takes no new one. */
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

/** The Job with an Invoice: it takes no new Estimate either. */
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

/** The Estimate E-0001 of the Job `JOB_ID`, as the hub sends it; `more` says what changed. */
function estimateChanged(more: Partial<DocumentChangedEvent> = {}): DocumentChangedEvent {
  return documentChanged({ kind: 'estimate', documentId: 'e-1', jobId: JOB_ID, ...more });
}

function problem(status: number, code: ApiProblemDetailsCode): unknown {
  return { type: 't', title: 'x', status, code };
}

describe('DocumentFormPage: live updates of the Estimate forms', () => {
  let harness: RouterTestingHarness;
  let realtime: RealtimeStub;
  let create: ReturnType<
    typeof vi.fn<(jobId: string, items: readonly LineItemRequest[]) => Observable<EstimateResponse>>
  >;
  let update: ReturnType<
    typeof vi.fn<
      (
        id: string,
        version: number,
        items: readonly LineItemRequest[],
      ) => Observable<EstimateResponse>
    >
  >;
  let revise: ReturnType<
    typeof vi.fn<
      (
        id: string,
        version: number,
        items: readonly LineItemRequest[],
      ) => Observable<EstimateResponse>
    >
  >;
  let getEstimate: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let readJob: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: OtherScreen } : route,
  );

  beforeEach(async () => {
    realtime = realtimeStub();
    create = vi.fn(() => of(savedEstimate('e-1')));
    update = vi.fn(() => of(draft({ version: 4 })));
    revise = vi.fn(() => of(draft({ version: 4 })));
    getEstimate = vi.fn(() => of(draft()));
    readJob = vi.fn(() => of(estimateJob()));
    readProfile = vi.fn(() => of(companyProfile()));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: EstimatesHost,
            children: [
              { path: 'jobs/:jobId/estimates', data: { tab: TAB }, children: ESTIMATES_ROUTES },
              { path: 'jobs', data: { tab: TAB }, children: jobsRoutes },
            ],
          },
        ]),
        {
          provide: DocumentFormService,
          useValue: {
            create,
            update,
            revise,
            delete: vi.fn(() => of(undefined)),
            get: getEstimate,
            job: readJob,
            profile: readProfile,
          },
        },
        // The Estimate screen the form leaves for reads through the same stub.
        { provide: EstimateService, useExisting: DocumentFormService },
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
      .query(By.directive(EstimatesHost))
      .injector.get(ToastService)
      .toast();
  }

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function sheet(): DocumentSheet {
    const found = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(found, 'the Estimate sheet').not.toBeNull();
    return found.componentInstance as DocumentSheet;
  }

  /** "Delete this estimate?", when it is open. */
  function deleteDialog(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === 'Delete this estimate?',
      ) ?? null
    );
  }

  /** Types a change through the sheet: the first row's quantity goes up by one. */
  async function changeQuantity(): Promise<void> {
    const [first, ...rest] = sheet().items();
    sheet().items.set([{ ...first, quantity: first.quantity + 1 }, ...rest]);
    await settle();
  }

  /** The Job, then the New estimate form over it, as Add estimate does. */
  async function openNew(): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(NEW_URL);
    await settle();
  }

  /** The Job, its Estimate and the edit (or revise) form over it, as Edit (or Revise) does. */
  async function openSaved(formUrl = EDIT_URL): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(ESTIMATE_URL);
    await settle();
    await TestBed.inject(Router).navigateByUrl(formUrl, {
      state: { returnTarget: { label: 'Job', url: JOB_URL } },
    });
    await settle();
  }

  describe('the edit form', () => {
    it('with typed changes, an Edited event of a newer version shows the amber banner, keeps what was typed and stays', async () => {
      await openSaved();
      await changeQuantity();
      const typed = sheet().items();
      getEstimate.mockReturnValue(of(editedElsewhere()));

      await hubSends(estimateChanged({ change: 'Edited', version: 4 }));

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(button('Reload')).not.toBeNull();
      expect(sheet().items()).toEqual(typed);
      expect(text(root())).not.toContain(ADDED_ROW);
      expect(isInactive(button('Save')!)).toBe(false);
      expect(toast()).toBeNull();
    });

    it("the banner's Reload works as #634's: it reads the Estimate again and drops what was typed", async () => {
      await openSaved();
      await changeQuantity();
      getEstimate.mockReturnValue(of(editedElsewhere()));
      await hubSends(estimateChanged({ version: 4 }));

      await tap(button('Reload'), 'Reload');

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toContain(ADDED_ROW);
      expect(isInactive(button('Save')!)).toBe(true);
    });

    it('with nothing typed, an Edited event of a newer version reads the Estimate again at once and shows it, with no banner; Save then sends the new version', async () => {
      await openSaved();
      const reads = getEstimate.mock.calls.length;
      getEstimate.mockReturnValue(of(editedElsewhere()));

      await hubSends(estimateChanged({ change: 'Edited', version: 4 }));

      expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toContain(ADDED_ROW);

      await changeQuantity();
      await tap(button('Save'), 'Save');

      expect(update).toHaveBeenCalledOnce();
      expect(update.mock.calls[0][1]).toBe(4);
    });

    it('with nothing typed, an event after which the Estimate is no longer a Draft leaves for the Estimate screen with the toast "This estimate can\'t be changed any more."', async () => {
      await openSaved();
      getEstimate.mockReturnValue(of(draft({ status: EstimateStatus.Approved, version: 4 })));

      await hubSends(estimateChanged({ change: 'Approved', version: 4 }));

      expect(url()).toBe(ESTIMATE_URL);
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('with nothing typed, Deleted leaves for where the form was opened from, with no banner and no toast', async () => {
      await openSaved();
      getEstimate.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await hubSends(estimateChanged({ change: 'Deleted', version: null }));

      expect(url()).toBe(JOB_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(toast()).toBeNull();
    });

    it('with typed changes, Deleted shows the amber banner and stays', async () => {
      await openSaved();
      await changeQuantity();
      const typed = sheet().items();

      await hubSends(estimateChanged({ change: 'Deleted', version: null }));

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
    });

    it('an event of the version the form holds, or older, and LinkGenerated (it keeps the version) change nothing', async () => {
      await openSaved();
      const reads = getEstimate.mock.calls.length;

      await hubSends(
        estimateChanged({ change: 'Edited', version: 3 }),
        estimateChanged({ change: 'Edited', version: 2 }),
        estimateChanged({ change: 'LinkGenerated', version: 3 }),
      );

      expect(getEstimate.mock.calls.length).toBe(reads);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    });

    it('an event of another Estimate, or an Invoice of the same Job, changes nothing', async () => {
      await openSaved();
      await changeQuantity();
      const reads = getEstimate.mock.calls.length;

      await hubSends(
        estimateChanged({ documentId: 'e-2', version: 9 }),
        documentChanged({ kind: 'invoice', documentId: 'e-1', jobId: JOB_ID, version: 9 }),
      );

      expect(getEstimate.mock.calls.length).toBe(reads);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    });

    it("an event during the form's own Save waits for it, and the Save's answer (that version) leaves with no banner", async () => {
      const answer = new Subject<EstimateResponse>();
      update.mockReturnValue(answer);
      await openSaved();
      await changeQuantity();
      await tap(button('Save'), 'Save');

      await hubSends(estimateChanged({ change: 'Edited', version: 4 }));

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);

      answer.next(draft({ version: 4 }));
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(ESTIMATE_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(toast()).toBeNull();
    });

    it('an open Item picker is never closed: the re-read waits until it closes', async () => {
      await openSaved();
      await tap(button('Choose items'), 'Choose items');
      const picker = root().querySelector<HTMLElement>('app-item-picker');
      expect(picker, 'the Item picker').not.toBeNull();
      const reads = getEstimate.mock.calls.length;
      getEstimate.mockReturnValue(of(editedElsewhere()));

      await hubSends(estimateChanged({ version: 4 }));

      expect(getEstimate.mock.calls.length).toBe(reads);
      expect(root().querySelector('app-item-picker')).not.toBeNull();

      await tap(button('Cancel', picker!), 'Cancel in the picker');
      await settleAfterBack();

      expect(root().querySelector('app-item-picker')).toBeNull();
      expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
      expect(text(root())).toContain(ADDED_ROW);
      expect(url()).toBe(EDIT_URL);
    });

    it('an open "Delete this estimate?" is never closed: the re-read waits until it closes', async () => {
      await openSaved();
      await tap(button('Delete'), 'Delete');
      expect(deleteDialog(), 'Delete this estimate?').not.toBeNull();
      const reads = getEstimate.mock.calls.length;
      getEstimate.mockReturnValue(of(editedElsewhere()));

      await hubSends(estimateChanged({ version: 4 }));

      expect(getEstimate.mock.calls.length).toBe(reads);
      expect(deleteDialog()).not.toBeNull();
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(text(root())).not.toContain(ADDED_ROW);

      await tap(button('Keep estimate', deleteDialog()!), 'Keep estimate');
      await settleAfterBack();

      expect(deleteDialog()).toBeNull();
      expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
      expect(text(root())).toContain(ADDED_ROW);
      expect(url()).toBe(EDIT_URL);
    });

    it('with nothing typed when the re-read starts, a change typed while it is on its way is kept: the newer version shows the amber banner instead', async () => {
      await openSaved();
      const answer = new Subject<EstimateResponse>();
      getEstimate.mockReturnValue(answer);
      await hubSends(estimateChanged({ version: 4 }));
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
      const answer = new Subject<EstimateResponse>();
      getEstimate.mockReturnValue(answer);
      await hubSends(estimateChanged({ change: 'Deleted', version: null }));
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

  describe('the edit form after a (re)connect (nothing is replayed)', () => {
    it('with nothing typed when the re-read starts, a change typed while it is on its way is kept with no banner when the read finds the same version', async () => {
      await openSaved();
      const answer = new Subject<EstimateResponse>();
      getEstimate.mockReturnValue(answer);
      await reconnects();
      await changeQuantity();
      const typed = sheet().items();

      answer.next(draft());
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
      expect(toast()).toBeNull();
    });

    it('with nothing typed when the re-read starts, a change typed while it is on its way is kept: a newer version shows the amber banner', async () => {
      await openSaved();
      const answer = new Subject<EstimateResponse>();
      getEstimate.mockReturnValue(answer);
      await reconnects();
      await changeQuantity();
      const typed = sheet().items();

      answer.next(editedElsewhere());
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
    });

    it('with nothing typed, reads the Estimate again at once and shows the newer version, with no banner', async () => {
      await openSaved();
      const reads = getEstimate.mock.calls.length;
      getEstimate.mockReturnValue(of(editedElsewhere()));

      await reconnects();

      expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(ADDED_ROW);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    });

    it('with nothing typed, an Estimate no longer a Draft leaves for its screen with the toast, as #634 does', async () => {
      await openSaved();
      getEstimate.mockReturnValue(of(draft({ status: EstimateStatus.Approved, version: 4 })));

      await reconnects();

      expect(url()).toBe(ESTIMATE_URL);
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('with typed changes and a newer saved version, shows the amber banner, keeps what was typed and stays', async () => {
      await openSaved();
      await changeQuantity();
      const typed = sheet().items();
      const reads = getEstimate.mock.calls.length;
      getEstimate.mockReturnValue(of(editedElsewhere({ status: EstimateStatus.Approved })));

      await reconnects();

      expect(getEstimate.mock.calls.length).toBe(reads + 1);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
      expect(text(root())).not.toContain(ADDED_ROW);
      expect(toast()).toBeNull();
    });

    it('with typed changes and the Estimate deleted (404), shows the amber banner and stays', async () => {
      await openSaved();
      await changeQuantity();
      const typed = sheet().items();
      getEstimate.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await reconnects();

      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
    });

    it('with typed changes and the same saved version, or a failed read, changes nothing', async () => {
      await openSaved();
      await changeQuantity();
      const typed = sheet().items();
      const reads = getEstimate.mock.calls.length;

      await reconnects();
      getEstimate.mockReturnValue(throwError(() => new Error('offline')));
      await reconnects();

      expect(getEstimate.mock.calls.length).toBe(reads + 2);
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
    });
  });

  describe('the revise form', () => {
    beforeEach(() => getEstimate.mockReturnValue(of(rejected())));

    it('with typed changes, a Revised event of a newer version shows the amber banner, keeps what was typed and stays', async () => {
      await openSaved(REVISE_URL);
      await changeQuantity();
      const typed = sheet().items();

      await hubSends(estimateChanged({ change: 'Revised', version: 4 }));

      expect(url()).toBe(REVISE_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(typed);
      expect(toast()).toBeNull();
    });

    it('with nothing typed, an event after which the Estimate is a Draft again leaves for the Estimate screen with the toast "This estimate can\'t be revised any more."', async () => {
      await openSaved(REVISE_URL);
      getEstimate.mockReturnValue(of(draft({ version: 4 })));

      await hubSends(estimateChanged({ change: 'Revised', version: 4 }));

      expect(url()).toBe(ESTIMATE_URL);
      expect(toast()).toMatchObject({
        message: "This estimate can't be revised any more.",
        icon: false,
      });
    });
  });

  describe('the New estimate form', () => {
    it('with nothing typed, a Created Estimate of its Job goes back to the Job with the toast "This job already has an estimate."', async () => {
      await openNew();
      readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));

      await hubSends(estimateChanged({ change: 'Created', documentId: 'e-9', version: 0 }));

      expect(url()).toBe(JOB_URL);
      expect(toast()).toMatchObject(ALREADY_HAS_ESTIMATE);
    });

    it('with typed changes, a Created Estimate of its Job shows the amber banner, keeps the items and stays', async () => {
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();
      readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));

      await hubSends(estimateChanged({ change: 'Created', documentId: 'e-9', version: 0 }));

      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(text(root())).toContain(ITEMS[0].name as string);
      expect(toast()).toBeNull();
    });

    it('with nothing typed when the Job read starts, an item typed while it is on its way is kept: a Job that now has an Estimate shows the amber banner', async () => {
      await openNew();
      const answer = new Subject<JobResponse>();
      readJob.mockReturnValue(answer);
      await hubSends(estimateChanged({ change: 'Created', documentId: 'e-9', version: 0 }));
      sheet().items.set(LINE_ITEMS);
      await settle();

      answer.next(JOB_WITH_ESTIMATE);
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
      await hubSends(estimateChanged({ change: 'Created', documentId: 'e-9', version: 0 }));
      sheet().items.set(LINE_ITEMS);
      await settle();

      answer.error(problem(404, ApiProblemDetailsCode.Resource_not_found));
      await settleAfterBack();

      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(toast()).toBeNull();
    });

    it('after a (re)connect with typed changes, a Job that now has an Estimate shows the amber banner, keeps the items and stays', async () => {
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();
      const reads = readJob.mock.calls.length;
      readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));

      await reconnects();

      expect(readJob.mock.calls.length).toBe(reads + 1);
      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(toast()).toBeNull();
    });

    it('after a (re)connect with typed changes, a Job that still takes an Estimate changes nothing', async () => {
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();

      await reconnects();

      expect(url()).toBe(NEW_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
    });

    it('after a (re)connect with nothing typed, a Job that now has an Estimate goes back to the Job with the toast', async () => {
      await openNew();
      readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));

      await reconnects();

      expect(url()).toBe(JOB_URL);
      expect(toast()).toMatchObject(ALREADY_HAS_ESTIMATE);
    });

    it('with nothing typed, a Created Invoice of its Job goes back to the Job with the toast "This job already has an invoice."', async () => {
      await openNew();
      readJob.mockReturnValue(of(JOB_WITH_INVOICE));

      await hubSends(
        documentChanged({ kind: 'invoice', change: 'Created', documentId: 'i-9', jobId: JOB_ID }),
      );

      expect(url()).toBe(JOB_URL);
      expect(toast()).toMatchObject({ message: 'This job already has an invoice.', icon: false });
    });

    it('with typed changes, a Created Invoice of its Job shows the amber banner, keeps the items and stays', async () => {
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();
      readJob.mockReturnValue(of(JOB_WITH_INVOICE));

      await hubSends(
        documentChanged({ kind: 'invoice', change: 'Created', documentId: 'i-9', jobId: JOB_ID }),
      );

      expect(url()).toBe(NEW_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(sheet().items()).toEqual(LINE_ITEMS);
      expect(toast()).toBeNull();
    });

    it('a Created Estimate of another Job, or another change of its Job, changes nothing', async () => {
      await openNew();
      const reads = readJob.mock.calls.length;

      await hubSends(
        estimateChanged({ change: 'Created', documentId: 'e-8', jobId: 'job-2', version: 0 }),
        estimateChanged({ change: 'Edited', documentId: 'e-9', version: 5 }),
      );

      expect(readJob.mock.calls.length).toBe(reads);
      expect(url()).toBe(NEW_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    });

    it("the Created event of the form's own Save waits for it, and the form opens the new Estimate with no banner", async () => {
      const answer = new Subject<EstimateResponse>();
      create.mockReturnValue(answer);
      await openNew();
      sheet().items.set(LINE_ITEMS);
      await settle();
      await tap(button('Save'), 'Save');

      await hubSends(estimateChanged({ change: 'Created', documentId: 'e-1', version: 0 }));

      expect(url()).toBe(NEW_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);

      answer.next(savedEstimate('e-1'));
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(ESTIMATE_URL);
      expect(toast()).toBeNull();
    });
  });
});

describe('DocumentFormPage: live updates of the New estimate form from the Estimates list', () => {
  const LIST_URL = '/more/estimates-and-invoices';
  const FORM_URL = `${LIST_URL}/new-estimate`;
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
            component: EstimatesHost,
            children: [
              formRoute,
              { path: LIST_URL.slice(1), title: 'Estimates & Invoices', component: OtherScreen },
            ],
          },
        ]),
        {
          provide: DocumentFormService,
          useValue: { create: vi.fn(), job: vi.fn(), profile: readProfile, get: vi.fn() },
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

  /** The list, then the form over it, as Add estimate does. */
  async function openForm(): Promise<void> {
    await harness.navigateByUrl(LIST_URL);
    await settle();
    await TestBed.inject(Router).navigateByUrl(FORM_URL, {
      state: returnStateOf({ label: 'Estimates', url: LIST_URL }),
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

  it('with a Job chosen (a change), a Created Estimate of that Job shows the amber banner and keeps the form and the Job', async () => {
    await openForm();
    await choose(DUCTS.description);
    expect(text(jobField()!)).toContain(DUCTS.description);

    await hubSends(
      documentChanged({ kind: 'estimate', change: 'Created', documentId: 'e-9', jobId: DUCTS.id }),
    );

    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(CHANGED_ELSEWHERE);
    expect(text(jobField()!)).toContain(DUCTS.description);
  });

  it('with a Job chosen (a change), a Created Invoice of that Job shows the amber banner and keeps the form and the Job', async () => {
    await openForm();
    await choose(DUCTS.description);

    await hubSends(
      documentChanged({ kind: 'invoice', change: 'Created', documentId: 'i-9', jobId: DUCTS.id }),
    );

    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(CHANGED_ELSEWHERE);
    expect(text(jobField()!)).toContain(DUCTS.description);
  });

  it('with a Job chosen, a Created Estimate of another Job changes nothing', async () => {
    await openForm();
    await choose(DUCTS.description);

    await hubSends(
      documentChanged({ kind: 'estimate', change: 'Created', documentId: 'e-8', jobId: DECK.id }),
    );

    expect(url()).toBe(FORM_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
  });

  it('with no Job chosen, a Created Estimate changes nothing', async () => {
    await openForm();
    const reads = readProfile.mock.calls.length;

    await hubSends(
      documentChanged({ kind: 'estimate', change: 'Created', documentId: 'e-9', jobId: DUCTS.id }),
      documentChanged({ kind: 'estimate', change: 'Created', documentId: 'e-8', jobId: JOB_ID }),
    );

    expect(readProfile.mock.calls.length).toBe(reads);
    expect(url()).toBe(FORM_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(text(jobField()!)).toContain('Choose job');
  });
});
