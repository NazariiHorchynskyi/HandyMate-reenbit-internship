import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import {
  headerBack,
  headerBell,
  headerTitle,
} from '../../../layout/provider-shell/screen-header/screen-header.testing';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { returnStateOf } from '../../../shared/history/return-target';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { INVOICES_ROUTES } from '../invoices.routes';

/*
 * The Invoice screen stub (Design Note 5.1-T2, decision 3), with the real screen header: no bell while it is open, the
 * header it set is cleared when the Provider leaves, and "‹ Job" comes from the return target or the Job of the URL.
 */

@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [
    AppHistoryService,
    { provide: APP_HISTORY, useExisting: AppHistoryService },
    ToastService,
  ],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

@Component({
  selector: 'app-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

describe('InvoicePage', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              { path: 'jobs/:jobId/invoices', children: INVOICES_ROUTES },
              { path: 'other', title: 'Other', component: Other },
            ],
          },
        ]),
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

  async function go(url: string, state?: unknown): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url, { state: state as object | undefined });
    await settle();
  }

  it('shows the title "Invoice", "‹ Job" and no bell', async () => {
    await go('/jobs/job-1/invoices/i-1');

    expect(headerTitle(root())).toBe('Invoice');
    expect(headerBack(root(), 'Job')).not.toBeNull();
    expect(headerBell(root())).toBeNull();
  });

  it('puts the return target it was opened with in the back', async () => {
    await go('/jobs/job-1/invoices/i-1', returnStateOf({ label: 'Invoices', url: '/invoices' }));

    expect(headerBack(root(), 'Invoices')).not.toBeNull();
  });

  it("gives the header back on leaving: the bell returns and the title is the next screen's", async () => {
    await go('/jobs/job-1/invoices/i-1');
    expect(headerBell(root())).toBeNull();

    await go('/other');

    expect(headerBell(root())).not.toBeNull();
    expect(headerTitle(root())).toBe('Other');
    expect(headerBack(root(), 'Job')).toBeNull();
  });

  // Added in 5.5-T2 (Design Note 5.5-T2, decision 4): opened from the Invoices tab of Estimates & Invoices.
  it('from the Invoices list shows "‹ Invoices" on a row of its own and asks the tab bar for More', async () => {
    const header = TestBed.inject(ScreenHeaderService);
    await go(
      '/jobs/job-1/invoices/i-1',
      returnStateOf({ label: 'Invoices', url: '/more/estimates-and-invoices?q=duct&tab=invoices' }),
    );

    expect(headerBack(root(), 'Invoices')).not.toBeNull();
    expect(root().querySelector('app-screen-header .bar.stacked')).not.toBeNull();
    expect(header.activeTab()).toBe('more');
  });

  // Added in the 5.5-T2 review (finding V1): the More override goes with the screen.
  it('forgets the More override when the Provider leaves an Invoice opened from the list', async () => {
    const header = TestBed.inject(ScreenHeaderService);
    await go(
      '/jobs/job-1/invoices/i-1',
      returnStateOf({ label: 'Invoices', url: '/more/estimates-and-invoices?tab=invoices' }),
    );
    expect(header.activeTab()).toBe('more');

    await go('/other');

    expect(header.activeTab()).toBeNull();
  });

  it('from the Job shows "‹ Job" on the title\'s row and no tab override', async () => {
    const header = TestBed.inject(ScreenHeaderService);
    await go('/jobs/job-1/invoices/i-1', returnStateOf({ label: 'Job', url: '/jobs/job-1' }));

    expect(headerBack(root(), 'Job')).not.toBeNull();
    expect(root().querySelector('app-screen-header .bar.stacked')).toBeNull();
    expect(header.activeTab()).toBeNull();
  });
});
