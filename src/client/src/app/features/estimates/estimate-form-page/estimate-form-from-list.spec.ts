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
  LineItemRequest,
  EstimateResponse,
  JobListResponse,
  ProviderProfileResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { PROVIDER_ROUTES } from '../../../layout/provider-shell/provider-routes';
import { returnStateOf } from '../../../shared/history/return-target';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import { JobListService } from '../../../shared/jobs/job-list.service';
import { ToastKind, ToastService } from '../../../shared/ui/toast/toast.service';
import { jobListItem, jobListVisit } from '../../jobs/jobs.testing';
import { EstimateService } from '../estimate.service';
import { DocumentFormService } from '../../../shared/documents/document-form.service';
import { DocumentSheet } from '../../../shared/documents/document-sheet/document-sheet';
import {
  DOCUMENT_LOAD_ERROR_MESSAGE,
  DocumentLineItem,
} from '../../../shared/documents/document-views';
import {
  CATALOG_ITEMS,
  EstimatesHost,
  ITEMS,
  LINE_ITEMS,
  ME,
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
  text,
} from '../estimates.testing';

/*
 * The new Estimate form opened from the Estimates list (Design Note 4.14-T1, data flow 2 to 8; layouts
 * `layouts/estimate-from-list/`) at `/more/estimates-and-invoices/new-estimate`, with the app's own route entry, the
 * real screen header and Choose job. The list and Tax & Time zone are stand-ins. The server is stubbed at
 * `EstimateService` (profile, create), `JobListService` (the Jobs list) and `/api/me` at a `CurrentUserService` stub. Line items come through the
 * Estimate sheet's `items` model, as in the form's own spec. Found by role, accessible name and visible text.
 */

const LIST_URL = '/more/estimates-and-invoices';
const ORIGIN_URL = `${LIST_URL}?q=duct`;
const FORM_URL = '/more/estimates-and-invoices/new-estimate';
const SETTINGS_URL = '/more/tax-and-time-zone';
const CUSTOMER_TEXT = "Customer's data appears after Job is chosen.";
const TAKEN_TOAST = "That job can't take an estimate any more. Choose another job.";
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";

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
const TAKEN = jobListItem('Kitchen faucet replacement', { id: 'j-taken', hasEstimate: true });

type Create = (jobId: string, items: readonly LineItemRequest[]) => Observable<EstimateResponse>;

/** The Estimates list's route lets the router in (a guard that says no stands for a navigation that does not happen). */
let listOpens: boolean;

function jobsAnswer(items = [DUCTS, TAKEN, DECK]): Observable<JobListResponse> {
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

describe('DocumentFormPage from the Estimates list', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let create: ReturnType<typeof vi.fn<Create>>;
  let readJob: ReturnType<typeof vi.fn>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let readJobs: ReturnType<typeof vi.fn<() => Observable<JobListResponse>>>;

  const formRoute = PROVIDER_ROUTES.find((route) => route.path === FORM_URL.slice(1)) as Route;

  beforeEach(async () => {
    listOpens = true;
    create = vi.fn(() => of(savedEstimate()));
    readJob = vi.fn();
    readProfile = vi.fn(() => of(companyProfile()));
    readJobs = vi.fn(() => jobsAnswer());
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: EstimatesHost,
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
          useValue: { create, job: readJob, profile: readProfile, get: vi.fn() },
        },
        // The form's calls; the Estimate screen it opens after Save reads through the same stub.
        { provide: EstimateService, useExisting: DocumentFormService },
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

  function toast(): string | undefined {
    const host = harness.fixture.debugElement.query(By.directive(EstimatesHost));
    return host.injector.get(ToastService).toast()?.message;
  }

  /** The kind of the toast on screen, which sets its icon (BUG-066). */
  function toastKind(): ToastKind | undefined {
    const host = harness.fixture.debugElement.query(By.directive(EstimatesHost));
    return host.injector.get(ToastService).toast()?.kind;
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

  /** Opens the list, then the form over it as Add estimate does, with "Estimates" back to the list and its search. */
  async function openForm(): Promise<void> {
    await harness.navigateByUrl(ORIGIN_URL);
    await settle();
    await TestBed.inject(Router).navigateByUrl(FORM_URL, {
      state: returnStateOf({ label: 'Estimates', url: ORIGIN_URL }),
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

  function discardDialog(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === 'Discard changes?',
      ) ?? null
    );
  }

  async function giveItems(items: readonly DocumentLineItem[] = LINE_ITEMS): Promise<void> {
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(sheet, 'the Estimate sheet on the form').not.toBeNull();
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
    it('shows "‹ Estimates", the title "New estimate" and no bell, on a full-screen route, and reads only the profile', async () => {
      await openForm();

      expect(headerTitle(root())).toBe('New estimate');
      expect(TestBed.inject(Title).getTitle()).toBe('New estimate');
      expect(headerBack(root(), 'Estimates'), '‹ Estimates').not.toBeNull();
      expect(controlsNamed(root(), 'Notifications')).toHaveLength(0);
      expect(routeData()).toMatchObject({ fullScreen: true, fromList: true });
      expect(readProfile).toHaveBeenCalledOnce();
      expect(readJob).not.toHaveBeenCalled();
      expect(readJobs).not.toHaveBeenCalled();
    });

    it('shows "Job *" with "Choose job" above the sheet, the For card text, no title, $0.00 and Save inactive', async () => {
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
        'Estimate',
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

    it('with no return target, "‹ Estimates" goes to the Estimates list', async () => {
      await harness.navigateByUrl(FORM_URL);
      await settle();

      await tap(headerBack(root(), 'Estimates'), '‹ Estimates');
      await settleAfterBack();

      expect(url()).toBe(LIST_URL);
    });
  });

  describe('Choose job', () => {
    it('opens over the form from the Job field, reading the Jobs on each opening, with only the Jobs that take an Estimate', async () => {
      await openForm();

      await tap(jobField(), 'the Job field');

      expect(chooseJob(), 'Choose job').not.toBeNull();
      expect(readJobs).toHaveBeenCalledOnce();
      expect(jobCard('Duct cleaning, upstairs unit')).toBeTruthy();
      expect(jobCard('Deck board repair')).toBeTruthy();
      expect(jobCard('Kitchen faucet replacement')).toBeUndefined();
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
        'Estimate',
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

    it('sends the Line items for the chosen Job once and goes back to the list with its search', async () => {
      const answer = new Subject<EstimateResponse>();
      create.mockReturnValue(answer);
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await tap(save(), 'Save');
      await tap(save(), 'Save again');

      expect(create).toHaveBeenCalledOnce();
      expect(create).toHaveBeenCalledWith('j-ducts', ITEMS);

      answer.next(savedEstimate());
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(ORIGIN_URL);
      expect(readJob).not.toHaveBeenCalled();
    });

    for (const [name, failure] of [
      ['estimate.already_exists', problem(409, ApiProblemDetailsCode.Estimate_already_exists)],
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
      ['a deleted Job (404)', problem(404, ApiProblemDetailsCode.Resource_not_found)],
    ] as const) {
      it(`on ${name} clears the Job, opens Choose job again with a fresh read, keeps the items and says why`, async () => {
        create.mockReturnValue(throwError(() => failure));
        await openForm();
        await choose('Duct cleaning, upstairs unit');
        await giveItems();
        readJobs.mockReturnValue(jobsAnswer([{ ...DUCTS, hasEstimate: true }, DECK]));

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

        await tap(button('Close'), '✕');

        expect(accessibleName(jobField()!)).toMatch(/Choose job$/);
        expect(text(forCard()!)).toContain(CUSTOMER_TEXT);
        expect(isInactive(save())).toBe(true);
      });
    }

    // 4.14-T1 PR review: only the code means the Job is gone; a bare 404 (routing or a proxy) is a failed Save.
    it('on a 404 with no resource.not_found keeps the Job and shows the save banner with Try again', async () => {
      create.mockReturnValue(
        throwError(() => new SwaggerException('Not Found', 404, '', {}, null)),
      );
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(SAVE_ERROR);
      expect(toast()).not.toBe(TAKEN_TOAST);
      expect(chooseJob(), 'Choose job').toBeNull();
      expect(readJobs).toHaveBeenCalledOnce();
      expect(accessibleName(jobField()!)).toMatch(/Duct cleaning, upstairs unit$/);
      expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
    });

    // 4.14-T1 review (was deferred): the Job field does nothing while Save is on its way.
    it('ignores the Job field while Save is on its way', async () => {
      const answer = new Subject<EstimateResponse>();
      create.mockReturnValue(answer);
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();
      await tap(save(), 'Save');

      await tap(jobField(), 'the Job field');

      expect(chooseJob()).toBeNull();
      expect(readJobs).toHaveBeenCalledOnce();

      answer.next(savedEstimate());
      answer.complete();
      await settleAfterBack();

      expect(url()).toBe(ORIGIN_URL);
    });

    // 4.14-T1 review: the Estimate is saved even when the form stays, so a second Save could only be refused.
    it('when the list does not open after Save, the form starts again empty', async () => {
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();
      listOpens = false;

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(create).toHaveBeenCalledOnce();
      expect(url()).toBe(FORM_URL);
      expect(accessibleName(jobField()!)).toMatch(/Choose job$/);
      expect(text(forCard()!)).toContain(CUSTOMER_TEXT);
      expect(itemNames()).toEqual([]);
      expect(isInactive(save())).toBe(true);
      expect(toast()).toBeUndefined();
    });

    // 4.14-T1 review: the conflict banner's Reload has no Job of the URL to read.
    it('Reload of the conflict banner reads only the profile again and keeps the Job and the items', async () => {
      create.mockReturnValue(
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
      create.mockReturnValue(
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
      create.mockReturnValue(throwError(offline));
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();

      await tap(save(), 'Save');

      expect(text(root())).toContain(SAVE_ERROR);
      expect(chooseJob()).toBeNull();
      expect(accessibleName(jobField()!)).toMatch(/Duct cleaning, upstairs unit$/);
      expect(itemNames()).toEqual(ITEMS.map((item) => item.name));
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

    it('a chosen Job alone counts as a change: Cancel and "‹ Estimates" ask "Discard changes?"; Discard returns to the list', async () => {
      await openForm();
      await choose('Duct cleaning, upstairs unit');

      await tap(headerBack(root(), 'Estimates'), '‹ Estimates');
      expect(discardDialog(), 'from ‹ Estimates').not.toBeNull();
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
    it('keeps the chosen Job with the Line items, and Back brings both again with the Job read again', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxName: undefined, taxRate: 0 })));
      await openForm();
      await choose('Duct cleaning, upstairs unit');
      await giveItems();
      await tap(save(), 'Save');
      expect(create).not.toHaveBeenCalled();

      await tap(button('Go to Settings'), 'Go to Settings');
      await settleAfterBack();
      expect(url()).toBe(SETTINGS_URL);
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Estimate', url: FORM_URL },
      });

      // The rate is set up in Settings: the form reads the profile again on return. The Job changed meanwhile, and
      // is read again too (4.14-T1 review), so the title and the For card show what Save will copy.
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
      expect(headerBack(root(), 'Estimates'), '‹ Estimates').not.toBeNull();

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(create).toHaveBeenCalledWith('j-ducts', ITEMS);
      expect(url()).toBe(ORIGIN_URL);
    });
  });
});
