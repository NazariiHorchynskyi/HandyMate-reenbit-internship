import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  EstimateListItemResponse,
  EstimateListResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { VISIT_NOW } from '../../../shared/time/visit-now';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { ToastOutlet } from '../../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { OtherScreen, headerBack, headerTitle, text } from '../../estimates/estimates.testing';
import { ESTIMATES_AND_INVOICES_ROUTES } from '../estimates-and-invoices.routes';
import { EstimatesListService } from '../estimates-list.service';
import { ROWS, TODAY, estimateRow } from '../estimates-and-invoices.testing';

/*
 * The Estimates & Invoices screen (Design Note 4.13-T2, section 4.2; layouts `layouts/estimates-list/`) at
 * `/more/estimates-and-invoices`, with the real screen header and toast outlet. The server is stubbed at
 * `EstimatesListService.list`; "now" is fixed on the Provider's date (`VISIT_NOW`), and the phone's clock is set far
 * from it, so a page that used it would show other groups. Found by role, accessible name and visible text.
 *
 * Red by design until the build (step C).
 */

const LIST_URL = '/more/estimates-and-invoices';

/** The shell's parts the screen needs: the header, the routed screen and the toast outlet. */
@Component({
  selector: 'app-list-host',
  imports: [RouterOutlet, ScreenHeader, ToastOutlet],
  providers: [AppHistoryService, ToastService],
  template: '<app-screen-header /><router-outlet /><app-toast-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ListHost {}

function answer(
  items: readonly EstimateListItemResponse[] = ROWS,
): Observable<EstimateListResponse> {
  return of({ items: [...items] });
}

describe('EstimatesAndInvoicesPage', () => {
  let harness: RouterTestingHarness;
  let list: ReturnType<typeof vi.fn<() => Observable<EstimateListResponse>>>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-05-17T12:00:00Z'));
  });

  afterEach(() => vi.useRealTimers());

  /** Opens `url`; each read answers with the next of `answers` (the last one repeats). */
  async function open(
    url = LIST_URL,
    ...answers: Observable<EstimateListResponse>[]
  ): Promise<void> {
    let call = 0;
    const given = answers.length ? answers : [answer()];
    list = vi.fn(() => given[Math.min(call++, given.length - 1)]);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: ListHost,
            children: [
              { path: 'more', title: 'More', component: OtherScreen },
              {
                path: 'more/estimates-and-invoices',
                title: 'Estimates & Invoices',
                children: ESTIMATES_AND_INVOICES_ROUTES,
              },
              { path: 'jobs/:jobId/estimates/:id', title: 'Estimate', component: OtherScreen },
            ],
          },
        ]),
        { provide: EstimatesListService, useValue: { list } },
        { provide: VISIT_NOW, useValue: () => ({ date: TODAY, time: '10:00' }) },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await wait(0);
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    harness.detectChanges();
  }

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function page(): HTMLElement {
    return root().querySelector<HTMLElement>('app-estimates-and-invoices-page') ?? root();
  }

  function tabs(): HTMLButtonElement[] {
    return [...page().querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  }

  function tab(name: string): HTMLButtonElement | undefined {
    return tabs().find((candidate) => text(candidate) === name);
  }

  function selectedTab(): string | undefined {
    const selected = tabs().find((candidate) => candidate.getAttribute('aria-selected') === 'true');
    return selected ? text(selected) : undefined;
  }

  /** The search field, found by its visible label. */
  function field(): HTMLInputElement | null {
    const label = [...page().querySelectorAll('label')].find((l) => text(l) === 'Search estimates');
    return label?.htmlFor ? page().querySelector<HTMLInputElement>(`#${label.htmlFor}`) : null;
  }

  async function type(value: string): Promise<void> {
    const input = field();
    expect(input, 'the search field').not.toBeNull();
    input!.value = value;
    input!.dispatchEvent(new Event('input'));
    await wait(0);
  }

  /** The counter line under the search. */
  function counter(): string | undefined {
    const status = [...page().querySelectorAll('[role="status"]')].find((element) =>
      /\bestimates?\b/.test(text(element)),
    );
    return status ? text(status) : undefined;
  }

  function cards(): HTMLElement[] {
    return [...page().querySelectorAll<HTMLElement>('app-estimate-card')];
  }

  /** The headings with the numbers of the cards under each, in order. */
  function groups(): [string, string[]][] {
    return [...page().querySelectorAll('section')].map((section) => [
      text(section.querySelector('h2')!),
      [...section.querySelectorAll('app-estimate-card')].map(
        (card) => /E-\d{4}/.exec(text(card))?.[0] ?? '',
      ),
    ]);
  }

  function addEstimate(): HTMLButtonElement | undefined {
    return [...root().querySelectorAll<HTMLButtonElement>('app-sticky-action-bar button')].find(
      (button) => text(button) === 'Add estimate',
    );
  }

  function toastText(): string {
    const outlet = root().querySelector('app-toast-outlet');
    return outlet ? text(outlet) : '';
  }

  describe('opening', () => {
    it('shows "‹ More" on its own row and the title "Estimates & Invoices", with no bell', async () => {
      await open();

      expect(TestBed.inject(Title).getTitle()).toBe('Estimates & Invoices');
      expect(headerTitle(root())).toBe('Estimates & Invoices');
      expect(headerBack(root(), 'More'), '‹ More').not.toBeNull();
      expect(root().querySelector('app-screen-header .bar.stacked')).not.toBeNull();
      expect(root().querySelector('button[aria-label="Notifications"]')).toBeNull();
    });

    it('"‹ More" returns to More', async () => {
      await open();

      expect(headerBack(root(), 'More'), '‹ More').not.toBeNull();
      headerBack(root(), 'More')!.click();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe('/more');
    });

    it('has the tabs Estimates and Invoices, with Estimates selected, and reads the Estimates once', async () => {
      await open();

      expect(tabs().map((candidate) => text(candidate))).toEqual(['Estimates', 'Invoices']);
      expect(selectedTab()).toBe('Estimates');
      expect(list).toHaveBeenCalledOnce();
    });

    it('ties the tabs to one tab panel, labelled by the selected tab', async () => {
      await open();
      const panel = page().querySelector<HTMLElement>('[role="tabpanel"]');
      expect(panel, 'the tab panel').toBeTruthy();

      for (const candidate of tabs()) {
        expect(candidate.getAttribute('aria-controls')).toBe(panel!.id);
      }
      expect(panel!.getAttribute('aria-labelledby')).toBe(tab('Estimates')!.id);

      tab('Invoices')!.click();
      await wait(0);

      expect(page().querySelector('[role="tabpanel"]')!.getAttribute('aria-labelledby')).toBe(
        tab('Invoices')!.id,
      );
    });
  });

  describe('the Invoices tab', () => {
    it('shows "No invoices yet." and nothing else: no search, no counter, no cards, no Add estimate', async () => {
      await open();

      expect(tab('Invoices'), 'Invoices').toBeTruthy();
      tab('Invoices')!.click();
      await wait(0);

      expect(selectedTab()).toBe('Invoices');
      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?tab=invoices`);
      expect(text(page())).toContain('No invoices yet.');
      expect(field()).toBeNull();
      expect(counter()).toBeUndefined();
      expect(cards()).toEqual([]);
      expect(addEstimate()).toBeUndefined();
      expect(page().querySelector('a, button:not([role="tab"])')).toBeNull();
    });

    it('opens on Invoices from ?tab=invoices, and Estimates brings the list back', async () => {
      await open(`${LIST_URL}?tab=invoices`);

      expect(selectedTab()).toBe('Invoices');

      expect(tab('Estimates'), 'Estimates').toBeTruthy();
      tab('Estimates')!.click();
      await wait(0);

      expect(selectedTab()).toBe('Estimates');
      expect(TestBed.inject(Location).path()).toBe(LIST_URL);
      expect(cards()).toHaveLength(6);
    });
  });

  describe('the list', () => {
    it('groups the cards under "Today", "Yesterday" and "Wed, Nov 25", newest first', async () => {
      await open();

      expect(groups()).toEqual([
        ['Today', ['E-0047', 'E-0046']],
        ['Yesterday', ['E-0045']],
        ['Wed, Nov 25', ['E-0044', 'E-0043', 'E-0042']],
      ]);
    });

    it('shows the label "Search estimates", the hint "Customer or job" and the counter "6 estimates", with no total', async () => {
      await open();

      expect(field(), 'the field with its label').not.toBeNull();
      expect(field()!.placeholder).toBe('Customer or job');
      expect(counter()).toBe('6 estimates');
      expect(counter()).not.toContain('$');
    });

    it('says "1 estimate" for one Estimate', async () => {
      await open(LIST_URL, answer([estimateRow()]));

      expect(counter()).toBe('1 estimate');
    });
  });

  describe('the search', () => {
    it('"duct" shows one card and "1 estimate found"', async () => {
      await open();

      await type('duct');

      expect(groups()).toEqual([['Wed, Nov 25', ['E-0044']]]);
      expect(counter()).toBe('1 estimate found');
    });

    it('finds words of the title and the name in any order, and says "3 estimates found" for three', async () => {
      await open();

      await type('dana faucet');
      expect(groups()).toEqual([['Today', ['E-0047']]]);
      expect(counter()).toBe('1 estimate found');

      // "Gutter cleaning…", "Duct cleaning" and "Water heater flush".
      await type('ea');
      expect(groups()).toEqual([
        ['Yesterday', ['E-0045']],
        ['Wed, Nov 25', ['E-0044', 'E-0042']],
      ]);
      expect(counter()).toBe('3 estimates found');
    });

    it('"gazebo" shows "0 estimates found" and "No estimates found for \'gazebo\'." with no icon and no hint', async () => {
      await open();

      await type('gazebo');

      expect(counter()).toBe('0 estimates found');
      expect(text(page())).toContain("No estimates found for 'gazebo'.");
      expect(text(page())).not.toContain('Check the spelling');
      expect(page().querySelector('.empty-icon')).toBeNull();
      expect(cards()).toEqual([]);
    });

    it('does not search the number', async () => {
      await open();

      await type('E-0047');

      expect(counter()).toBe('0 estimates found');
    });

    it('clearing the field shows all the cards again', async () => {
      await open();
      await type('duct');
      expect(cards()).toHaveLength(1);

      await type('');

      expect(cards()).toHaveLength(6);
      expect(counter()).toBe('6 estimates');
    });

    it('shows ✕ "Clear search" only while there is text; it empties the field and puts the focus back in it', async () => {
      await open();
      const clear = (): HTMLButtonElement | null =>
        page().querySelector<HTMLButtonElement>('button[aria-label="Clear search"]');
      expect(clear()).toBeNull();

      await type('duct');
      expect(clear(), 'Clear search').toBeTruthy();
      clear()!.click();
      await wait(0);

      expect(field()!.value).toBe('');
      expect(document.activeElement).toBe(field());
      expect(cards()).toHaveLength(6);
      expect(clear()).toBeNull();
    });

    it('keeps the search in the URL as ?q=', async () => {
      await open(`${LIST_URL}?q=duct`);

      expect(field()?.value).toBe('duct');
      expect(cards()).toHaveLength(1);
    });

    // Added in the 4.13-T2 build review: the search survives a tab change (`selectTab` takes the pending text).
    it('keeps the search across Invoices and back, in the URL and in the field', async () => {
      await open();
      await type('duct');

      tab('Invoices')!.click();
      await wait(0);
      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=duct&tab=invoices`);

      tab('Estimates')!.click();
      await wait(0);

      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=duct`);
      expect(field()?.value).toBe('duct');
      expect(cards()).toHaveLength(1);
    });

    // Added in the 4.13-T2 build review: a card tapped before the URL follows the typing writes the search first.
    it('brings the search back with ← Back from an Estimate, also when the card was tapped at once', async () => {
      await open();
      await type('faucet');
      expect(TestBed.inject(Location).path()).toBe(LIST_URL);

      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);
      expect(TestBed.inject(Router).url).toBe('/jobs/job-47/estimates/e-47');

      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);

      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=faucet`);
      expect(field()?.value).toBe('faucet');
      expect(cards()).toHaveLength(1);
    });
  });

  describe('no Estimates', () => {
    it('shows "0 estimates", "No estimates yet." and "Tap Add estimate to create one."', async () => {
      await open(LIST_URL, answer([]));

      expect(counter()).toBe('0 estimates');
      expect(text(page())).toContain('No estimates yet.');
      expect(text(page())).toContain('Tap Add estimate to create one.');
      expect(page().querySelector('.empty-icon')).toBeNull();
      expect(cards()).toEqual([]);
    });
  });

  describe('a tap on a card', () => {
    it('opens the Estimate screen of its Job with "Estimates" back to the list and its search', async () => {
      await open();
      await type('faucet');

      expect(cards(), 'the card').toHaveLength(1);
      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe('/jobs/job-47/estimates/e-47');
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Estimates', url: `${LIST_URL}?q=faucet` },
      });
    });
  });

  describe('Add estimate', () => {
    it('is pinned at the bottom with cards, with no match and with no Estimates', async () => {
      await open();
      expect(addEstimate(), 'with cards').toBeTruthy();

      await type('gazebo');
      expect(addEstimate(), 'no match').toBeTruthy();

      TestBed.resetTestingModule();
      await open(LIST_URL, answer([]));
      expect(addEstimate(), 'no Estimates').toBeTruthy();
    });

    it('is there while loading and after a failed read', async () => {
      await open(LIST_URL, new Subject<EstimateListResponse>());
      await wait(SKELETON_DELAY_MS);
      expect(addEstimate(), 'loading').toBeTruthy();

      TestBed.resetTestingModule();
      await open(
        LIST_URL,
        throwError(() => new SwaggerException('x', 0, '', {}, null)),
      );
      expect(addEstimate(), 'error').toBeTruthy();
    });

    it('is a stub until 4.14: it shows "Coming soon" and stays on the list', async () => {
      await open();

      expect(addEstimate(), 'Add estimate').toBeTruthy();
      addEstimate()!.click();
      await wait(0);

      expect(toastText()).toBe('Coming soon');
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
    });
  });

  describe('loading and error', () => {
    it('shows the shared skeleton after 300 ms while the Estimates load', async () => {
      await open(LIST_URL, new Subject<EstimateListResponse>());
      await wait(SKELETON_DELAY_MS);

      expect(page().querySelector('app-screen-state .skeleton')).not.toBeNull();
      expect(cards()).toEqual([]);
    });

    it('shows "Couldn\'t load." with Try again, which reads the Estimates again', async () => {
      await open(
        LIST_URL,
        throwError(() => new SwaggerException('x', 0, '', {}, null)),
        answer(),
      );

      expect(text(page())).toContain("Couldn't load.");
      expect(text(page())).toContain('Check your signal and try again.');
      expect(cards()).toEqual([]);

      const retry = [...page().querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => text(button) === 'Try again',
      );
      expect(retry, 'Try again').toBeTruthy();
      retry!.click();
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(6);
    });
  });
});
