import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  LineItemRequest,
  EstimateResponse,
  EstimateStatus,
  InvoiceStatus,
  JobResponse,
  JobStatus,
  MeResponse,
  ProviderProfileResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { OVERLAY_EXIT_FALLBACK_MS } from '../../../shared/history/overlay-history';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { ToastKind, ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../../jobs/job.service';
import { JOBS_ROUTES } from '../../jobs/jobs.routes';
import { CatalogItem } from '../../../shared/items/catalog-item';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import { EstimateService } from '../estimate.service';
import { DocumentFormService } from '../../../shared/documents/document-form.service';
import { DocumentSheet } from '../../../shared/documents/document-sheet/document-sheet';
import { DocumentLineItem } from '../../../shared/documents/document-views';
import { ESTIMATES_ROUTES } from '../estimates.routes';
import {
  CATALOG_ITEMS,
  EstimatesHost,
  ITEMS,
  LINE_ITEMS,
  JOB_ID,
  JOB_TITLE,
  ME,
  NO_COMPANY,
  NO_COMPANY_HINT,
  OtherScreen,
  TAX_LINE,
  accessibleName,
  companyProfile,
  controlsNamed,
  estimateJob,
  headerBack,
  headerTitle,
  inOrder,
  isInactive,
  savedEstimate,
  sheetStart,
  text,
} from '../estimates.testing';

/*
 * The new Estimate form (Design Note 4.1-T2 tests, section 4.1; layouts `estimate_new_empty`,
 * `estimate_new_with_items`, `estimate_discard`, `estimate_save_error`, `estimate_saved`) at
 * `/jobs/job-1/estimates/new`, opened over the Job screen, with the real screen header, the real Estimate routes and
 * the real Job screen behind it. The server is stubbed at `EstimateService` and `JobService`, `/api/me` at a
 * `CurrentUserService` stub. Line items come through the Estimate sheet's `items` model until the picker of 4.2
 * (decision B1). Everything is found by role, accessible name and visible text; only the two decorative empty rows by
 * the class `empty-row`.
 *
 * Red by design until the build (4.1-T2, step 3).
 */

const NOW: VisitNow = { date: '2026-12-01', time: '09:00' };
const FORM_URL = `/jobs/${JOB_ID}/estimates/new`;
const JOB_URL = `/jobs/${JOB_ID}`;
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";
const LOAD_ERROR = "Couldn't load. Check your signal and try again.";
const CHANGED_ELSEWHERE = 'This was changed on another device. Reload to see the latest.';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

type Create = (jobId: string, items: readonly LineItemRequest[]) => Observable<EstimateResponse>;

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function lockedBy(code: ApiFieldErrorCode): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'jobId', code }],
  };
}

function changedElsewhere(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 409,
    code: ApiProblemDetailsCode.Resource_changed_elsewhere,
  };
}

function alreadyExists(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 409,
    code: ApiProblemDetailsCode.Estimate_already_exists,
  };
}

/** The Job was deleted: `404 resource.not_found`, the problem body the generated client throws. */
function notFound(): unknown {
  return { type: 't', title: 'x', status: 404, code: ApiProblemDetailsCode.Resource_not_found };
}

/** A `404` with no problem body (routing or a proxy, not the Job): a `SwaggerException`. */
function bareNotFound(): unknown {
  return new SwaggerException('x', 404, '', {}, null);
}

/** The Job with an Estimate (Design Note 4.5-T1: it takes no new one). */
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

const ALREADY_HAS_ESTIMATE = 'This job already has an estimate.';
const JOB_NOT_FOUND = 'This job no longer exists.';

describe('DocumentFormPage', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let create: ReturnType<typeof vi.fn<Create>>;
  let getEstimate: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let readJob: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let jobScreenGet: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let listItems: ReturnType<typeof vi.fn<() => Observable<CatalogItem[]>>>;
  let user: WritableSignal<MeResponse | null>;
  let reloadMe: ReturnType<typeof vi.fn<() => Promise<void>>>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: OtherScreen } : route,
  );

  beforeEach(async () => {
    create = vi.fn();
    getEstimate = vi.fn((id: string) => of(savedEstimate(id)));
    readJob = vi.fn(() => of(estimateJob()));
    readProfile = vi.fn(() => of(companyProfile()));
    jobScreenGet = vi.fn(() => of(estimateJob()));
    listItems = vi.fn(() => of([...CATALOG_ITEMS]));
    user = signal<MeResponse | null>(ME);
    reloadMe = vi.fn(() => Promise.resolve());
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
          useValue: { create, get: getEstimate, job: readJob, profile: readProfile },
        },
        // The form's calls; the Estimate screen it opens after Save reads through the same stub.
        { provide: EstimateService, useExisting: DocumentFormService },
        { provide: JobService, useValue: { get: jobScreenGet } },
        {
          provide: CatalogItemService,
          useValue: { list: listItems, create: vi.fn(), update: vi.fn(), get: vi.fn() },
        },
        // The Job screen asks the shell's history for `backTo`; this test has no shell.
        { provide: APP_HISTORY, useValue: { backTo: () => Promise.resolve(true) } },
        {
          provide: CurrentUserService,
          useValue: {
            user: user.asReadonly(),
            loaded: signal(true).asReadonly(),
            timeZoneId: signal(ME.timeZoneId).asReadonly(),
            reload: reloadMe,
          },
        },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    location = TestBed.inject(Location) as SpyLocation;
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  /** The toast of the host, which stands in for the shell and outlives the form. */
  function toast(): string | undefined {
    const host = harness.fixture.debugElement.query(By.directive(EstimatesHost));
    return host.injector.get(ToastService).toast()?.message;
  }

  /** The kind of the toast on screen, which sets its icon (BUG-066). */
  function toastKind(): ToastKind | undefined {
    const host = harness.fixture.debugElement.query(By.directive(EstimatesHost));
    return host.injector.get(ToastService).toast()?.kind;
  }

  /**
   * Makes the way back to the Job not happen: the step back is skipped (the same URL again), as a navigation that does
   * not end. The host (the shell's stand-in) must exist, so call it after the first navigation.
   */
  function stallWayBack() {
    const router = TestBed.inject(Router);
    return vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(EstimatesHost))
          .injector.get(AppHistoryService),
        'back',
      )
      .mockImplementation(() => void router.navigateByUrl(router.url));
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  /** Lets the router handle a popstate (browser Back): it reacts to it in a `setTimeout`. */
  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** Opens the Job screen, then the form over it, as Add estimate does. */
  async function openForm(): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(FORM_URL);
    await settle();
  }

  /** Puts Line items on the form straight through the Estimate sheet (the picker has its own tests below). */
  async function giveItems(items: readonly DocumentLineItem[] = LINE_ITEMS): Promise<void> {
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(sheet, 'the Estimate sheet on the form').not.toBeNull();
    (sheet.componentInstance as DocumentSheet).items.set(items);
    await settle();
  }

  function button(name: string): HTMLElement | null {
    return controlsNamed(root(), name)[0] ?? null;
  }

  /** Taps `control`; a missing one fails the test on an assertion, not on a null. */
  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function save(): HTMLElement {
    const found = button('Save');
    expect(found, 'Save').not.toBeNull();
    return found!;
  }

  /** The "Discard changes?" confirm dialog, when it shows. */
  function discardDialog(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === 'Discard changes?',
      ) ?? null
    );
  }

  /** The deepest active route's `data`. */
  function routeData(): Record<string, unknown> {
    let route: ActivatedRouteSnapshot = TestBed.inject(Router).routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.data;
  }

  function total(label: string, amount: string): RegExp {
    return new RegExp(`${label}\\s*\\${amount}`);
  }

  it('reads the Job and the profile once, with "‹ Job", the title "New estimate", no bell, on a full-screen route', async () => {
    await openForm();

    expect(readJob).toHaveBeenCalledOnce();
    expect(readJob).toHaveBeenCalledWith(JOB_ID);
    expect(readProfile).toHaveBeenCalledOnce();
    expect(readProfile).toHaveBeenCalledWith(ME.providerId);
    expect(headerTitle(root())).toBe('New estimate');
    expect(TestBed.inject(Title).getTitle()).toBe('New estimate');
    expect(headerBack(root(), 'Job')).not.toBeNull();
    expect(controlsNamed(root(), 'Notifications')).toHaveLength(0);
    expect(routeData()['fullScreen']).toBe(true);
  });

  it('shows the sheet top to bottom as in the layouts, with "Number and date after Save", then Cancel and Save', async () => {
    await openForm();

    const whole = text(root());
    const order = [
      'Green Lawn Care',
      '(555) 014-2290',
      '(555) 014-7731',
      '77 Birch Road, Springfield, IL 62704',
      'Estimate',
      'Number and date after Save',
      JOB_TITLE,
      'For',
      'Maple Grove Townhomes',
      '418 Cedar Lane, Springfield, IL 62704',
      '(555) 013-4472',
      'Items',
      'Choose items',
      'Subtotal',
      // 4.3-T2: no tax line with no Line items (Design Note 4.3-T2 tests, section 4.4).
      'Total',
      'Cancel',
      'Save',
    ];
    expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
      true,
    );
  });

  // Added in BUG-065 (Design Note BUG-065): no Document header until the Company profile is saved.
  it('with no business name and no logo shows the hint in place of the company block, then "Estimate" and "Number and date after Save"', async () => {
    readProfile.mockReturnValue(of(companyProfile(NO_COMPANY)));
    await openForm();

    const start = sheetStart(root());
    expect(start, 'the sheet').not.toBeNull();
    expect(text(start!)).toBe(NO_COMPANY_HINT);
    const heading = start!.nextElementSibling as HTMLElement;
    expect(text(heading)).toBe('Estimate');
    expect(text(heading.nextElementSibling as HTMLElement)).toBe('Number and date after Save');
  });

  it('shows the initials with no logo, and the logo image from logoUrl when there is one', async () => {
    await openForm();
    expect(text(root())).toContain('GL');
    expect(root().querySelector('img')).toBeNull();

    readProfile.mockReturnValue(
      of(companyProfile({ logoUrl: 'https://blob.example.com/logos/p-1.png?sig=x' })),
    );
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(FORM_URL);
    await settle();

    const logo = root().querySelector<HTMLImageElement>('img');
    expect(logo).not.toBeNull();
    expect(logo!.getAttribute('src')).toBe('https://blob.example.com/logos/p-1.png?sig=x');
  });

  // Changed in 4.3-T2 (Design Note 4.3-T2 tests, section 4.4): the "Tax $0.00" placeholder row is gone.
  it('with no Line items shows two empty rows, Subtotal and Total $0.00 with no tax line, and Save inactive', async () => {
    await openForm();

    expect(root().querySelectorAll('.empty-row')).toHaveLength(2);
    const whole = text(root());
    expect(whole).toMatch(total('Subtotal', '$0.00'));
    expect(whole).not.toMatch(TAX_LINE);
    expect(whole).toMatch(total('Total', '$0.00'));
    expect(button('Choose items')).not.toBeNull();
    expect(isInactive(save())).toBe(true);
  });

  it("takes the Customer's name, address and phone from the Job and offers no way to change them or the Job", async () => {
    await openForm();

    const whole = text(root());
    expect(whole).toContain('Maple Grove Townhomes');
    expect(whole).toContain('418 Cedar Lane, Springfield, IL 62704');
    expect(whole).toContain('(555) 013-4472');
    expect(
      root().querySelectorAll(
        'input, textarea, select, [role="textbox"], [role="combobox"], [contenteditable="true"]',
      ),
    ).toHaveLength(0);
    for (const name of ['Choose customer', 'Choose job', 'Change']) {
      expect(controlsNamed(root(), name), name).toHaveLength(0);
    }
  });

  it('leaves the phone out of the For card when the Customer has none', async () => {
    readJob.mockReturnValue(
      of(estimateJob({ customer: { ...estimateJob().customer, phone: undefined } })),
    );

    await openForm();

    const whole = text(root());
    expect(whole).toContain('Maple Grove Townhomes');
    expect(whole).toContain('418 Cedar Lane, Springfield, IL 62704');
    expect(whole).not.toContain('(555) 013-4472');
  });

  // Changed in 4.3-T2 (Design Note 4.3-T2 tests, section 4.4): the tax line at the profile's 8.25%.
  it('with Line items makes Save active, with Subtotal $275.00, "Sales tax (8.25%)" $7.43, Total $282.43 and no empty rows', async () => {
    await openForm();

    await giveItems();

    expect(isInactive(save())).toBe(false);
    const whole = text(root());
    expect(whole).toMatch(total('Subtotal', '$275.00'));
    expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
    expect(whole).toMatch(total('Total', '$282.43'));
    expect(root().querySelectorAll('.empty-row')).toHaveLength(0);
  });

  it('Save sends the Line items for this Job once, and a second tap while it is on its way sends nothing', async () => {
    const answer = new Subject<EstimateResponse>();
    create.mockReturnValue(answer);
    await openForm();
    await giveItems();

    await tap(save(), 'Save');
    await tap(save(), 'Save');

    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(JOB_ID, ITEMS);

    answer.next(savedEstimate());
    answer.complete();
    await settle();

    expect(create).toHaveBeenCalledOnce();
  });

  it('after Save opens the read-only Estimate with "‹ Job", "Estimate E-0001", Pending and the Created date, sending nothing more', async () => {
    create.mockReturnValue(of(savedEstimate()));
    await openForm();
    await giveItems();

    await tap(save(), 'Save');

    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-1`);
    // Changed in 4.6-T2 (Design Note 4.6-T2 tests, section 4.5): the Estimate screen's title is "Estimate E-0001".
    expect(headerTitle(root())).toBe('Estimate E-0001');
    expect(headerBack(root(), 'Job')).not.toBeNull();
    const whole = text(root());
    expect(whole).toContain('Estimate E-0001');
    expect(whole).toContain('Pending');
    expect(whole).toContain('Created 12/01/2026');
    expect(whole).not.toContain('Sent');
    for (const name of ['Cancel', 'Save', 'Choose items']) {
      expect(controlsNamed(root(), name), name).toHaveLength(0);
    }
    expect(create).toHaveBeenCalledOnce();
  });

  it('Back from the saved Estimate opens the Job, not the form', async () => {
    create.mockReturnValue(of(savedEstimate()));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-1`);

    location.back();
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
  });

  it('Cancel with no changes closes the form at once, with no dialog', async () => {
    await openForm();

    await tap(button('Cancel'), 'Cancel');

    expect(discardDialog()).toBeNull();
    expect(url()).toBe(JOB_URL);
  });

  it('Cancel with changes asks "Discard changes?" with Keep editing first; Keep editing keeps the form, Discard closes it', async () => {
    await openForm();
    await giveItems();

    await tap(button('Cancel'), 'Cancel');

    const dialog = discardDialog();
    expect(dialog).not.toBeNull();
    expect(
      [...dialog!.querySelectorAll('button')].map((candidate) => accessibleName(candidate)),
    ).toEqual(['Keep editing', 'Discard']);

    await tap(controlsNamed(dialog!, 'Keep editing')[0], 'Keep editing');

    expect(discardDialog()).toBeNull();
    expect(url()).toBe(FORM_URL);
    expect(text(root())).toMatch(total('Subtotal', '$275.00'));

    await tap(button('Cancel'), 'Cancel');
    await tap(controlsNamed(discardDialog()!, 'Discard')[0], 'Discard');

    expect(url()).toBe(JOB_URL);
  });

  it('"‹ Job" asks "Discard changes?" with changes, and closes the form at once with none', async () => {
    await openForm();
    await giveItems();

    await tap(headerBack(root(), 'Job'), '‹ Job');

    expect(discardDialog()).not.toBeNull();
    expect(url()).toBe(FORM_URL);

    await tap(controlsNamed(discardDialog()!, 'Keep editing')[0], 'Keep editing');
    await giveItems([]);
    await tap(headerBack(root(), 'Job'), '‹ Job');

    expect(discardDialog()).toBeNull();
    expect(url()).toBe(JOB_URL);
  });

  it('Back asks "Discard changes?" with changes and stays on the form; with none it returns to the Job', async () => {
    await openForm();
    await giveItems();

    location.back();
    await settleAfterBack();

    expect(discardDialog()).not.toBeNull();
    expect(url()).toBe(FORM_URL);

    await tap(controlsNamed(discardDialog()!, 'Keep editing')[0], 'Keep editing');
    await giveItems([]);
    location.back();
    await settleAfterBack();

    expect(discardDialog()).toBeNull();
    expect(url()).toBe(JOB_URL);
  });

  it('with no signal shows "Couldn\'t save…" with Try again and keeps the items; Try again sends them again', async () => {
    create.mockReturnValueOnce(throwError(offline)).mockReturnValueOnce(of(savedEstimate()));
    await openForm();
    await giveItems();

    await tap(save(), 'Save');

    expect(url()).toBe(FORM_URL);
    const whole = text(root());
    expect(whole).toContain(SAVE_ERROR);
    expect(whole).toMatch(total('Subtotal', '$275.00'));
    expect(isInactive(save())).toBe(false);
    await tap(button('Try again'), 'Try again');

    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenLastCalledWith(JOB_ID, ITEMS);
    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-1`);
  });

  it('on job.locked or job.completed_locked closes the form with no banner and the Job is read again', async () => {
    for (const code of [ApiFieldErrorCode.Job_locked, ApiFieldErrorCode.Job_completed_locked]) {
      create.mockReturnValue(throwError(() => lockedBy(code)));
      await openForm();
      await giveItems();
      const readsBefore = jobScreenGet.mock.calls.length;

      save().click();
      await settle();

      expect(url(), code).toBe(JOB_URL);
      expect(text(root()), code).not.toContain("Couldn't save");
      expect(jobScreenGet.mock.calls.length, code).toBeGreaterThan(readsBefore);
      expect(toast(), code).toBeUndefined();
    }
  });

  // Design Note 4.5-T1: a Job with an Invoice takes no Estimate; the form leaves as it does for job.locked and says why.
  it('on job.invoiced on jobId closes the form with no banner, the Job is read again and the toast says "This job already has an invoice."', async () => {
    create.mockReturnValue(throwError(() => lockedBy(ApiFieldErrorCode.Job_invoiced)));
    await openForm();
    await giveItems();
    const readsBefore = jobScreenGet.mock.calls.length;

    save().click();
    await settle();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain("Couldn't save");
    expect(jobScreenGet.mock.calls.length).toBeGreaterThan(readsBefore);
    expect(toast()).toBe('This job already has an invoice.');
    expect(toastKind()).toBe('changed');
  });

  it('on job.invoiced shows no toast while the way back to the Job does not happen, and the form stays', async () => {
    create.mockReturnValue(throwError(() => lockedBy(ApiFieldErrorCode.Job_invoiced)));
    await openForm();
    await giveItems();
    const router = TestBed.inject(Router);
    // The step back is skipped (the same URL again), as a navigation that does not end.
    const back = vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(EstimatesHost))
          .injector.get(AppHistoryService),
        'back',
      )
      .mockImplementation(() => void router.navigateByUrl(router.url));

    try {
      save().click();
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(url()).toBe(FORM_URL);
      expect(toast()).toBeUndefined();
    } finally {
      back.mockRestore();
    }
  });

  // Changed in #634 (Story 4.5, decision A1): the form goes back to the Job, as the Invoice form does, not to its Estimate.
  it('on estimate.already_exists goes back to the Job with no banner and no second read of the Job, and the toast "This job already has an estimate." with the blue "i"', async () => {
    create.mockReturnValue(throwError(alreadyExists));
    await openForm();
    await giveItems();
    jobScreenGet.mockReturnValue(of(JOB_WITH_ESTIMATE));
    const readsBefore = jobScreenGet.mock.calls.length;

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(readJob).toHaveBeenCalledOnce();
    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain("Couldn't save");
    expect(jobScreenGet.mock.calls.length).toBeGreaterThan(readsBefore);
    expect(toast()).toBe(ALREADY_HAS_ESTIMATE);
    expect(toastKind()).toBe('changed');
  });

  it('on estimate.already_exists shows no toast while the way back to the Job does not happen, and the form stays with its items', async () => {
    create.mockReturnValue(throwError(alreadyExists));
    await openForm();
    await giveItems();
    const back = stallWayBack();

    try {
      await tap(save(), 'Save');

      expect(back).toHaveBeenCalledOnce();
      expect(url()).toBe(FORM_URL);
      expect(toast()).toBeUndefined();
      expect(text(root())).not.toContain(SAVE_ERROR);
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));
      expect(isInactive(save())).toBe(false);
    } finally {
      back.mockRestore();
    }
    expect(readJob).toHaveBeenCalledOnce();
  });

  // #634 (Story 4.5): a deleted Job's 404 by its code goes back to the Job, which says it no longer exists.
  it('on 404 resource.not_found (the Job was deleted) goes back to the Job with no banner and no toast', async () => {
    create.mockReturnValue(throwError(notFound));
    await openForm();
    await giveItems();
    jobScreenGet.mockReturnValue(throwError(notFound));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain("Couldn't save");
    expect(text(root())).toContain(JOB_NOT_FOUND);
    expect(toast()).toBeUndefined();
  });

  it('on a bare 404 with no problem body shows "Couldn\'t save…" with Try again and keeps the items', async () => {
    create.mockReturnValue(throwError(bareNotFound));
    await openForm();
    await giveItems();

    await tap(save(), 'Save');

    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(SAVE_ERROR);
    expect(button('Try again')).not.toBeNull();
    expect(text(root())).toMatch(total('Subtotal', '$275.00'));
  });

  // Design Note 4.1-T2 build, decision 4 (developer decision D1): the amber banner with Reload, the items kept.
  // Changed in #634 (Story 4.5, decision A1): a Job that now has an Estimate goes back to the Job with the toast.
  it('on resource.changed_elsewhere shows the amber banner with Reload and keeps the items; Reload reads the Job, then Save opens the Estimate, or goes back to a Job that now has an Estimate with the toast', async () => {
    create
      .mockReturnValueOnce(throwError(changedElsewhere))
      .mockReturnValueOnce(of(savedEstimate()));
    await openForm();
    await giveItems();

    await tap(save(), 'Save');

    expect(url()).toBe(FORM_URL);
    const whole = text(root());
    expect(whole).toContain(CHANGED_ELSEWHERE);
    expect(whole).not.toContain("Couldn't save");
    expect(whole).toMatch(total('Subtotal', '$275.00'));

    // A failed read keeps the banner, and Reload can be tapped again.
    readJob.mockReturnValueOnce(throwError(offline));
    await tap(button('Reload'), 'Reload');

    expect(readJob).toHaveBeenCalledTimes(2);
    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(CHANGED_ELSEWHERE);

    await tap(button('Reload'), 'Reload');

    expect(readJob).toHaveBeenCalledTimes(3);
    expect(url()).toBe(FORM_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(text(root())).toMatch(total('Subtotal', '$275.00'));

    await tap(save(), 'Save');

    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenLastCalledWith(JOB_ID, ITEMS);
    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-1`);

    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    expect(text(root())).toContain(CHANGED_ELSEWHERE);
    readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));
    jobScreenGet.mockReturnValue(of(JOB_WITH_ESTIMATE));

    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(toast()).toBe(ALREADY_HAS_ESTIMATE);
    expect(toastKind()).toBe('changed');
  });

  // #634 (Stories 4.5 and 5.2): Reload of a deleted Job no longer hangs on the banner.
  it('Reload of the conflict banner on a Job that was deleted (404) goes back to the Job with no banner and no toast', async () => {
    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    readJob.mockReturnValue(throwError(notFound));
    jobScreenGet.mockReturnValue(throwError(notFound));

    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(text(root())).toContain(JOB_NOT_FOUND);
    expect(toast()).toBeUndefined();
    expect(create).toHaveBeenCalledOnce();
  });

  it('Reload of the conflict banner on a Job that was deleted (404) keeps the banner and shows no toast while the way back does not happen', async () => {
    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    readJob.mockReturnValue(throwError(notFound));
    const back = stallWayBack();

    try {
      await tap(button('Reload'), 'Reload');

      expect(back).toHaveBeenCalledOnce();
      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));
      expect(toast()).toBeUndefined();
    } finally {
      back.mockRestore();
    }
  });

  // After the review of #634 (decision C2): a 404 with no body is not the Job's answer, so the typed items stay.
  it('Reload of the conflict banner whose Job read answers a 404 with no body keeps the banner and the items, with no way back tried', async () => {
    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    readJob.mockReturnValue(throwError(bareNotFound));
    const back = stallWayBack();

    try {
      await tap(button('Reload'), 'Reload');

      expect(back).not.toHaveBeenCalled();
      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));
      expect(toast()).toBeUndefined();
    } finally {
      back.mockRestore();
    }
  });

  it('on 404 resource.not_found shows no toast while the way back to the Job does not happen, and the form stays with its items', async () => {
    create.mockReturnValue(throwError(notFound));
    await openForm();
    await giveItems();
    const back = stallWayBack();

    try {
      await tap(save(), 'Save');

      expect(back).toHaveBeenCalledOnce();
      expect(url()).toBe(FORM_URL);
      expect(toast()).toBeUndefined();
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));
      expect(isInactive(save())).toBe(false);
    } finally {
      back.mockRestore();
    }
  });

  it('when the navigation to the saved Estimate does not happen, keeps the form: a second Save sends again and Back asks "Discard changes?"', async () => {
    create.mockReturnValue(of(savedEstimate()));
    await openForm();
    await giveItems();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValueOnce(false);

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(navigate).toHaveBeenCalledOnce();
    expect(url()).toBe(FORM_URL);

    location.back();
    await settleAfterBack();

    expect(discardDialog()).not.toBeNull();
    expect(url()).toBe(FORM_URL);

    await tap(controlsNamed(discardDialog()!, 'Keep editing')[0], 'Keep editing');
    await tap(save(), 'Save');

    expect(create).toHaveBeenCalledTimes(2);
    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-1`);
  });

  // Mentor's review of PR #369, point 1: `exit()` must not wait for the router for ever.
  it('when the router never answers the step back over the Back entry, the form works again after a few seconds', async () => {
    create.mockReturnValue(of(savedEstimate()));
    await openForm();
    await giveItems();
    const back = vi.spyOn(location, 'back').mockImplementation(() => undefined);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValueOnce(false);
    vi.useFakeTimers();
    try {
      save().click();
      harness.detectChanges();
      await vi.advanceTimersByTimeAsync(0);
      harness.detectChanges();

      expect(back).toHaveBeenCalledOnce();
      expect(navigate).not.toHaveBeenCalled();
      expect(isInactive(save()), 'Save while waiting for the router').toBe(true);

      await vi.advanceTimersByTimeAsync(OVERLAY_EXIT_FALLBACK_MS);
      harness.detectChanges();

      expect(navigate).toHaveBeenCalledOnce();
      expect(isInactive(save()), 'Save after the fallback').toBe(false);
    } finally {
      vi.useRealTimers();
      back.mockRestore();
      navigate.mockRestore();
    }
    // The app is stable again: the pending task of the step back is released.
    await settle();

    // The step back that never came is not waited for any more: the next real Back is the Provider's.
    location.back();
    await settleAfterBack();
    expect(discardDialog(), 'Back after the fallback').not.toBeNull();
    expect(url()).toBe(FORM_URL);
    await tap(controlsNamed(discardDialog()!, 'Keep editing')[0], 'Keep editing');
    await tap(button('Cancel'), 'Cancel');
    expect(discardDialog()).not.toBeNull();
    await tap(controlsNamed(discardDialog()!, 'Keep editing')[0], 'Keep editing');
    await tap(save(), 'Save');

    expect(create).toHaveBeenCalledTimes(2);
    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-1`);
  });

  // Mentor's review of PR #369, point 2: the conflict comes from the profile too, so Reload reads both.
  it('Reload of the conflict banner reads the profile again, and the company block shows the new one', async () => {
    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    expect(text(root())).toContain(CHANGED_ELSEWHERE);
    readProfile.mockReturnValue(
      of(companyProfile({ businessName: 'Green Lawn & Garden', phones: ['5550149900'] })),
    );

    await tap(button('Reload'), 'Reload');

    expect(readProfile).toHaveBeenCalledTimes(2);
    const whole = text(root());
    expect(whole).not.toContain(CHANGED_ELSEWHERE);
    expect(whole).toContain('Green Lawn & Garden');
    expect(whole).toContain('(555) 014-9900');
    expect(whole).not.toContain('(555) 014-2290');
    expect(whole).toMatch(total('Subtotal', '$275.00'));
  });

  // Mentor's review of PR #369, point 3: a Job that takes no new Estimate is checked when the form opens.
  for (const status of [JobStatus.Canceled, JobStatus.Completed]) {
    it(`opened on a ${status} Job goes back to the Job with no banner, and Back does not return to the form`, async () => {
      readJob.mockReturnValue(of(estimateJob({ status })));
      jobScreenGet.mockReturnValue(of(estimateJob({ status })));

      await openForm();
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
      expect(text(root())).not.toContain("Couldn't");
      expect(controlsNamed(root(), 'Save')).toHaveLength(0);

      // Back from the Job reaches the page before it (the start page here), not the form.
      location.back();
      await settleAfterBack();
      expect(url()).toBe('/');
      expect(create).not.toHaveBeenCalled();
    });
  }

  // Design Note 5.2-T2: a Job with an Invoice takes no Estimate (canAddEstimate's hasInvoice).
  it('opened on an Active Job with an Invoice and no Estimate goes back to the Job with no sheet and no Save, and the toast "This job already has an invoice."', async () => {
    const invoiced = estimateJob({
      invoice: {
        id: 'i-9',
        number: 'I-0001',
        status: InvoiceStatus.Pending,
        createdOn: '2026-12-01',
        subtotal: 275,
        total: 275,
        version: 0,
      },
    });
    readJob.mockReturnValue(of(invoiced));
    jobScreenGet.mockReturnValue(of(invoiced));

    await openForm();
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain("Couldn't");
    expect(root().querySelector('app-document-sheet')).toBeNull();
    expect(controlsNamed(root(), 'Save')).toHaveLength(0);
    expect(create).not.toHaveBeenCalled();
    expect(toast()).toBe('This job already has an invoice.');
  });

  // Changed in #634 (Story 4.5, decision A1): the way away from a Job with an Estimate is back to the Job.
  it('when the way back from a Job with an Estimate does not happen, shows "Couldn\'t load…" and no toast; Try again reads the Job again', async () => {
    readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));
    await harness.navigateByUrl(JOB_URL);
    await settle();
    const back = stallWayBack();
    try {
      await harness.navigateByUrl(FORM_URL);
      await settle();
      await settleAfterBack();
      expect(back).toHaveBeenCalled();
    } finally {
      back.mockRestore();
    }

    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(LOAD_ERROR);
    expect(controlsNamed(root(), 'Choose items')).toHaveLength(0);
    expect(toast()).toBeUndefined();

    readJob.mockReturnValue(of(estimateJob()));
    await tap(button('Try again'), 'Try again');

    expect(url()).toBe(FORM_URL);
    expect(text(root())).not.toContain(LOAD_ERROR);
    expect(text(root())).toContain(JOB_TITLE);
  });

  it('Reload of the conflict banner on a Job now Canceled goes back to the Job with no banner, as Save does', async () => {
    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    readJob.mockReturnValue(of(estimateJob({ status: JobStatus.Canceled })));
    jobScreenGet.mockReturnValue(of(estimateJob({ status: JobStatus.Canceled })));

    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(create).toHaveBeenCalledOnce();
  });

  it('Reload of the conflict banner on a Job that now has an Invoice goes back to the Job with the toast "This job already has an invoice."', async () => {
    const invoiced = estimateJob({
      invoice: {
        id: 'i-9',
        number: 'I-0001',
        status: InvoiceStatus.Pending,
        createdOn: '2026-12-01',
        subtotal: 275,
        total: 275,
        version: 0,
      },
    });
    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    readJob.mockReturnValue(of(invoiced));
    jobScreenGet.mockReturnValue(of(invoiced));

    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(create).toHaveBeenCalledOnce();
    expect(toast()).toBe('This job already has an invoice.');
  });

  // Changed in #634 (Story 4.5, decision A1): back to the Job with the toast, not to its Estimate.
  it('Reload of the conflict banner keeps the banner when the profile cannot be read, but still goes back to a Job that now has an Estimate, with the toast', async () => {
    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');

    readProfile.mockReturnValueOnce(throwError(offline));
    await tap(button('Reload'), 'Reload');

    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(CHANGED_ELSEWHERE);
    expect(text(root())).toMatch(total('Subtotal', '$275.00'));

    readProfile.mockReturnValueOnce(throwError(offline));
    readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));
    jobScreenGet.mockReturnValue(of(JOB_WITH_ESTIMATE));
    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(toast()).toBe(ALREADY_HAS_ESTIMATE);
  });

  it('Reload of the conflict banner on a Job that now has an Estimate shows no toast while the way back does not happen, and keeps the banner', async () => {
    create.mockReturnValueOnce(throwError(changedElsewhere));
    await openForm();
    await giveItems();
    await tap(save(), 'Save');
    readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));
    const back = stallWayBack();

    try {
      await tap(button('Reload'), 'Reload');

      expect(back).toHaveBeenCalledOnce();
      expect(url()).toBe(FORM_URL);
      expect(toast()).toBeUndefined();
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));
    } finally {
      back.mockRestore();
    }
  });

  it('opened directly on a Canceled Job opens the Job in place of the form', async () => {
    readJob.mockReturnValue(of(estimateJob({ status: JobStatus.Canceled })));
    jobScreenGet.mockReturnValue(of(estimateJob({ status: JobStatus.Canceled })));

    await harness.navigateByUrl(FORM_URL);
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain("Couldn't");
  });

  // Changed in #634 (Story 4.5, decision A1): the Job, with the toast, as the Invoice form does; not its Estimate.
  it('opened on a Job that already has an Estimate goes back to the Job with no sheet, the toast "This job already has an estimate." with the blue "i", and Back does not return to the form', async () => {
    readJob.mockReturnValue(of(JOB_WITH_ESTIMATE));
    jobScreenGet.mockReturnValue(of(JOB_WITH_ESTIMATE));

    await openForm();
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(getEstimate).not.toHaveBeenCalled();
    expect(root().querySelector('app-document-sheet')).toBeNull();
    expect(controlsNamed(root(), 'Save')).toHaveLength(0);
    expect(text(root())).not.toContain("Couldn't");
    expect(toast()).toBe(ALREADY_HAS_ESTIMATE);
    expect(toastKind()).toBe('changed');

    location.back();
    await settleAfterBack();

    expect(url()).not.toBe(FORM_URL);
    expect(create).not.toHaveBeenCalled();
  });

  // #634 (decision A1): only an Active Job says why; a Canceled or Completed one, even with an Estimate, does not.
  for (const status of [JobStatus.Canceled, JobStatus.Completed]) {
    it(`opened on a ${status} Job that has an Estimate goes back to the Job with no toast`, async () => {
      const shown = estimateJob({ status, estimate: JOB_WITH_ESTIMATE.estimate });
      readJob.mockReturnValue(of(shown));
      jobScreenGet.mockReturnValue(of(shown));

      await openForm();
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
      expect(getEstimate).not.toHaveBeenCalled();
      expect(toast()).toBeUndefined();
    });
  }

  // #634 (case 6): a Job deleted meanwhile, as on return from Tax & Time zone.
  it('opened on a Job that was deleted (404) goes back to the Job with no "Couldn\'t load…" and no toast, and the Job says it no longer exists', async () => {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    readJob.mockReturnValue(throwError(notFound));
    jobScreenGet.mockReturnValue(throwError(notFound));

    await harness.navigateByUrl(FORM_URL);
    await settle();
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain(LOAD_ERROR);
    expect(text(root())).toContain(JOB_NOT_FOUND);
    expect(root().querySelector('app-document-sheet')).toBeNull();
    expect(toast()).toBeUndefined();
  });

  // Changed after the review of #634 (decision C2): the failed load says the Job is gone, and Try again goes back.
  it('opened on a Job that was deleted (404), when the way back does not happen, says "This job no longer exists." with Try again and no toast; Try again goes back to the Job', async () => {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    readJob.mockReturnValue(throwError(notFound));
    jobScreenGet.mockReturnValue(throwError(notFound));
    const back = stallWayBack();

    try {
      await harness.navigateByUrl(FORM_URL);
      await settle();
      await settleAfterBack();

      expect(back).toHaveBeenCalled();
      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(JOB_NOT_FOUND);
      expect(text(root())).not.toContain(LOAD_ERROR);
      expect(button('Try again')).not.toBeNull();
      expect(toast()).toBeUndefined();
    } finally {
      back.mockRestore();
    }

    await tap(button('Try again'), 'Try again');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).toContain(JOB_NOT_FOUND);
    expect(root().querySelector('app-document-sheet')).toBeNull();
  });

  // After the review of #634 (decision C2): only the Job's `404 resource.not_found` means the Job was deleted.
  it('opened on a Job whose read answers a 404 with no body shows "Couldn\'t load…" with Try again and stays, with no way back tried', async () => {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    readJob.mockReturnValue(throwError(bareNotFound));
    const back = stallWayBack();

    try {
      await harness.navigateByUrl(FORM_URL);
      await settle();
      await settleAfterBack();

      expect(back).not.toHaveBeenCalled();
      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(LOAD_ERROR);
      expect(button('Try again')).not.toBeNull();
      expect(toast()).toBeUndefined();
    } finally {
      back.mockRestore();
    }
  });

  it('opened when the profile read answers 404 resource.not_found shows "Couldn\'t load…" with Try again and stays: only the Job read means a deleted Job', async () => {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    readProfile.mockReturnValue(throwError(notFound));
    const back = stallWayBack();

    try {
      await harness.navigateByUrl(FORM_URL);
      await settle();
      await settleAfterBack();

      expect(back).not.toHaveBeenCalled();
      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(LOAD_ERROR);
      expect(button('Try again')).not.toBeNull();
    } finally {
      back.mockRestore();
    }
  });

  it('opened on an Active Job with no Estimate shows the form and stays on it', async () => {
    await openForm();
    await settleAfterBack();

    expect(url()).toBe(FORM_URL);
    expect(text(root())).toContain(JOB_TITLE);
    expect(button('Save')).not.toBeNull();
  });

  it('when /api/me gives no Provider id shows "Couldn\'t load…" and reads nothing; Try again reads /api/me again', async () => {
    user.set({ ...ME, providerId: undefined as unknown as string });

    await openForm();

    expect(text(root())).toContain(LOAD_ERROR);
    expect(readJob).not.toHaveBeenCalled();
    expect(readProfile).not.toHaveBeenCalled();

    await tap(button('Try again'), 'Try again');

    expect(reloadMe).toHaveBeenCalledOnce();
  });

  it('when the Job cannot be read shows "Couldn\'t load…" with Try again and no active Save; Try again shows the form', async () => {
    readJob.mockReturnValueOnce(throwError(offline));

    await openForm();

    expect(text(root())).toContain(LOAD_ERROR);
    expect(text(root())).not.toContain(JOB_TITLE);
    const saveNow = button('Save');
    expect(saveNow === null || isInactive(saveNow)).toBe(true);
    await tap(button('Try again'), 'Try again');

    expect(readJob).toHaveBeenCalledTimes(2);
    expect(text(root())).toContain(JOB_TITLE);
  });

  describe('Line items (Design Note 4.2-T3)', () => {
    /** The Item picker's dialog, when it is open. */
    function picker(): HTMLElement | null {
      return root().querySelector<HTMLElement>('app-item-picker');
    }

    /** A button of the open picker (its Save is not the form's Save). */
    function pickerButton(name: string): HTMLElement {
      const found = controlsNamed(picker()!, name)[0];
      expect(found, `${name} in the picker`).toBeTruthy();
      return found;
    }

    function pickerRow(name: string): HTMLElement {
      const found = [...picker()!.querySelectorAll<HTMLElement>('[role="checkbox"]')].find(
        (candidate) => text(candidate).includes(name),
      );
      expect(found, `${name} in the picker`).toBeTruthy();
      return found!;
    }

    /** Opens the picker, ticks the items in this order and saves them. */
    async function addThrough(...names: string[]): Promise<void> {
      await tap(button('Choose items'), 'Choose items');
      for (const name of names) {
        await tap(pickerRow(name), name);
      }
      await tap(pickerButton('Save'), 'Save in the picker');
    }

    /** The names of the rows on the form, in order, from their Remove buttons. */
    function rowNames(): string[] {
      return [...root().querySelectorAll<HTMLElement>('app-document-line')].map(
        (line) =>
          [...line.querySelectorAll<HTMLElement>('button')]
            .map((candidate) => accessibleName(candidate))
            .find((name) => name.startsWith('Remove '))
            ?.slice('Remove '.length) ?? '',
      );
    }

    it('reads My Items on each tap of Choose items and opens the picker with the Items; Cancel adds nothing', async () => {
      await openForm();

      await tap(button('Choose items'), 'Choose items');

      expect(listItems).toHaveBeenCalledOnce();
      expect(picker()).not.toBeNull();
      expect(text(picker()!)).toContain('Hedge trimming');

      await tap(pickerButton('Cancel'), 'Cancel in the picker');

      expect(picker()).toBeNull();
      expect(rowNames()).toEqual([]);
      expect(isInactive(save())).toBe(true);

      await tap(button('Choose items'), 'Choose items');

      expect(listItems).toHaveBeenCalledTimes(2);
    });

    it('adds the ticked items as rows at the end, in tap order, with quantity 1 and Taxable from the tax status', async () => {
      await openForm();

      await addThrough('Mulch, 2 cubic yards', 'Hedge trimming');

      expect(picker()).toBeNull();
      expect(rowNames()).toEqual(['Mulch, 2 cubic yards', 'Hedge trimming']);
      expect(text(root())).toMatch(/Subtotal\s*\$210\.00/);
      expect(isInactive(save())).toBe(false);

      await addThrough('Supply line');
      expect(rowNames()).toEqual(['Mulch, 2 cubic yards', 'Hedge trimming', 'Supply line']);

      await tap(save(), 'Save');
      expect(create).toHaveBeenCalledWith(JOB_ID, [
        {
          name: 'Mulch, 2 cubic yards',
          unitPrice: 90,
          type: 'Material',
          taxable: true,
          quantity: 1,
        },
        { name: 'Hedge trimming', unitPrice: 120, type: 'Service', taxable: false, quantity: 1 },
        { name: 'Supply line', unitPrice: 14, type: 'Material', taxable: true, quantity: 1 },
      ]);
    });

    it('an item already on the form stays in the picker, grey and not tickable, so it is not added twice; ✕ brings it back', async () => {
      await openForm();
      await addThrough('Hedge trimming');

      await tap(button('Choose items'), 'Choose items');
      const added = pickerRow('Hedge trimming');

      expect(added.getAttribute('aria-disabled')).toBe('true');
      expect(text(added)).toContain('Already added');
      expect(pickerRow('Supply line').getAttribute('aria-disabled')).toBeNull();

      await tap(added, 'Hedge trimming');

      expect(added.getAttribute('aria-checked')).toBe('false');
      expect(isInactive(pickerButton('Save'))).toBe(true);

      await tap(pickerButton('Cancel'), 'Cancel in the picker');
      expect(rowNames()).toEqual(['Hedge trimming']);

      await tap(controlsNamed(root(), 'Remove Hedge trimming')[0], '✕');
      await tap(button('Choose items'), 'Choose items');

      expect(pickerRow('Hedge trimming').getAttribute('aria-disabled')).toBeNull();
    });

    it('rows of two picker sessions have their own ids, and the request has no local id', async () => {
      create.mockReturnValue(of(savedEstimate()));
      await openForm();

      await addThrough('Hedge trimming');
      await addThrough('Supply line');

      expect(rowNames()).toEqual(['Hedge trimming', 'Supply line']);
      // + changes one row only.
      await tap(controlsNamed(root(), 'Increase quantity of Supply line')[0], '+');
      await tap(save(), 'Save');
      const sent = create.mock.calls[0][1];
      expect(sent.map((item) => item.quantity)).toEqual([1, 2]);
      for (const item of sent) {
        expect(Object.keys(item).sort()).toEqual([
          'name',
          'quantity',
          'taxable',
          'type',
          'unitPrice',
        ]);
      }
    });

    it('+ and − change the quantity, Subtotal follows, and Save sends the quantities; ✕ removes the row', async () => {
      await openForm();
      await addThrough('Lawn mowing and edging', 'Hedge trimming');

      await tap(controlsNamed(root(), 'Increase quantity of Hedge trimming')[0], '+');
      await tap(controlsNamed(root(), 'Increase quantity of Hedge trimming')[0], '+');
      expect(text(root())).toMatch(/Subtotal\s*\$425\.00/);

      await tap(controlsNamed(root(), 'Remove Lawn mowing and edging')[0], '✕');
      expect(rowNames()).toEqual(['Hedge trimming']);
      expect(text(root())).toMatch(/Subtotal\s*\$360\.00/);

      await tap(save(), 'Save');
      expect(create).toHaveBeenCalledWith(JOB_ID, [
        { name: 'Hedge trimming', unitPrice: 120, type: 'Service', taxable: false, quantity: 3 },
      ]);
    });

    it('removing the last row brings back the grey rows and an inactive Save, and the form is no longer changed', async () => {
      await openForm();
      await addThrough('Hedge trimming');

      await tap(controlsNamed(root(), 'Remove Hedge trimming')[0], '✕');

      expect(root().querySelectorAll('.empty-row')).toHaveLength(2);
      expect(isInactive(save())).toBe(true);
      await tap(button('Cancel'), 'Cancel');
      expect(discardDialog()).toBeNull();
    });

    it('a second tap on Choose items while My Items is on the way is ignored', async () => {
      const answer = new Subject<CatalogItem[]>();
      listItems.mockReturnValue(answer);
      await openForm();

      await tap(button('Choose items'), 'Choose items');
      await tap(button('Choose items'), 'Choose items');

      expect(listItems).toHaveBeenCalledOnce();
      expect(picker()).toBeNull();

      answer.next([...CATALOG_ITEMS]);
      answer.complete();
      await settle();

      expect(picker()).not.toBeNull();
    });

    it('a failed read shows "Couldn\'t load…" with Try again, which reads again and opens the picker', async () => {
      listItems.mockReturnValueOnce(throwError(() => offline()));
      await openForm();

      await tap(button('Choose items'), 'Choose items');

      expect(picker()).toBeNull();
      expect(text(root())).toContain(LOAD_ERROR);

      await tap(button('Try again'), 'Try again');

      expect(listItems).toHaveBeenCalledTimes(2);
      expect(picker()).not.toBeNull();
      expect(text(root())).not.toContain(LOAD_ERROR);
    });

    it('gives the picker the room left: with 18 rows a third tick is refused with "An estimate can have up to 20 items." (BUG-022)', async () => {
      await openForm();
      await giveItems(
        Array.from({ length: 18 }, (_, index) => ({ ...LINE_ITEMS[0], id: `r-${index}` })),
      );
      await tap(button('Choose items'), 'Choose items');

      await tap(pickerRow('Hedge trimming'), 'Hedge trimming');
      await tap(pickerRow('Supply line'), 'Supply line');
      expect(text(picker()!)).not.toContain('An estimate can have up to 20 items.');
      await tap(pickerRow('Mulch, 2 cubic yards'), 'Mulch');

      expect(pickerRow('Mulch, 2 cubic yards').getAttribute('aria-checked')).toBe('false');
      expect(text(picker()!)).toContain('An estimate can have up to 20 items.');
      expect(text(picker()!)).not.toContain('You can add');
    });

    it('at 20 rows Choose items is inactive with "An estimate can have up to 20 items.", and a tap reads nothing', async () => {
      await openForm();
      await giveItems(
        Array.from({ length: 20 }, (_, index) => ({ ...LINE_ITEMS[0], id: `r-${index}` })),
      );

      expect(isInactive(button('Choose items')!)).toBe(true);
      expect(text(root())).toContain('An estimate can have up to 20 items.');

      await tap(button('Choose items'), 'Choose items');

      expect(listItems).not.toHaveBeenCalled();
      expect(picker()).toBeNull();
    });

    it('Back with the picker open on an empty form closes the picker and keeps the form; the next Back returns to the Job', async () => {
      await openForm();
      await tap(button('Choose items'), 'Choose items');

      location.back();
      await settleAfterBack();

      expect(picker()).toBeNull();
      expect(url()).toBe(FORM_URL);
      expect(discardDialog()).toBeNull();

      location.back();
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
    });

    it('Back with the picker open on a form with rows closes the picker; the next Back asks "Discard changes?"', async () => {
      await openForm();
      await addThrough('Hedge trimming');
      await tap(button('Choose items'), 'Choose items');

      location.back();
      await settleAfterBack();

      expect(picker()).toBeNull();
      expect(rowNames()).toEqual(['Hedge trimming']);
      expect(url()).toBe(FORM_URL);

      location.back();
      await settleAfterBack();

      expect(discardDialog()).not.toBeNull();
      expect(url()).toBe(FORM_URL);
    });

    it('a Save refused with an estimate.* code shows its text with no Try again, and closes when the rows change', async () => {
      create.mockReturnValue(
        throwError(() => ({
          type: 't',
          title: 'x',
          status: 400,
          code: ApiProblemDetailsCode.Validation_failed,
          errors: [{ field: 'items', code: 'estimate.too_many_items' }],
        })),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(text(root())).toContain('An estimate can have up to 20 items.');
      expect(button('Try again')).toBeNull();
      expect(text(root())).not.toContain(SAVE_ERROR);

      await tap(controlsNamed(root(), 'Increase quantity of Hedge trimming')[0], '+');

      expect(text(root())).not.toContain('An estimate can have up to 20 items.');
    });

    it.each([
      ['a string', 'oops'],
      ['null and code-less entries', [null, {}, { code: 5 }]],
    ])('a Save refused with errors as %s falls back to the save banner', async (_label, errors) => {
      create.mockReturnValue(
        throwError(() => ({
          type: 't',
          title: 'x',
          status: 400,
          code: ApiProblemDetailsCode.Validation_failed,
          errors,
        })),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(text(root())).toContain(SAVE_ERROR);
    });

    it('a Save refused with the tax rate code (Story 4.3) opens "Set up tax rate", not a refusal or the save banner', async () => {
      create.mockReturnValue(
        throwError(() => ({
          type: 't',
          title: 'x',
          status: 400,
          code: ApiProblemDetailsCode.Validation_failed,
          errors: [{ field: 'items', code: 'estimate.tax_rate_required' }],
        })),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      const whole = text(root());
      expect(whole).toContain('Set up tax rate');
      expect(whole).not.toContain(SAVE_ERROR);
    });

    it('a Save refused with a code of another story shows the save banner, not a refusal', async () => {
      create.mockReturnValue(
        throwError(() => ({
          type: 't',
          title: 'x',
          status: 400,
          code: ApiProblemDetailsCode.Validation_failed,
          errors: [{ field: 'items', code: 'estimate.some_other_code' }],
        })),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(text(root())).toContain(SAVE_ERROR);
    });

    it('a catalog item with the same name but another price is not greyed out', async () => {
      listItems.mockReturnValue(
        of([{ ...CATALOG_ITEMS[1], unitPrice: 999 } as unknown as CatalogItem]),
      );
      await openForm();
      await giveItems();

      await tap(button('Choose items'), 'Choose items');

      expect(pickerRow('Hedge trimming').getAttribute('aria-disabled')).toBeNull();
    });

    function tooManyItems(): unknown {
      return {
        type: 't',
        title: 'x',
        status: 400,
        code: ApiProblemDetailsCode.Validation_failed,
        errors: [{ field: 'items', code: 'estimate.too_many_items' }],
      };
    }

    it('a refused Save banner closes when items are added through the picker', async () => {
      create.mockReturnValue(throwError(tooManyItems));
      await openForm();
      await giveItems();
      await tap(save(), 'Save');
      expect(text(root())).toContain('An estimate can have up to 20 items.');

      await addThrough('Supply line');

      expect(text(root())).not.toContain('An estimate can have up to 20 items.');
    });

    it('a refused Save banner closes on the next Save, while the request is on its way', async () => {
      create.mockReturnValueOnce(throwError(tooManyItems));
      await openForm();
      await giveItems();
      await tap(save(), 'Save');
      expect(text(root())).toContain('An estimate can have up to 20 items.');
      create.mockReturnValue(new Subject<EstimateResponse>());

      await tap(save(), 'Save');

      expect(text(root())).not.toContain('An estimate can have up to 20 items.');
    });

    it('the "Couldn\'t load…" banner of a failed My Items read closes when the rows change', async () => {
      listItems.mockReturnValueOnce(throwError(() => offline()));
      await openForm();
      await giveItems();
      await tap(button('Choose items'), 'Choose items');
      expect(text(root())).toContain(LOAD_ERROR);

      await tap(controlsNamed(root(), 'Remove Hedge trimming')[0], '✕');

      expect(text(root())).not.toContain(LOAD_ERROR);
    });

    it('My Items answering after Save was tapped opens no picker over the Save', async () => {
      const answer = new Subject<CatalogItem[]>();
      listItems.mockReturnValue(answer);
      create.mockReturnValue(new Subject<EstimateResponse>());
      await openForm();
      await giveItems();

      await tap(button('Choose items'), 'Choose items');
      await tap(save(), 'Save');
      answer.next([...CATALOG_ITEMS]);
      answer.complete();
      await settle();

      expect(picker()).toBeNull();
    });
  });
});
