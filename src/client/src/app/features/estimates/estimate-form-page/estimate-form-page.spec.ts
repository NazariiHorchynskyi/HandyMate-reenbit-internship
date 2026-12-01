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
  CreateEstimateItemRequest,
  EstimateResponse,
  EstimateStatus,
  JobResponse,
  MeResponse,
  ProviderProfileResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { JobService } from '../../jobs/job.service';
import { JOBS_ROUTES } from '../../jobs/jobs.routes';
import { EstimateService } from '../estimate.service';
import { EstimateSheet } from '../estimate-sheet/estimate-sheet';
import { ESTIMATES_ROUTES } from '../estimates.routes';
import {
  EstimatesHost,
  ITEMS,
  JOB_ID,
  JOB_TITLE,
  ME,
  OtherScreen,
  accessibleName,
  companyProfile,
  controlsNamed,
  estimateJob,
  headerBack,
  headerTitle,
  inOrder,
  isInactive,
  savedEstimate,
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

type Create = (
  jobId: string,
  items: readonly CreateEstimateItemRequest[],
) => Observable<EstimateResponse>;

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

describe('EstimateFormPage', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let create: ReturnType<typeof vi.fn<Create>>;
  let getEstimate: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let readJob: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let jobScreenGet: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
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
          provide: EstimateService,
          useValue: { create, get: getEstimate, job: readJob, profile: readProfile },
        },
        { provide: JobService, useValue: { get: jobScreenGet } },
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

  /** Puts Line items on the form through the Estimate sheet, as the picker of 4.2 will. */
  async function giveItems(items: readonly CreateEstimateItemRequest[] = ITEMS): Promise<void> {
    const sheet = harness.fixture.debugElement.query(By.directive(EstimateSheet));
    expect(sheet, 'the Estimate sheet on the form').not.toBeNull();
    (sheet.componentInstance as EstimateSheet).items.set(items);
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
      'Number and date after Save',
      JOB_TITLE,
      'For',
      'Maple Grove Townhomes',
      '418 Cedar Lane, Springfield, IL 62704',
      '(555) 013-4472',
      'Items',
      'Add item',
      'Subtotal',
      'Tax',
      'Total',
      'Cancel',
      'Save',
    ];
    expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
      true,
    );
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

  it('with no Line items shows two empty rows, Subtotal, Tax and Total $0.00, and Save inactive', async () => {
    await openForm();

    expect(root().querySelectorAll('.empty-row')).toHaveLength(2);
    const whole = text(root());
    expect(whole).toMatch(total('Subtotal', '$0.00'));
    expect(whole).toMatch(total('Tax', '$0.00'));
    expect(whole).toMatch(total('Total', '$0.00'));
    expect(button('Add item')).not.toBeNull();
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

  it('with Line items makes Save active, with Subtotal and Total $275.00, Tax $0.00 and no empty rows', async () => {
    await openForm();

    await giveItems();

    expect(isInactive(save())).toBe(false);
    const whole = text(root());
    expect(whole).toMatch(total('Subtotal', '$275.00'));
    expect(whole).toMatch(total('Tax', '$0.00'));
    expect(whole).toMatch(total('Total', '$275.00'));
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

  it('after Save opens the read-only Estimate with "‹ Job", "Estimate E-0001", Draft and the Created date, sending nothing more', async () => {
    create.mockReturnValue(of(savedEstimate()));
    await openForm();
    await giveItems();

    await tap(save(), 'Save');

    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-1`);
    expect(headerTitle(root())).toBe('Estimate');
    expect(headerBack(root(), 'Job')).not.toBeNull();
    const whole = text(root());
    expect(whole).toContain('Estimate E-0001');
    expect(whole).toContain(EstimateStatus.Draft);
    expect(whole).toContain('Created 12/01/2026');
    expect(whole).not.toContain('Sent');
    for (const name of ['Cancel', 'Save', 'Add item']) {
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
    }
  });

  it('on estimate.already_exists reads the Job again and opens the Estimate it now shows, with no banner', async () => {
    create.mockReturnValue(throwError(alreadyExists));
    await openForm();
    await giveItems();
    readJob.mockReturnValue(
      of(
        estimateJob({
          estimate: {
            id: 'e-9',
            number: 'E-0001',
            status: EstimateStatus.Draft,
            createdOn: '2026-12-01',
            subtotal: 275,
          },
        }),
      ),
    );

    await tap(save(), 'Save');

    expect(readJob).toHaveBeenCalledTimes(2);
    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-9`);
    expect(text(root())).not.toContain("Couldn't save");
  });

  it('on estimate.already_exists shows "Couldn\'t save…" and keeps the form and its items when the Job cannot be read again or shows no Estimate', async () => {
    create.mockReturnValue(throwError(alreadyExists));
    await openForm();
    await giveItems();

    for (const [label, reread] of [
      ['the read fails', () => throwError(offline)],
      ['no Estimate', () => of(estimateJob())],
    ] as const) {
      readJob.mockReturnValueOnce(reread());

      await tap(save(), 'Save');
      // The second read of the Job answers after the tap has settled.
      await settle();

      expect(url(), label).toBe(FORM_URL);
      const whole = text(root());
      expect(whole, label).toContain(SAVE_ERROR);
      expect(whole, label).toMatch(total('Subtotal', '$275.00'));
      expect(isInactive(save()), label).toBe(false);
    }
    expect(create).toHaveBeenCalledTimes(2);
    expect(readJob).toHaveBeenCalledTimes(3);
  });

  // Design Note 4.1-T2 build, decision 4 (developer decision D1): the amber banner with Reload, the items kept.
  it('on resource.changed_elsewhere shows the amber banner with Reload and keeps the items; Reload reads the Job, then Save opens the Estimate, or the Estimate the Job now has opens', async () => {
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
    readJob.mockReturnValue(
      of(
        estimateJob({
          estimate: {
            id: 'e-9',
            number: 'E-0001',
            status: EstimateStatus.Draft,
            createdOn: '2026-12-01',
            subtotal: 275,
          },
        }),
      ),
    );

    await tap(button('Reload'), 'Reload');

    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-9`);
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
});
