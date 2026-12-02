import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import { EstimateResponse, SwaggerException } from '../../../api/generated/api-client';
import { EstimateService } from '../estimate.service';
import { ESTIMATES_ROUTES } from '../estimates.routes';
import {
  EstimatesHost,
  JOB_ID,
  JOB_TITLE,
  OtherScreen,
  TAX_LINE,
  controlsNamed,
  headerBack,
  headerTitle,
  inOrder,
  savedEstimate,
  text,
} from '../estimates.testing';

/*
 * The saved, read-only Estimate (Design Note 4.1-T2 tests, section 4.1; layout `estimate_saved`) at
 * `/jobs/job-1/estimates/e-1`, opened directly, with the real screen header. The server is stubbed at
 * `EstimateService.get`; the Job screen is a placeholder. Found by role, accessible name and visible text only.
 *
 * Red by design until the build (4.1-T2, step 3).
 */

const LOAD_ERROR = "Couldn't load. Check your signal and try again.";
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

describe('EstimatePage', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;

  beforeEach(async () => {
    get = vi.fn((id: string) => of(savedEstimate(id)));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: EstimatesHost,
            children: [
              { path: 'jobs/:jobId/estimates', data: { tab: TAB }, children: ESTIMATES_ROUTES },
              { path: 'jobs/:id', title: 'Job', component: OtherScreen },
            ],
          },
        ]),
        { provide: EstimateService, useValue: { get } },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(): Promise<void> {
    await harness.navigateByUrl(`/jobs/${JOB_ID}/estimates/e-1`);
    await settle();
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function routeData(): Record<string, unknown> {
    let route: ActivatedRouteSnapshot = TestBed.inject(Router).routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.data;
  }

  it('reads the Estimate once, shows "‹ Job" and "Estimate" with the tab bar, and "‹ Job" opens the Job', async () => {
    await open();

    expect(get).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledWith('e-1');
    expect(headerTitle(root())).toBe('Estimate');
    expect(TestBed.inject(Title).getTitle()).toBe('Estimate');
    expect(routeData()['fullScreen']).toBeFalsy();

    await tap(headerBack(root(), 'Job'), '‹ Job');

    expect(TestBed.inject(Router).url).toBe(`/jobs/${JOB_ID}`);
  });

  it('shows the number, Draft, the Created date, the company, the Job title, the For card, the items and the totals', async () => {
    await open();

    const whole = text(root());
    const order = [
      'Green Lawn Care',
      '(555) 014-2290',
      '77 Birch Road, Springfield, IL 62704',
      'Estimate E-0001',
      'Draft',
      'Created 12/01/2026',
      JOB_TITLE,
      'For',
      'Maple Grove Townhomes',
      '418 Cedar Lane, Springfield, IL 62704',
      '(555) 013-4472',
      'Items',
      'Lawn mowing and edging',
      'Hedge trimming',
      'Mulch, 2 cubic yards',
      'Subtotal',
      'Total',
    ];
    expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
      true,
    );
    // Changed in 4.3-T2 (Design Note 4.3-T2 tests, section 4.4): the stored values in the shared block.
    expect(whole).toMatch(/Subtotal\s*\$275\.00/);
    expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
    expect(whole).toMatch(/Total\s*\$282\.43/);
    expect(whole).not.toContain('Number and date after Save');
  });

  it('shows the totals the server stored as they are, not worked out again from the items', async () => {
    get.mockImplementation((id: string) => of({ ...savedEstimate(id), tax: 7.42, total: 282.42 }));

    await open();

    const whole = text(root());
    expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.42/);
    expect(whole).toMatch(/Total\s*\$282\.42/);
    expect(whole).not.toContain('$7.43');
    expect(whole).not.toContain('$282.43');
  });

  it('shows Subtotal and Total with no tax line for a saved Estimate with no tax', async () => {
    get.mockImplementation((id: string) =>
      of({
        ...savedEstimate(id),
        taxName: undefined,
        taxRate: undefined,
        tax: undefined,
        total: 275,
      }),
    );

    await open();

    const whole = text(root());
    expect(whole).toMatch(/Subtotal\s*\$275\.00/);
    expect(whole).toMatch(/Total\s*\$275\.00/);
    expect(whole).not.toMatch(TAX_LINE);
  });

  it('is read-only: no Cancel, Save or Choose items, no text box and no empty rows', async () => {
    await open();

    expect(text(root())).toContain('Estimate E-0001');
    for (const name of ['Cancel', 'Save', 'Choose items']) {
      expect(controlsNamed(root(), name), name).toHaveLength(0);
    }
    expect(root().querySelectorAll('input, textarea, select, [role="textbox"]')).toHaveLength(0);
    expect(root().querySelectorAll('.empty-row')).toHaveLength(0);
  });

  it('when the Estimate cannot be read shows "Couldn\'t load…" with Try again, which reads it again', async () => {
    get.mockReturnValueOnce(throwError(() => new SwaggerException('x', 0, '', {}, null)));

    await open();

    expect(text(root())).toContain(LOAD_ERROR);
    expect(text(root())).not.toContain('Estimate E-0001');

    await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

    expect(get).toHaveBeenCalledTimes(2);
    expect(text(root())).toContain('Estimate E-0001');
  });
});
