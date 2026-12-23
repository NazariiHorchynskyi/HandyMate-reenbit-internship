import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  LineItemRequest,
  EstimateResponse,
  EstimateStatus,
  JobResponse,
  MeResponse,
  ProviderProfileResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { Toast, ToastService } from '../../../shared/ui/toast/toast.service';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import { JobService } from '../../jobs/job.service';
import { JOBS_ROUTES } from '../../jobs/jobs.routes';
import { EstimateService } from '../estimate.service';
import { DocumentFormService } from '../../../shared/documents/document-form.service';
import { DocumentSheet } from '../../../shared/documents/document-sheet/document-sheet';
import { ESTIMATES_ROUTES } from '../estimates.routes';
import {
  EstimatesHost,
  ITEMS,
  JOB_ID,
  ME,
  OtherScreen,
  accessibleName,
  companyProfile,
  controlsNamed,
  estimateJob,
  headerBack,
  inOrder,
  isInactive,
  savedEstimate,
  text,
} from '../estimates.testing';

/*
 * The revise mode of the Estimate form (Design Note 4.11-T2) at `/jobs/job-1/estimates/e-1/revise`, opened over the
 * Estimate screen over the Job screen, with the real header and routes. The server is stubbed at `EstimateService`.
 */

const NOW: VisitNow = { date: '2026-12-01', time: '09:00' };
const JOB_URL = `/jobs/${JOB_ID}`;
const ESTIMATE_URL = `${JOB_URL}/estimates/e-1`;
const REVISE_URL = `${ESTIMATE_URL}/revise`;
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
/** The toast of an Estimate that left the Not approved status while the form was open (#634, case 4). */
const CANT_REVISE = { message: "This estimate can't be revised any more.", kind: 'changed' };

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function problem(status: number, code: ApiProblemDetailsCode): unknown {
  return { type: 't', title: 'x', status, code };
}

/** What the server sends for an Estimate that is not Not approved: `400 validation.failed` with the code on `id`. */
/** What the server sends for an Estimate whose Job has an Invoice (Design Note 5.1-T1): `estimate.invoiced` on `id`. */
function invoiced(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'id', code: ApiFieldErrorCode.Estimate_invoiced }],
  };
}

function notRevisable(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'id', code: ApiFieldErrorCode.Estimate_not_revisable }],
  };
}

const COMMENT = 'Can you do $250?';

function rejected(more: Partial<EstimateResponse> = {}): EstimateResponse {
  return {
    ...savedEstimate(),
    status: EstimateStatus.NotApproved,
    customerName: 'Dana Pryor',
    customerComment: COMMENT,
    notApprovedOn: '2026-12-02',
    version: 3,
    ...more,
  };
}

describe('DocumentFormPage in revise mode', () => {
  let harness: RouterTestingHarness;
  let revise: ReturnType<
    typeof vi.fn<
      (
        id: string,
        version: number,
        items: readonly LineItemRequest[],
      ) => Observable<EstimateResponse>
    >
  >;
  let update: ReturnType<typeof vi.fn>;
  let remove: ReturnType<typeof vi.fn>;
  let getEstimate: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let user: WritableSignal<MeResponse | null>;
  let location: SpyLocation;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: OtherScreen } : route,
  );

  beforeEach(async () => {
    revise = vi.fn(() => of(savedEstimate()));
    update = vi.fn();
    remove = vi.fn();
    getEstimate = vi.fn(() => of(rejected()));
    readProfile = vi.fn(() => of(companyProfile()));
    user = signal<MeResponse | null>(ME);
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
              { path: 'more/tax-and-time-zone', title: 'Tax & Time zone', component: OtherScreen },
            ],
          },
        ]),
        {
          provide: DocumentFormService,
          useValue: {
            create: vi.fn(),
            update,
            revise,
            delete: remove,
            get: getEstimate,
            job: vi.fn(() => of(estimateJob())),
            profile: readProfile,
          },
        },
        // The form's calls; the Estimate screen it opens after Save reads through the same stub.
        { provide: EstimateService, useExisting: DocumentFormService },
        {
          provide: JobService,
          useValue: { get: vi.fn((): Observable<JobResponse> => of(estimateJob())) },
        },
        {
          provide: CatalogItemService,
          useValue: { list: vi.fn(() => of([])), create: vi.fn(), update: vi.fn(), get: vi.fn() },
        },
        { provide: APP_HISTORY, useValue: { backTo: () => Promise.resolve(true) } },
        {
          provide: CurrentUserService,
          useValue: {
            user: user.asReadonly(),
            loaded: signal(true).asReadonly(),
            timeZoneId: signal(ME.timeZoneId).asReadonly(),
            reload: vi.fn(() => Promise.resolve()),
          },
        },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    location = TestBed.inject(Location) as SpyLocation;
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

  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** The Job, its Rejected Estimate and the revise form over it, as Revise does. */
  async function openRevise(): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(ESTIMATE_URL);
    await settle();
    await TestBed.inject(Router).navigateByUrl(REVISE_URL, {
      state: { returnTarget: { label: 'Job', url: JOB_URL } },
    });
    await settle();
  }

  function button(name: string): HTMLElement | null {
    return controlsNamed(root(), name)[0] ?? null;
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function dialog(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  async function changeQuantity(): Promise<void> {
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet))
      .componentInstance as DocumentSheet;
    const [first, ...rest] = sheet.items();
    sheet.items.set([{ ...first, quantity: first.quantity + 1 }, ...rest]);
    await settle();
  }

  function inDialog(dialogElement: HTMLElement, name: string): HTMLElement | null {
    return controlsNamed(dialogElement, name)[0] ?? null;
  }

  function save(): HTMLElement {
    const found = button('Save');
    expect(found, 'Save').not.toBeNull();
    return found!;
  }

  /** The toast of the host, which stands in for the shell and outlives the form. */
  function toast(): Toast | null {
    const host = harness.fixture.debugElement.query(By.directive(EstimatesHost));
    return host.injector.get(ToastService).toast();
  }

  it('opens with "‹ Estimate" (BUG-030), the saved lines, "Dana asked:" and the quoted comment on top, Cancel and an active Save, no Delete and no chip', async () => {
    await openRevise();

    expect(getEstimate).toHaveBeenCalledWith('e-1');
    expect(url()).toBe(REVISE_URL);
    expect(headerBack(root(), 'Estimate')).not.toBeNull();
    expect(headerBack(root(), 'Job')).toBeNull();
    const whole = text(root());
    expect(whole).not.toContain('Dana Pryor asked:');
    expect(
      inOrder(whole, [
        'Dana asked:',
        `"${COMMENT}"`,
        ...ITEMS.map((item) => item.name as string),
        'Cancel',
        'Save',
      ]),
      whole,
    ).toBe(true);
    expect(button('Delete estimate')).toBeNull();
    expect(whole).not.toContain('Rejected');
    expect(whole).not.toContain('Pending');
    expect(isInactive(save())).toBe(false);
  });

  it('Save with no changes sends one revise with the same rows and the version as read, then shows the Estimate screen which reads again', async () => {
    await openRevise();
    const reads = getEstimate.mock.calls.length;
    // After the revise the server's Estimate is back to a Draft, which the screen words as Pending.
    getEstimate.mockReturnValue(
      of(rejected({ status: EstimateStatus.Draft, customerComment: undefined })),
    );

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(revise).toHaveBeenCalledOnce();
    expect(text(root())).toContain('Pending');
    const [id, version, items] = revise.mock.calls[0];
    expect(id).toBe('e-1');
    expect(version).toBe(3);
    expect(items).toHaveLength(ITEMS.length);
    expect(items.every((item) => !('id' in item))).toBe(true);
    expect(update).not.toHaveBeenCalled();
    expect(url()).toBe(ESTIMATE_URL);
    expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
  });

  it('Save with changed rows sends them', async () => {
    await openRevise();
    await changeQuantity();

    await tap(save(), 'Save');

    expect(revise.mock.calls[0][2][0].quantity).toBe(2);
  });

  it('Cancel with no changes closes at once with no dialog, and sends nothing', async () => {
    await openRevise();

    await tap(button('Cancel'), 'Cancel');
    await settleAfterBack();

    expect(dialog('Discard changes?')).toBeNull();
    expect(url()).toBe(ESTIMATE_URL);
    expect(revise).not.toHaveBeenCalled();
  });

  it('"‹ Estimate" with no changes closes at once to the Estimate screen, with no dialog (BUG-030)', async () => {
    await openRevise();

    await tap(headerBack(root(), 'Estimate'), '‹ Estimate');
    await settleAfterBack();

    expect(dialog('Discard changes?')).toBeNull();
    expect(url()).toBe(ESTIMATE_URL);
    expect(revise).not.toHaveBeenCalled();
  });

  // #634 (decision D1): `countsTaxChange` is false for the revise form, the twin of the Revise invoice form's spec.
  it('a tax rate changed in Settings since the Estimate was sent is no change: Cancel still closes at once with no dialog', async () => {
    readProfile.mockReturnValue(of(companyProfile({ taxRate: 9 })));
    await openRevise();

    await tap(button('Cancel'), 'Cancel');
    await settleAfterBack();

    expect(dialog('Discard changes?')).toBeNull();
    expect(url()).toBe(ESTIMATE_URL);
    expect(revise).not.toHaveBeenCalled();
  });

  it('Cancel with changes asks "Discard changes?"; Discard closes and sends nothing', async () => {
    await openRevise();
    await changeQuantity();

    await tap(button('Cancel'), 'Cancel');
    const discard = dialog('Discard changes?');
    expect(discard).not.toBeNull();
    await tap(controlsNamed(discard!, 'Discard')[0], 'Discard');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(revise).not.toHaveBeenCalled();
  });

  it('Save with no signal shows "Couldn\'t save…", the values stay, and Try again sends again', async () => {
    revise.mockReturnValueOnce(throwError(() => offline()));
    await openRevise();
    await changeQuantity();

    await tap(save(), 'Save');

    expect(text(root())).toContain(SAVE_ERROR);
    expect(url()).toBe(REVISE_URL);
    await tap(button('Try again'), 'Try again');
    await settleAfterBack();

    expect(revise).toHaveBeenCalledTimes(2);
    expect(revise.mock.calls[1][2][0].quantity).toBe(2);
    expect(url()).toBe(ESTIMATE_URL);
  });

  it('Save with a Taxable item and no tax rate sends nothing and opens "Set up tax rate"', async () => {
    readProfile.mockReturnValue(of(companyProfile({ taxRate: 0 })));
    await openRevise();

    await tap(save(), 'Save');

    expect(revise).not.toHaveBeenCalled();
    expect(dialog('Set up tax rate')).not.toBeNull();
  });

  // Changed in #634 (case 4): both refusals also say why, in the revise form's words.
  it('estimate.not_revisable closes the form to the Estimate screen with no banner and the toast "This estimate can\'t be revised any more."', async () => {
    revise.mockReturnValueOnce(throwError(() => notRevisable()));
    await openRevise();
    getEstimate.mockReturnValue(of(rejected({ status: EstimateStatus.Draft })));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(text(root())).not.toContain("Couldn't save");
    expect(revise).toHaveBeenCalledOnce();
    expect(toast()).toMatchObject(CANT_REVISE);
  });

  it('estimate.invoiced closes the form to the Estimate screen with no banner and the same toast', async () => {
    revise.mockReturnValueOnce(throwError(() => invoiced()));
    await openRevise();

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(text(root())).not.toContain("Couldn't save");
    expect(revise).toHaveBeenCalledOnce();
    expect(toast()).toMatchObject(CANT_REVISE);
  });

  it('estimate.not_revisable shows no toast while the way back does not happen, and the form works again', async () => {
    revise.mockReturnValueOnce(throwError(() => notRevisable()));
    await openRevise();
    const backTo = vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(EstimatesHost))
          .injector.get(AppHistoryService),
        'backTo',
      )
      .mockResolvedValue(false);

    try {
      await tap(save(), 'Save');
      await settleAfterBack();

      expect(backTo).toHaveBeenCalled();
      expect(url()).toBe(REVISE_URL);
      expect(toast()).toBeNull();
      expect(isInactive(save())).toBe(false);
    } finally {
      backTo.mockRestore();
    }
  });

  it('a 409 shows the conflict banner; Reload reads again, drops the typing and closes the banner', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    await changeQuantity();
    await tap(save(), 'Save');
    expect(text(root())).toContain('This was changed on another device. Reload to see the latest.');
    const reads = getEstimate.mock.calls.length;

    await tap(button('Reload'), 'Reload');

    expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
    expect(text(root())).not.toContain('changed on another device');
    expect(url()).toBe(REVISE_URL);
    expect(isInactive(save())).toBe(false);
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet))
      .componentInstance as DocumentSheet;
    expect(sheet.items()[0].quantity).toBe(1);
  });

  it('a 409 and Reload when the Estimate is no longer Not approved closes the form to the Estimate screen with the toast', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    await tap(save(), 'Save');
    getEstimate.mockReturnValue(of(rejected({ status: EstimateStatus.Draft })));

    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(button('Save')).toBeNull();
    expect(toast()).toMatchObject(CANT_REVISE);
  });

  it('a 409 and Reload when the Estimate is no longer Not approved shows no toast while the way back does not happen, and the form stays', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    await tap(save(), 'Save');
    getEstimate.mockReturnValue(of(rejected({ status: EstimateStatus.Draft })));
    const backTo = vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(EstimatesHost))
          .injector.get(AppHistoryService),
        'backTo',
      )
      .mockResolvedValue(false);

    try {
      await tap(button('Reload'), 'Reload');
      await settleAfterBack();

      expect(backTo).toHaveBeenCalled();
      expect(url()).toBe(REVISE_URL);
      expect(toast()).toBeNull();
      expect(button('Reload')).not.toBeNull();
    } finally {
      backTo.mockRestore();
    }
  });

  // #634: a change of status raises the version, so the server refuses the Save with a 409 before the status check.
  it('a 409 when the Estimate is no longer Not approved goes straight to the Estimate screen with the toast, with no banner', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    getEstimate.mockReturnValue(of(rejected({ status: EstimateStatus.Draft })));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(button('Reload')).toBeNull();
    expect(toast()).toMatchObject(CANT_REVISE);
  });

  it('with no rows Save is inactive, though revise ignores the changes', async () => {
    await openRevise();
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet))
      .componentInstance as DocumentSheet;
    sheet.items.set([]);
    await settle();

    expect(isInactive(save())).toBe(true);
    expect(revise).not.toHaveBeenCalled();
  });

  it('a trip to Settings from "Set up tax rate" and back keeps what was changed', async () => {
    readProfile.mockReturnValue(of(companyProfile({ taxRate: 0 })));
    await openRevise();
    await changeQuantity();
    await tap(save(), 'Save');
    const popUp = dialog('Set up tax rate');
    expect(popUp).not.toBeNull();
    await tap(inDialog(popUp!, 'Go to Settings'), 'Go to Settings');
    expect(url()).toBe('/more/tax-and-time-zone');

    location.back();
    await settleAfterBack();

    expect(url()).toBe(REVISE_URL);
    expect(isInactive(save())).toBe(false);
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet))
      .componentInstance as DocumentSheet;
    expect(sheet.items()[0].quantity).toBe(2);
    expect(revise).not.toHaveBeenCalled();
  });

  it('shows no "asked:" block for a comment of only spaces', async () => {
    getEstimate.mockReturnValue(of(rejected({ customerComment: '   ' })));

    await openRevise();

    expect(text(root())).not.toContain('asked:');
  });

  it('a read that fails shows "Couldn\'t load…" with Try again', async () => {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(ESTIMATE_URL);
    await settle();
    getEstimate.mockReturnValue(throwError(() => offline()));

    await TestBed.inject(Router).navigateByUrl(REVISE_URL);
    await settle();

    expect(text(root())).toContain("Couldn't load");
    expect(button('Try again')).not.toBeNull();
  });

  it.each([EstimateStatus.Draft, EstimateStatus.Approved, EstimateStatus.Canceled])(
    'a direct URL of an Estimate that is %s opens the Estimate screen in place of the form',
    async (status) => {
      getEstimate.mockReturnValue(of(rejected({ status })));

      await harness.navigateByUrl(REVISE_URL);
      await settle();
      await settleAfterBack();

      expect(url()).toBe(ESTIMATE_URL);
      expect(button('Save')).toBeNull();
      // A stale URL is no change made meanwhile (#634): no toast.
      expect(toast()).toBeNull();
    },
  );
});
