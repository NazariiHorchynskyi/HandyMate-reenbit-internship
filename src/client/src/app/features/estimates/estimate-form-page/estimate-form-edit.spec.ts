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
  NO_COMPANY,
  NO_COMPANY_HINT,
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
  sheetStart,
  text,
} from '../estimates.testing';

/*
 * The edit mode of the Estimate form (Design Note 4.4-T2) at `/jobs/job-1/estimates/e-1/edit`, opened over the
 * Estimate screen over the Job screen, with the real header and routes. The server is stubbed at `EstimateService`.
 */

const NOW: VisitNow = { date: '2026-12-01', time: '09:00' };
const JOB_URL = `/jobs/${JOB_ID}`;
const ESTIMATE_URL = `${JOB_URL}/estimates/e-1`;
const EDIT_URL = `${ESTIMATE_URL}/edit`;
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";
const DELETE_ERROR = "Couldn't delete. Check your signal and try again.";
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
/** The toast of an Estimate that left the Draft status while the form was open (#634, case 4). */
const CANT_CHANGE = { message: "This estimate can't be changed any more.", kind: 'changed' };

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function problem(status: number, code: ApiProblemDetailsCode): unknown {
  return { type: 't', title: 'x', status, code };
}

/** What the server sends for an Estimate that is not a Draft: `400 validation.failed` with the code on `id`. */
function notDraft(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'id', code: ApiFieldErrorCode.Estimate_not_draft }],
  };
}

/** What the server sends for a Draft whose Job has an Invoice (Design Note 5.1-T1): `estimate.invoiced` on `id`. */
function invoiced(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'id', code: ApiFieldErrorCode.Estimate_invoiced }],
  };
}

describe('DocumentFormPage in edit mode', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let update: ReturnType<
    typeof vi.fn<
      (
        id: string,
        version: number,
        items: readonly LineItemRequest[],
      ) => Observable<EstimateResponse>
    >
  >;
  let remove: ReturnType<typeof vi.fn<(id: string, version: number) => Observable<void>>>;
  let getEstimate: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let user: WritableSignal<MeResponse | null>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: OtherScreen } : route,
  );

  beforeEach(async () => {
    update = vi.fn(() => of(savedEstimate()));
    remove = vi.fn(() => of(undefined));
    getEstimate = vi.fn((id: string) => of({ ...savedEstimate(id), version: 3 }));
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

  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** The Job, its Estimate and the edit form over it, as Edit does. */
  async function openEdit(
    returnTarget: { label: string; url: string } = { label: 'Job', url: JOB_URL },
  ): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(ESTIMATE_URL);
    await settle();
    await TestBed.inject(Router).navigateByUrl(EDIT_URL, { state: { returnTarget } });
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

  function inDialog(dialogElement: HTMLElement, name: string): HTMLElement | null {
    return controlsNamed(dialogElement, name)[0] ?? null;
  }

  /** Changes the rows through the sheet: the first row's quantity goes up by one. */
  async function changeQuantity(): Promise<void> {
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet))
      .componentInstance as DocumentSheet;
    const [first, ...rest] = sheet.items();
    sheet.items.set([{ ...first, quantity: first.quantity + 1 }, ...rest]);
    await settle();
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

  /** Makes the way back to the Estimate screen not happen, as a navigation that is cancelled. */
  function stallWayBack() {
    return vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(EstimatesHost))
          .injector.get(AppHistoryService),
        'backTo',
      )
      .mockResolvedValue(false);
  }

  it('opens with "‹ Estimate" (BUG-030), the number and date, the saved items, Delete above Cancel and Save, and Save inactive', async () => {
    await openEdit();

    expect(getEstimate).toHaveBeenCalledWith('e-1');
    expect(readProfile).toHaveBeenCalled();
    expect(url()).toBe(EDIT_URL);
    expect(headerBack(root(), 'Estimate')).not.toBeNull();
    expect(headerBack(root(), 'Job')).toBeNull();
    expect(headerTitle(root())).toBe('Estimate E-0001');
    const whole = text(root());
    expect(whole).toContain('Estimate E-0001');
    expect(whole).toContain('Created');
    expect(whole).not.toContain('Pending');
    expect(
      inOrder(
        whole,
        ITEMS.map((item) => item.name as string),
      ),
    ).toBe(true);
    expect(inOrder(whole, ['Delete estimate', 'Cancel', 'Save'])).toBe(true);
    expect(isInactive(save())).toBe(true);
  });

  // Added in BUG-065 (Design Note BUG-065): no Document header until the Company profile is saved (the card's step 5).
  it('with no business name and no logo shows the hint in place of the company block, then "Estimate E-0001"', async () => {
    readProfile.mockReturnValue(of(companyProfile(NO_COMPANY)));
    await openEdit();

    const start = sheetStart(root());
    expect(start, 'the sheet').not.toBeNull();
    expect(text(start!)).toBe(NO_COMPANY_HINT);
    expect(text(start!.nextElementSibling as HTMLElement)).toBe('Estimate E-0001');
  });

  it('"‹ Estimate" returns to the Estimate screen, with "Discard changes?" first when something has changed (BUG-030)', async () => {
    await openEdit();
    await changeQuantity();

    await tap(headerBack(root(), 'Estimate'), '‹ Estimate');
    const discard = dialog('Discard changes?');
    expect(discard).not.toBeNull();
    expect(url()).toBe(EDIT_URL);

    await tap(inDialog(discard!, 'Discard'), 'Discard');
    await settleAfterBack();
    expect(url()).toBe(ESTIMATE_URL);
  });

  it('gives each saved item its own local row id, and Save sends the items without it', async () => {
    await openEdit();
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet))
      .componentInstance as DocumentSheet;

    const ids = sheet.items().map((row) => row.id);
    expect(ids).toHaveLength(ITEMS.length);
    expect(new Set(ids).size).toBe(ITEMS.length);
    expect(ids.every((id) => id !== '' && !id.startsWith('i-'))).toBe(true);

    await changeQuantity();
    await tap(save(), 'Save');

    const [, , sent] = update.mock.calls[0];
    expect(sent).toHaveLength(ITEMS.length);
    expect(sent.every((item) => !('id' in item))).toBe(true);
  });

  it('Cancel with no changes returns to the Estimate screen at once, with no dialog', async () => {
    await openEdit();

    await tap(button('Cancel'), 'Cancel');
    await settleAfterBack();

    expect(dialog('Discard changes?')).toBeNull();
    expect(url()).toBe(ESTIMATE_URL);
    expect(update).not.toHaveBeenCalled();
  });

  it('Cancel with changes asks "Discard changes?"; Discard returns to the Estimate screen and sends nothing', async () => {
    await openEdit();
    await changeQuantity();
    expect(isInactive(save())).toBe(false);

    await tap(button('Cancel'), 'Cancel');
    const discard = dialog('Discard changes?');
    expect(discard).not.toBeNull();
    await tap(inDialog(discard!, 'Discard'), 'Discard');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(update).not.toHaveBeenCalled();
  });

  it('putting the quantity back makes it unchanged again: Save inactive', async () => {
    await openEdit();
    await changeQuantity();
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet))
      .componentInstance as DocumentSheet;
    const [first, ...rest] = sheet.items();
    sheet.items.set([{ ...first, quantity: first.quantity - 1 }, ...rest]);
    await settle();

    expect(isInactive(save())).toBe(true);
  });

  describe('a tax rate changed in Settings since the Estimate was saved (BUG-021)', () => {
    it('makes Save active with no row changed, shows the new rate, and Save sends the items', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxRate: 10 })));
      await openEdit();

      expect(text(root())).toContain('Sales tax (10%)');
      expect(isInactive(save())).toBe(false);

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(update).toHaveBeenCalledOnce();
      const [id, version, items] = update.mock.calls[0];
      expect(id).toBe('e-1');
      expect(version).toBe(3);
      expect(items).toHaveLength(ITEMS.length);
      expect(url()).toBe(ESTIMATE_URL);
    });

    it('counts as a change: Cancel asks "Discard changes?" and Discard sends nothing', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxRate: 10 })));
      await openEdit();

      await tap(button('Cancel'), 'Cancel');
      const discard = dialog('Discard changes?');
      expect(discard).not.toBeNull();
      await tap(inDialog(discard!, 'Discard'), 'Discard');
      await settleAfterBack();

      expect(url()).toBe(ESTIMATE_URL);
      expect(update).not.toHaveBeenCalled();
    });

    it('a rate of 0 is no change: Save stays inactive and Cancel closes at once', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxName: undefined, taxRate: 0 })));
      await openEdit();

      expect(isInactive(save())).toBe(true);
      await tap(button('Cancel'), 'Cancel');
      await settleAfterBack();

      expect(dialog('Discard changes?')).toBeNull();
      expect(url()).toBe(ESTIMATE_URL);
    });

    it('counts a changed tax name the same way', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxName: 'State tax' })));
      await openEdit();

      expect(isInactive(save())).toBe(false);
    });

    it('means nothing to an Estimate with no Taxable item: Save stays inactive and Cancel closes at once', async () => {
      const untaxed = savedEstimate();
      getEstimate.mockReturnValue(
        of({
          ...untaxed,
          version: 3,
          items: untaxed.items.map((item) => ({ ...item, taxable: false })),
          taxName: undefined,
          taxRate: undefined,
          tax: undefined,
          total: untaxed.subtotal,
        }),
      );
      readProfile.mockReturnValue(of(companyProfile({ taxRate: 10 })));
      await openEdit();

      expect(isInactive(save())).toBe(true);
      await tap(button('Cancel'), 'Cancel');
      await settleAfterBack();

      expect(dialog('Discard changes?')).toBeNull();
      expect(url()).toBe(ESTIMATE_URL);
    });
  });

  it('Save sends one update with the items and the version as read, then shows the Estimate screen which reads again', async () => {
    await openEdit();
    await changeQuantity();
    const reads = getEstimate.mock.calls.length;

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(update).toHaveBeenCalledOnce();
    const [id, version, items] = update.mock.calls[0];
    expect(id).toBe('e-1');
    expect(version).toBe(3);
    expect(items[0].quantity).toBe(2);
    expect(items[0]).not.toHaveProperty('id');
    expect(url()).toBe(ESTIMATE_URL);
    expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
  });

  it('Save with no signal shows "Couldn\'t save…" with Try again, the values stay, and Try again sends again', async () => {
    update.mockReturnValueOnce(throwError(() => offline()));
    await openEdit();
    await changeQuantity();

    await tap(save(), 'Save');

    expect(text(root())).toContain(SAVE_ERROR);
    expect(url()).toBe(EDIT_URL);
    await tap(button('Try again'), 'Try again');
    await settleAfterBack();

    expect(update).toHaveBeenCalledTimes(2);
    expect(url()).toBe(ESTIMATE_URL);
  });

  it('Save with a Taxable item and no tax rate sends nothing and opens "Set up tax rate"', async () => {
    const { readProfile: profile } = { readProfile };
    profile.mockReturnValue(of(companyProfile({ taxRate: 0 })));
    await openEdit();
    await changeQuantity();

    await tap(save(), 'Save');

    expect(update).not.toHaveBeenCalled();
    expect(dialog('Set up tax rate')).not.toBeNull();
  });

  it('a 409 shows the amber banner; Reload reads both again, drops the typed changes and closes the banner', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    await tap(save(), 'Save');
    expect(text(root())).toContain('This was changed on another device. Reload to see the latest.');
    const reads = getEstimate.mock.calls.length;
    const profileReads = readProfile.mock.calls.length;

    await tap(button('Reload'), 'Reload');

    expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
    expect(readProfile.mock.calls.length).toBeGreaterThan(profileReads);
    expect(text(root())).not.toContain('changed on another device');
    expect(isInactive(save())).toBe(true);
    expect(url()).toBe(EDIT_URL);
  });

  // #634: the Customer's answer raises the version, so the server refuses the Save with a 409 before the status check.
  it('a 409 when the Estimate is no longer a Draft (the Customer answered) goes straight to the Estimate screen with the toast "This estimate can\'t be changed any more.", with no banner', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(text(root())).not.toContain('changed on another device');
    expect(toast()).toMatchObject(CANT_CHANGE);
    expect(update).toHaveBeenCalledOnce();
  });

  it('a 409 when the Estimate is no longer a Draft shows the conflict banner and no toast while the way back does not happen', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));
    const backTo = stallWayBack();

    try {
      await tap(save(), 'Save');
      await settleAfterBack();

      expect(backTo).toHaveBeenCalled();
      expect(url()).toBe(EDIT_URL);
      expect(toast()).toBeNull();
      expect(button('Reload')).not.toBeNull();
    } finally {
      backTo.mockRestore();
    }
  });

  it('a 409 whose re-read of the Estimate fails shows the conflict banner with Reload and no toast, and stays', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    getEstimate.mockReturnValue(throwError(offline));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(EDIT_URL);
    expect(text(root())).toContain('This was changed on another device. Reload to see the latest.');
    expect(button('Reload')).not.toBeNull();
    expect(toast()).toBeNull();
  });

  // Review of #665: only `404 resource.not_found` is a deleted Estimate; a 404 with no body (a proxy) keeps the typed changes.
  it('a 409 whose re-read answers a 404 with no body shows the conflict banner and keeps the typed changes', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    getEstimate.mockReturnValue(throwError(() => new SwaggerException('x', 404, '', {}, null)));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(EDIT_URL);
    expect(text(root())).toContain('This was changed on another device. Reload to see the latest.');
    expect(isInactive(save())).toBe(false);
    expect(toast()).toBeNull();
  });

  it('a 409 whose re-read answers 404 (the Estimate was deleted meanwhile) leaves for where it was opened from, with no banner and no toast', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    getEstimate.mockReturnValue(
      throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
    );

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain('changed on another device');
    expect(toast()).toBeNull();
  });

  it('Reload keeps the banner and the typed changes when the profile cannot be read', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    await tap(save(), 'Save');
    readProfile.mockReturnValue(throwError(() => offline()));

    await tap(button('Reload'), 'Reload');

    expect(text(root())).toContain('changed on another device');
    expect(isInactive(save())).toBe(false);
    expect(url()).toBe(EDIT_URL);
  });

  // Changed in #634 (case 4): the toast says why the form closed.
  it('Reload of an Estimate that is not a Draft any more leaves for the Estimate screen with the toast "This estimate can\'t be changed any more."', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    await tap(save(), 'Save');
    getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));

    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(toast()).toMatchObject(CANT_CHANGE);
  });

  it('Reload of an Estimate that is not a Draft any more shows no toast while the way back does not happen', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    await tap(save(), 'Save');
    getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));
    const backTo = stallWayBack();

    try {
      await tap(button('Reload'), 'Reload');
      await settleAfterBack();

      expect(backTo).toHaveBeenCalled();
      expect(url()).toBe(EDIT_URL);
      expect(toast()).toBeNull();
    } finally {
      backTo.mockRestore();
    }
  });

  // Changed in #634 (case 4): the three Save specs also expect the toast, with the blue "i" (BUG-066).
  it('estimate.not_draft on Save closes the form and shows the Estimate screen, with the toast "This estimate can\'t be changed any more."', async () => {
    update.mockReturnValueOnce(throwError(() => notDraft()));
    await openEdit();
    await changeQuantity();
    getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(button('Edit')).toBeNull();
    expect(toast()).toMatchObject(CANT_CHANGE);
  });

  it('estimate.not_draft on Save shows no save-failure banner and sends nothing again', async () => {
    update.mockReturnValueOnce(throwError(() => notDraft()));
    await openEdit();
    await changeQuantity();
    getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(text(root())).not.toContain("Couldn't save");
    expect(update).toHaveBeenCalledOnce();
    expect(toast()).toMatchObject(CANT_CHANGE);
  });

  it("estimate.invoiced on Save closes the form to the Estimate screen with no banner, sends nothing again, and shows the edit's own toast", async () => {
    update.mockReturnValueOnce(throwError(() => invoiced()));
    await openEdit();
    await changeQuantity();

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(text(root())).not.toContain("Couldn't save");
    expect(update).toHaveBeenCalledOnce();
    expect(toast()).toMatchObject(CANT_CHANGE);
  });

  it.each([
    ['estimate.not_draft', notDraft],
    ['estimate.invoiced', invoiced],
  ])(
    '%s on Save shows no toast while the way back does not happen, and the form works again',
    async (_code, refusal) => {
      update.mockReturnValueOnce(throwError(refusal));
      await openEdit();
      await changeQuantity();
      const backTo = stallWayBack();

      try {
        await tap(save(), 'Save');
        await settleAfterBack();

        expect(backTo).toHaveBeenCalled();
        expect(url()).toBe(EDIT_URL);
        expect(toast()).toBeNull();
        expect(isInactive(save())).toBe(false);
      } finally {
        backTo.mockRestore();
      }
    },
  );

  it('a 404 on Save (the Estimate was deleted elsewhere) leaves for where the Estimate was opened from, with no banner', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
    );
    await openEdit();
    await changeQuantity();

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain("Couldn't save");
    expect(toast()).toBeNull();
  });

  it('a 404 when the edit form reads the Estimate leaves for where it was opened from, with no load error and no Try again that cannot work', async () => {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(ESTIMATE_URL);
    await settle();
    getEstimate.mockReturnValue(
      throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
    );

    await TestBed.inject(Router).navigateByUrl(EDIT_URL, {
      state: { returnTarget: { label: 'Job', url: JOB_URL } },
    });
    await settle();
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(button('Try again')).toBeNull();
  });

  // #634: Try again of the failed load retries the way back (it used to do nothing, as the deleted state never changed).
  it('a 404 when the edit form reads the Estimate, when the way back does not happen, shows "Couldn\'t load…"; Try again goes back to where it was opened from', async () => {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(ESTIMATE_URL);
    await settle();
    getEstimate.mockReturnValue(
      throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
    );
    const backTo = stallWayBack();

    try {
      await TestBed.inject(Router).navigateByUrl(EDIT_URL, {
        state: { returnTarget: { label: 'Job', url: JOB_URL } },
      });
      await settle();
      await settleAfterBack();

      expect(backTo).toHaveBeenCalled();
      expect(url()).toBe(EDIT_URL);
      expect(text(root())).toContain("Couldn't load");
      expect(button('Try again')).not.toBeNull();
    } finally {
      backTo.mockRestore();
    }

    await tap(button('Try again'), 'Try again');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
  });

  it('a 404 on Reload (the Estimate was deleted elsewhere) leaves for where it was opened from', async () => {
    update.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openEdit();
    await changeQuantity();
    await tap(save(), 'Save');
    getEstimate.mockReturnValue(
      throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
    );

    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
  });

  it('a direct URL of the edit form of an Estimate that is not a Draft opens the Estimate screen in place', async () => {
    getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));

    await harness.navigateByUrl(EDIT_URL);
    await settle();
    await settleAfterBack();

    expect(url()).toBe(ESTIMATE_URL);
    expect(button('Save')).toBeNull();
    // A stale URL is no change made meanwhile (#634): no toast.
    expect(toast()).toBeNull();
  });

  describe('Delete', () => {
    async function openDelete(): Promise<HTMLElement> {
      await openEdit();
      await tap(button('Delete estimate'), 'Delete estimate');
      const confirm = dialog('Delete this estimate?');
      expect(confirm).not.toBeNull();
      return confirm!;
    }

    it('opens "Delete this estimate?" with Keep first and no text; Keep sends nothing', async () => {
      const confirm = await openDelete();

      expect(
        [...confirm.querySelectorAll('button')].map((control) => accessibleName(control)),
      ).toEqual(['Keep', 'Delete']);
      expect(confirm.querySelector('p')).toBeNull();
      expect(document.activeElement && accessibleName(document.activeElement as HTMLElement)).toBe(
        'Keep',
      );

      await tap(inDialog(confirm, 'Keep'), 'Keep');

      expect(remove).not.toHaveBeenCalled();
      expect(dialog('Delete this estimate?')).toBeNull();
      expect(url()).toBe(EDIT_URL);
    });

    it('on a changed form, Keep keeps the Back entry: Back still asks "Discard changes?"', async () => {
      await openEdit();
      await changeQuantity();
      await tap(button('Delete estimate'), 'Delete estimate');
      const confirm = dialog('Delete this estimate?');
      expect(confirm).not.toBeNull();
      await tap(inDialog(confirm!, 'Keep'), 'Keep');

      location.back();
      await settleAfterBack();

      expect(dialog('Discard changes?')).not.toBeNull();
      expect(url()).toBe(EDIT_URL);
      expect(remove).not.toHaveBeenCalled();
    });

    it('Delete returns to the return target the form was opened with, not always to the Job', async () => {
      await openEdit({ label: 'Estimates', url: '/jobs' });
      await tap(button('Delete estimate'), 'Delete estimate');
      const confirm = dialog('Delete this estimate?');
      expect(confirm).not.toBeNull();

      await tap(inDialog(confirm!, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(remove).toHaveBeenCalledExactlyOnceWith('e-1', 3);
      expect(url()).toBe('/jobs');
    });

    it('Back closes the dialog and sends nothing', async () => {
      await openDelete();

      location.back();
      await settleAfterBack();

      expect(remove).not.toHaveBeenCalled();
      expect(dialog('Delete this estimate?')).toBeNull();
      expect(url()).toBe(EDIT_URL);
    });

    it('Delete sends the version once and goes two entries back to the Job, so the Estimate is not reachable', async () => {
      const confirm = await openDelete();

      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(remove).toHaveBeenCalledExactlyOnceWith('e-1', 3);
      expect(url()).toBe(JOB_URL);
      location.back();
      await settleAfterBack();
      expect(url()).not.toContain('/estimates/');
    });

    it('after Delete the Job reads itself again and shows "No estimate yet." with Add estimate', async () => {
      const summary = {
        id: 'e-1',
        number: 'E-0001',
        status: EstimateStatus.Draft,
        createdOn: '2026-12-01',
        total: 282.43,
        version: 3,
      };
      const readJob = vi.mocked(TestBed.inject(JobService).get);
      readJob.mockReturnValue(of(estimateJob({ estimate: summary })));
      const confirm = await openDelete();
      expect(text(root())).not.toContain('No estimate yet.');
      readJob.mockReturnValue(of(estimateJob()));

      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
      expect(text(root())).toContain('No estimate yet.');
      expect(button('Add estimate')).not.toBeNull();
    });

    it('a 404 counts as deleted', async () => {
      remove.mockReturnValueOnce(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      const confirm = await openDelete();

      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
    });

    it('a SwaggerException 404, or one in a cause, counts as deleted', async () => {
      const notFound = new SwaggerException('x', 404, '', {}, null);
      remove.mockReturnValueOnce(throwError(() => notFound));
      const confirm = await openDelete();
      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();
      expect(url()).toBe(JOB_URL);
    });

    it('a 404 inside a cause counts as deleted', async () => {
      const notFound = new SwaggerException('x', 404, '', {}, null);
      remove.mockReturnValueOnce(throwError(() => ({ cause: notFound })));
      const confirm = await openDelete();
      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();
      expect(url()).toBe(JOB_URL);
    });

    it('with unsaved changes, Delete still opens the dialog, sends and leaves the form and its history entry', async () => {
      await openEdit();
      await changeQuantity();
      await tap(button('Delete estimate'), 'Delete estimate');
      const confirm = dialog('Delete this estimate?');
      expect(confirm).not.toBeNull();

      await tap(inDialog(confirm!, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(remove).toHaveBeenCalledExactlyOnceWith('e-1', 3);
      expect(dialog('Discard changes?')).toBeNull();
      expect(url()).toBe(JOB_URL);
    });

    it('with no signal shows "Couldn\'t delete…" with Try again, which sends again', async () => {
      remove.mockReturnValueOnce(throwError(() => offline()));
      const confirm = await openDelete();

      await tap(inDialog(confirm, 'Delete'), 'Delete');

      expect(text(root())).toContain(DELETE_ERROR);
      expect(dialog('Delete this estimate?')).toBeNull();
      expect(url()).toBe(EDIT_URL);

      await tap(button('Try again'), 'Try again');
      await settleAfterBack();

      expect(remove).toHaveBeenCalledTimes(2);
      expect(url()).toBe(JOB_URL);
    });

    // Changed in #634 (case 4): a Delete refused for the status also says why.
    it('estimate.not_draft returns to the Estimate screen, which reads again, with the toast "This estimate can\'t be changed any more."', async () => {
      remove.mockReturnValueOnce(throwError(() => notDraft()));
      const confirm = await openDelete();
      getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));

      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(url()).toBe(ESTIMATE_URL);
      expect(button('Edit')).toBeNull();
      expect(text(root())).not.toContain(DELETE_ERROR);
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('estimate.invoiced returns to the Estimate screen, which reads again, with the same toast', async () => {
      remove.mockReturnValueOnce(throwError(() => invoiced()));
      const confirm = await openDelete();
      const reads = getEstimate.mock.calls.length;

      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(url()).toBe(ESTIMATE_URL);
      expect(getEstimate.mock.calls.length).toBeGreaterThan(reads);
      expect(text(root())).not.toContain(DELETE_ERROR);
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('a 409 returns to the Estimate screen, which reads again, with no toast', async () => {
      remove.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      const confirm = await openDelete();

      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(url()).toBe(ESTIMATE_URL);
      expect(toast()).toBeNull();
    });

    // #634: the Customer's answer raises the version, so the server refuses the Delete with a 409 before the status check.
    it('a 409 when the Estimate is no longer a Draft (the Customer answered) returns to the Estimate screen with the toast', async () => {
      remove.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      const confirm = await openDelete();
      getEstimate.mockReturnValue(of({ ...savedEstimate(), status: EstimateStatus.Approved }));

      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(url()).toBe(ESTIMATE_URL);
      expect(text(root())).not.toContain(DELETE_ERROR);
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('a 409 whose re-read answers 404 resource.not_found (deleted meanwhile) goes where the Estimate was opened from, with no toast', async () => {
      remove.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      const confirm = await openDelete();
      getEstimate.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await tap(inDialog(confirm, 'Delete'), 'Delete');
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
      expect(toast()).toBeNull();
    });

    it('a 409 whose way back does not happen closes the dialog with no toast, and the form works again', async () => {
      remove.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      const confirm = await openDelete();
      const backTo = stallWayBack();

      try {
        await tap(inDialog(confirm, 'Delete'), 'Delete');
        await settleAfterBack();

        expect(backTo).toHaveBeenCalled();
        expect(url()).toBe(EDIT_URL);
        expect(toast()).toBeNull();
        expect(dialog('Delete this estimate?')).toBeNull();
        expect(button('Delete estimate')).not.toBeNull();
      } finally {
        backTo.mockRestore();
      }
    });

    it('estimate.not_draft shows no toast while the way back does not happen; the dialog closes and the form works again', async () => {
      remove.mockReturnValueOnce(throwError(() => notDraft()));
      const confirm = await openDelete();
      const backTo = stallWayBack();

      try {
        await tap(inDialog(confirm, 'Delete'), 'Delete');
        await settleAfterBack();

        expect(backTo).toHaveBeenCalled();
        expect(url()).toBe(EDIT_URL);
        expect(toast()).toBeNull();
        expect(dialog('Delete this estimate?')).toBeNull();
        expect(button('Delete estimate')).not.toBeNull();
      } finally {
        backTo.mockRestore();
      }
    });
  });
  it('Save is inactive when every row is removed, as on the new form', async () => {
    await openEdit();
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet))
      .componentInstance as DocumentSheet;

    sheet.items.set([]);
    await settle();

    expect(isInactive(save())).toBe(true);
    expect(update).not.toHaveBeenCalled();
  });

  it('a trip to Settings from "Set up tax rate" and back keeps what was changed', async () => {
    readProfile.mockReturnValue(of(companyProfile({ taxRate: 0 })));
    await openEdit();
    await changeQuantity();
    await tap(save(), 'Save');
    const popUp = dialog('Set up tax rate');
    expect(popUp).not.toBeNull();
    await tap(inDialog(popUp!, 'Go to Settings'), 'Go to Settings');
    expect(url()).toBe('/more/tax-and-time-zone');

    location.back();
    await settleAfterBack();

    expect(url()).toBe(EDIT_URL);
    expect(isInactive(save())).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });
});
