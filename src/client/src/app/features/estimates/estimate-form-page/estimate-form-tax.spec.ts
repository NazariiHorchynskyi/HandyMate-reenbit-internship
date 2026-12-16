import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  AuthSessionResponse,
  CatalogItemType,
  LineItemRequest,
  EstimateResponse,
  JobResponse,
  MeClient,
  ProviderProfileResponse,
  ProvidersClient,
  UpdateTaxAndTimeZoneRequest,
} from '../../../api/generated/api-client';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../auth/auth.service';
import { JobService } from '../../jobs/job.service';
import { EstimateService } from '../estimate.service';
import { DocumentFormService } from '../../../shared/documents/document-form.service';
import { DocumentSheet } from '../../../shared/documents/document-sheet/document-sheet';
import { DocumentLineItem } from '../../../shared/documents/document-views';
import {
  ITEMS,
  JOB_ID,
  ME,
  TAX_LINE,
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
 * Tax and totals on the new Estimate form (Design Note 4.3-T2 tests, section 4.3; layouts `estimate_tax_line`,
 * `estimate_no_taxable`, `estimate_tax_not_set`, `tax_settings_from_estimate`, `estimate_back_from_settings`), with the
 * app's own routes and the real shell, so the header ("‹ Estimate", ‹ More), Tax & Time zone and the Job screen are
 * the real ones. The server is stubbed at `EstimateService`, `JobService`, `ProvidersClient` (Tax & Time zone) and
 * `MeClient`; the profile both read is the same `stored` one, so a rate saved in Settings is what the form reads on
 * return. Line items come through the Estimate sheet's `items` model, as in 4.1-T2 (the Line item UI is 4.2-T3's).
 * Found by role, accessible name and visible text; the pop-up's scrim by its class `scrim`, as in the shared dialog.
 *
 * Red by design until the build (4.3-T2, step 3).
 */

const JOB_URL = `/jobs/${JOB_ID}`;
const FORM_URL = `/jobs/${JOB_ID}/estimates/new`;
const SETTINGS_URL = '/more/tax-and-time-zone';
const POP_UP_TEXT = "This estimate has taxable items, but your tax rate isn't set up yet.";
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";

// Valid from now on: an expired access token would make the guard try a real refresh.
const SESSION: AuthSessionResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  refreshToken: 'refresh-token',
  refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
};

/** A new account: no tax name and the rate 0 ("not set up" in the API). */
const NO_TAX: Partial<ProviderProfileResponse> = { taxName: undefined, taxRate: 0 };

/** The two Line items of `ITEMS` that are not taxable: $185.00. */
const UNTAXED = ITEMS.slice(0, 2);

/** The layouts' items for the round trip, with a quantity of 2 on Garden soil: $179.00, $114.00 taxable. */
const TRIP_ITEMS: readonly LineItemRequest[] = [
  ITEMS[0],
  ITEMS[2],
  {
    name: 'Garden soil, 1 bag',
    unitPrice: 12,
    type: CatalogItemType.Material,
    taxable: true,
    quantity: 2,
  },
];

type Create = (jobId: string, items: readonly LineItemRequest[]) => Observable<EstimateResponse>;

function taxRateRequired(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'items', code: ApiFieldErrorCode.Estimate_tax_rate_required }],
  };
}

describe('DocumentFormPage: tax and totals', () => {
  let harness: RouterTestingHarness;
  let stored: ProviderProfileResponse;
  let create: ReturnType<typeof vi.fn<Create>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let updateTaxAndTimeZone: ReturnType<
    typeof vi.fn<
      (id: string, body: UpdateTaxAndTimeZoneRequest) => Observable<ProviderProfileResponse>
    >
  >;

  beforeEach(async () => {
    stored = companyProfile();
    create = vi.fn(() => of(savedEstimate()));
    readProfile = vi.fn(() => of(stored));
    updateTaxAndTimeZone = vi.fn((_id: string, body: UpdateTaxAndTimeZoneRequest) => {
      stored = {
        ...stored,
        taxName: body.taxName,
        taxRate: body.taxRate ?? 0,
        timeZoneId: body.timeZoneId ?? stored.timeZoneId,
        version: stored.version + 1,
      };
      return of(stored);
    });
    const readJob = vi.fn((): Observable<JobResponse> => of(estimateJob()));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter(routes),
        {
          provide: DocumentFormService,
          useValue: { create, get: () => of(savedEstimate()), job: readJob, profile: readProfile },
        },
        // The form's calls; the Estimate screen it opens after Save reads through the same stub.
        { provide: EstimateService, useExisting: DocumentFormService },
        { provide: JobService, useValue: { get: readJob } },
        {
          provide: ProvidersClient,
          useValue: { getProvider: () => of(stored), updateTaxAndTimeZone },
        },
        { provide: MeClient, useValue: { getMe: () => of(ME) } },
      ],
    });
    TestBed.inject(AuthService).setSession(SESSION);
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => localStorage.clear());

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  /** Lets the answers, a history step (the router answers a popstate in a `setTimeout`) and the render settle. */
  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  /** Opens the Job screen, then the form over it, as Add estimate does, with the profile `more` changes. */
  async function openForm(more: Partial<ProviderProfileResponse> = {}): Promise<void> {
    stored = companyProfile(more);
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(FORM_URL);
    await settle();
  }

  /** Puts Line items on the form through the Estimate sheet, each with a local row id as the sheet holds them. */
  async function giveItems(items: readonly LineItemRequest[]): Promise<void> {
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(sheet, 'the Estimate sheet on the form').not.toBeNull();
    (sheet.componentInstance as DocumentSheet).items.set(
      items.map((item, index) => ({ ...item, id: `row-${index}` }) as unknown as DocumentLineItem),
    );
    await settle();
  }

  /** Taps `control`; a missing one fails the test on an assertion, not on a null. */
  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  function save(): HTMLElement {
    const found = button('Save');
    expect(found, 'Save').not.toBeNull();
    return found!;
  }

  function dialogNamed(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  function popUp(): HTMLElement | null {
    return dialogNamed('Set up tax rate');
  }

  /** The totals with the amounts: "Subtotal $275.00", "Sales tax (8.25%) $7.43", "Total $282.43". */
  function expectTotals(subtotal: string, tax: string | null, total: string): void {
    const whole = text(root());
    expect(whole).toMatch(amount('Subtotal', subtotal));
    if (tax) {
      expect(whole).toMatch(amount('Sales tax (8.25%)', tax));
    } else {
      expect(whole, 'no tax line').not.toMatch(TAX_LINE);
    }
    expect(whole).toMatch(amount('Total', total));
  }

  /** `label`, maybe a space, then `value`, both taken literally. */
  function amount(label: string, value: string): RegExp {
    const literal = (part: string) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`${literal(label)}\\s*${literal(value)}`);
  }

  /** Save with a Taxable item and the rate 0: the pop-up. */
  async function openPopUp(items: readonly LineItemRequest[] = ITEMS): Promise<void> {
    await openForm(NO_TAX);
    await giveItems(items);
    await tap(save(), 'Save');
    expect(popUp(), 'the pop-up "Set up tax rate"').not.toBeNull();
  }

  /** Tax & Time zone: types the rate, then the name (the name is disabled at 0%), and saves. */
  async function saveTaxSettings(rate: string, name: string): Promise<void> {
    const page = root().querySelector('app-tax-and-time-zone-page');
    expect(page, 'Tax & Time zone').not.toBeNull();
    for (const [id, value] of [
      ['#tax-rate', rate],
      ['#tax-name', name],
    ]) {
      const input = page!.querySelector<HTMLInputElement>(id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));
      await settle();
    }
    await tap(page!.querySelector<HTMLElement>('button[type="submit"]'), 'Save on Tax & Time zone');
  }

  it('with no Taxable item shows no tax line, and Subtotal and Total $185.00', async () => {
    await openForm();

    await giveItems(UNTAXED);

    expectTotals('$185.00', null, '$185.00');
  });

  it('updates Subtotal, the tax and Total at once when a Line item is added, its quantity changes or one is removed', async () => {
    await openForm();

    await giveItems(UNTAXED);
    expectTotals('$185.00', null, '$185.00');

    await giveItems(ITEMS);
    expectTotals('$275.00', '$7.43', '$282.43');

    const mulchTimesTwo = { ...ITEMS[2], quantity: 2 };
    await giveItems([ITEMS[0], ITEMS[1], mulchTimesTwo]);
    expectTotals('$365.00', '$14.85', '$379.85');

    await giveItems([ITEMS[0], mulchTimesTwo]);
    expectTotals('$245.00', '$14.85', '$259.85');
  });

  it('with a Taxable item and the rate 0, shows no tax line; Save sends nothing and shows "Set up tax rate" with Go to Settings focused', async () => {
    await openForm(NO_TAX);
    await giveItems(ITEMS);
    expectTotals('$275.00', null, '$275.00');

    await tap(save(), 'Save');

    expect(create).not.toHaveBeenCalled();
    const dialog = popUp();
    expect(dialog, 'the pop-up "Set up tax rate"').not.toBeNull();
    expect(text(dialog!)).toContain(POP_UP_TEXT);
    expect(controlsNamed(dialog!, 'Go to Settings')).toHaveLength(1);
    expect(controlsNamed(dialog!, 'Close')).toHaveLength(1);
    expect(accessibleName(document.activeElement!)).toBe('Go to Settings');
    expect(text(root())).not.toContain(SAVE_ERROR);
    expect(url()).toBe(FORM_URL);
  });

  it("on the server's 400 estimate.tax_rate_required shows the same pop-up, with no banner, and stays on the form", async () => {
    create.mockReturnValue(throwError(() => taxRateRequired()));
    await openForm();
    await giveItems(ITEMS);

    await tap(save(), 'Save');

    expect(create).toHaveBeenCalledOnce();
    const dialog = popUp();
    expect(dialog, 'the pop-up "Set up tax rate"').not.toBeNull();
    expect(text(dialog!)).toContain(POP_UP_TEXT);
    expect(accessibleName(document.activeElement!)).toBe('Go to Settings');
    expect(text(root())).not.toContain(SAVE_ERROR);
    expect(url()).toBe(FORM_URL);
  });

  it('with no Taxable item and the rate 0 shows no tax line, and Save sends the items as usual', async () => {
    await openForm(NO_TAX);
    await giveItems(UNTAXED);
    expectTotals('$185.00', null, '$185.00');

    await tap(save(), 'Save');

    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(JOB_ID, UNTAXED);
    expect(popUp()).toBeNull();
    expect(url()).toBe(`/jobs/${JOB_ID}/estimates/e-1`);
  });

  it.each([
    {
      way: '✕',
      close: (dialog: HTMLElement) => button('Close', dialog)?.click(),
    },
    {
      way: 'Esc',
      close: (dialog: HTMLElement) =>
        (document.activeElement ?? dialog).dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        ),
    },
    {
      way: 'a tap outside',
      close: () => root().querySelector<HTMLElement>('.scrim')?.click(),
    },
  ])('$way closes the pop-up and leaves the form as it was, sending nothing', async ({ close }) => {
    await openPopUp();

    close(popUp()!);
    await settle();

    expect(popUp()).toBeNull();
    expect(url()).toBe(FORM_URL);
    const whole = text(root());
    expect(
      inOrder(
        whole,
        ITEMS.map((item) => item.name!),
      ),
    ).toBe(true);
    expectTotals('$275.00', null, '$275.00');
    expect(isInactive(save())).toBe(false);
    expect(create).not.toHaveBeenCalled();
    expect(whole).not.toContain(SAVE_ERROR);
  });

  it('Go to Settings opens Tax & Time zone with "‹ Estimate" in place of ‹ More, and no "Discard changes?"', async () => {
    await openPopUp();

    await tap(button('Go to Settings', popUp()!), 'Go to Settings');

    expect(url()).toBe(SETTINGS_URL);
    expect(root().querySelector('app-tax-and-time-zone-page')).not.toBeNull();
    expect(headerBack(root(), 'Estimate'), '"‹ Estimate"').not.toBeNull();
    expect(controlsNamed(root(), 'Back to Estimate')).toHaveLength(1);
    expect(controlsNamed(root(), 'Back to More')).toHaveLength(0);
    expect(dialogNamed('Discard changes?')).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });

  it('after the rate is saved in Settings, "‹ Estimate" returns to the form with every Line item and quantity as before and the new tax line', async () => {
    await openPopUp(TRIP_ITEMS);
    expect(readProfile).toHaveBeenCalledOnce();
    await tap(button('Go to Settings', popUp()!), 'Go to Settings');

    await saveTaxSettings('8.25', 'Sales tax');
    expect(updateTaxAndTimeZone).toHaveBeenCalledOnce();
    await tap(headerBack(root(), 'Estimate'), '"‹ Estimate"');

    expect(url()).toBe(FORM_URL);
    expect(readProfile).toHaveBeenCalledTimes(2);
    const whole = text(root());
    expect(
      inOrder(
        whole,
        TRIP_ITEMS.map((item) => item.name!),
      ),
    ).toBe(true);
    // $114.00 taxable at 8.25% is $9.405: half-up to $9.41.
    expectTotals('$179.00', '$9.41', '$188.41');
    expect(create).not.toHaveBeenCalled();

    await tap(save(), 'Save');

    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(JOB_ID, TRIP_ITEMS);
  });

  it('after the round trip, Back on the form with the restored items asks "Discard changes?" and stays on the form', async () => {
    await openPopUp(TRIP_ITEMS);
    await tap(button('Go to Settings', popUp()!), 'Go to Settings');
    await saveTaxSettings('8.25', 'Sales tax');
    await tap(headerBack(root(), 'Estimate'), '"‹ Estimate"');
    expect(url()).toBe(FORM_URL);
    expect(
      inOrder(
        text(root()),
        TRIP_ITEMS.map((item) => item.name!),
      ),
    ).toBe(true);

    TestBed.inject(Location).back();
    await settle();

    expect(dialogNamed('Discard changes?'), '"Discard changes?"').not.toBeNull();
    expect(url()).toBe(FORM_URL);
  });

  it('Tax & Time zone opened from More keeps ‹ More with no "‹ Estimate", also after a trip from the Estimate', async () => {
    await harness.navigateByUrl(SETTINGS_URL);
    await settle();
    expect(controlsNamed(root(), 'Back to More')).toHaveLength(1);
    expect(headerBack(root(), 'Estimate')).toBeNull();

    await openPopUp();
    await tap(button('Go to Settings', popUp()!), 'Go to Settings');
    expect(headerBack(root(), 'Estimate'), '"‹ Estimate" from the Estimate').not.toBeNull();

    await harness.navigateByUrl('/more');
    await settle();
    await harness.navigateByUrl(SETTINGS_URL);
    await settle();

    expect(controlsNamed(root(), 'Back to More')).toHaveLength(1);
    expect(headerBack(root(), 'Estimate')).toBeNull();
  });
  it('Back with the pop-up open closes it, with no "Discard changes?", and stays on the form', async () => {
    await openPopUp();

    TestBed.inject(Location).back();
    await settle();

    expect(popUp()).toBeNull();
    expect(dialogNamed('Discard changes?')).toBeNull();
    expect(url()).toBe(FORM_URL);
    expect(
      inOrder(
        text(root()),
        ITEMS.map((item) => item.name!),
      ),
    ).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });

  it('a new Estimate opened after a trip to Settings that did not come back is empty', async () => {
    await openPopUp(TRIP_ITEMS);
    await tap(button('Go to Settings', popUp()!), 'Go to Settings');

    await harness.navigateByUrl('/more');
    await settle();
    await openForm();

    const whole = text(root());
    for (const item of TRIP_ITEMS) {
      expect(whole).not.toContain(item.name!);
    }
    expect(root().querySelectorAll('.empty-row')).toHaveLength(2);
    expectTotals('$0.00', null, '$0.00');
  });

  it('draws "‹ Estimate" on a row of its own on Tax & Time zone opened from the Estimate, and not from More; no bell on either (a screen below More, 6.7-T2)', async () => {
    await openPopUp();
    await tap(button('Go to Settings', popUp()!), 'Go to Settings');

    expect(root().querySelector('app-screen-header .bar.stacked')).not.toBeNull();
    expect(controlsNamed(root(), 'Notifications'), 'no bell').toHaveLength(0);

    await harness.navigateByUrl('/more');
    await settle();
    await harness.navigateByUrl(SETTINGS_URL);
    await settle();

    expect(root().querySelector('app-screen-header .bar.stacked')).toBeNull();
    expect(controlsNamed(root(), 'Notifications'), 'no bell below More').toHaveLength(0);
  });
});
