import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { JobListItemResponse, JobListResponse, JobStatus } from '../../../api/generated/api-client';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { SEARCH_URL_DELAY_MS } from '../../../shared/url-search/url-search';
import { JobService } from '../job.service';
import { jobListItem, jobListVisit, text } from '../jobs.testing';
import { JobsPage } from './jobs-page';

@Component({
  selector: 'app-job-stub',
  template: 'Job',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class JobStub {}

/** The server's date: a Monday. The phone's date is set far from it, so a page that used it would show other groups. */
const TODAY = '2026-11-30';

const ITEMS: JobListItemResponse[] = [
  jobListItem('Fix the faucet', {
    customerName: 'Maple Street Dental',
    customerPhones: ['5550100101'],
    address: '2250 Willowbrook Heights Boulevard',
    nextVisit: jobListVisit('2026-11-30', 'Remove the old faucet'),
  }),
  jobListItem('Clean the gutters', {
    customerName: 'Riverside Bakery',
    customerPhones: ['5550100103'],
    nextVisit: jobListVisit('2026-12-01', 'Clean out the downspouts'),
  }),
  jobListItem('Install gutter guards', {
    customerName: 'Cedar Point Fitness',
    customerPhones: ['5550100105'],
    nextVisit: jobListVisit('2026-12-03', 'Measure the roof'),
  }),
  jobListItem('Paint the fence', {
    customerName: 'Brightside Daycare',
    nextVisit: jobListVisit('2026-12-08', 'Sand the boards'),
  }),
  jobListItem('Prune the oaks', {
    customerName: 'Hillcrest Clinic',
    nextVisit: jobListVisit('2026-12-16', 'Prune'),
  }),
  jobListItem('Unclog the drain', {
    customerName: 'Greenfield Church',
    lastVisit: jobListVisit('2026-11-24', 'Run the camera'),
  }),
  jobListItem('Replace the disposal', {
    status: JobStatus.Completed,
    customerName: 'Harbor View Cafe',
    paidOn: '2026-11-28',
  }),
  jobListItem('Repair the drywall', {
    status: JobStatus.Completed,
    customerName: 'Oakridge Apartments',
    paidOn: '2026-11-25',
  }),
  jobListItem('Build a deck', {
    status: JobStatus.Canceled,
    customerName: 'Sunrise Senior Living',
    canceledOn: '2026-11-24',
  }),
];

function answer(items: JobListItemResponse[] = ITEMS): Observable<JobListResponse> {
  return of({ today: TODAY, items });
}

describe('JobsPage', () => {
  let harness: RouterTestingHarness;
  let list: ReturnType<typeof vi.fn>;

  /** Opens `url`; each call of `JobService.list` answers with the next of `answers` (the last one repeats). */
  async function open(url: string, ...answers: Observable<JobListResponse>[]): Promise<void> {
    let call = 0;
    const given = answers.length ? answers : [answer()];
    list = vi.fn(() => given[Math.min(call++, given.length - 1)]);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'jobs', component: JobsPage },
          { path: 'jobs/:id', component: JobStub },
        ]),
        provideLocationMocks(),
        { provide: JobService, useValue: { list } },
      ],
    });
    harness = await RouterTestingHarness.create();
    // Listen to the browser's Back, as the app's router does from its first navigation.
    TestBed.inject(Router).initialNavigation();
    await harness.navigateByUrl(url);
    await wait(0);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-05-17T12:00:00Z'));
  });

  afterEach(() => vi.useRealTimers());

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
  }

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function url(): string {
    return TestBed.inject(Location).path();
  }

  function tabs(): HTMLButtonElement[] {
    return [...root().querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  }

  function selectedTab(): string | undefined {
    return tabs()
      .find((tab) => tab.getAttribute('aria-selected') === 'true')
      ?.textContent?.trim();
  }

  function tab(name: string): HTMLButtonElement {
    return tabs().find((candidate) => candidate.textContent?.trim() === name)!;
  }

  function field(): HTMLInputElement {
    return root().querySelector<HTMLInputElement>('#job-search')!;
  }

  async function type(value: string): Promise<void> {
    field().value = value;
    field().dispatchEvent(new Event('input'));
    await wait(0);
  }

  function descriptions(): string[] {
    return [...root().querySelectorAll('app-job-row .description')].map((e) => text(e));
  }

  /** The headings with the descriptions under each, in order. */
  function bands(): [string | undefined, string[]][] {
    return [...root().querySelectorAll('section.group')].map((group) => [
      group.querySelector('h2')?.textContent?.trim(),
      [...group.querySelectorAll('.description')].map((e) => text(e)),
    ]);
  }

  /** Every rule of the page's styles for a group heading or the Visits done band, also inside a media query. */
  function groupTitleRules(): { selector: string; body: string }[] {
    const css = Array.from(document.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .join('\n');
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map(([, selector, body]) => ({ selector: selector.trim(), body }))
      .filter(({ selector }) => /\.(group-title|visits-done)\b/.test(selector));
  }

  /** The one line of a search with no match: the shared component's heading, and no hint. */
  function noMatch(): { title?: string; hint?: string } {
    const line = root().querySelector('app-no-match');
    return {
      title: line?.querySelector('h2')?.textContent?.trim(),
      hint: line?.querySelector('p')?.textContent?.trim(),
    };
  }

  function empty(): { title?: string; text?: string } {
    return {
      title: root().querySelector('.empty-title')?.textContent?.trim(),
      text: root().querySelector('.empty-text')?.textContent?.trim(),
    };
  }

  describe('Active tab', () => {
    beforeEach(() => open('/jobs'));

    it('is open by default and loads the list once', () => {
      expect(selectedTab()).toBe('Active');
      expect(list).toHaveBeenCalledOnce();
      expect(root().querySelector('[role="tabpanel"]')?.getAttribute('aria-labelledby')).toBe(
        'job-tab-active',
      );
      expect(root().querySelector('h1')).toBeNull();
    });

    it('groups the Jobs by the next Visit from the server date, and the Jobs with all Visits past under Visits done', () => {
      expect(bands()).toEqual([
        ['Today', ['Fix the faucet']],
        ['Tomorrow', ['Clean the gutters']],
        ['Later this week', ['Install gutter guards']],
        ['Next week', ['Paint the fence']],
        ['Upcoming', ['Prune the oaks']],
        ['Visits done', ['Unclog the drain']],
      ]);
    });

    it('heads the band of Jobs with all Visits past "Visits done", in bold, as a rounded card inside the side padding', () => {
      const band = root().querySelector('h2.visits-done');

      expect(band?.textContent?.trim()).toBe('Visits done');
      expect(band?.classList).toContain('group-title');
      // jsdom draws nothing and resolves no `var(…)`, so the rules are read from the component's own styles.
      const rules = groupTitleRules();
      const bandRules = rules
        .filter(({ selector }) => selector.includes('visits-done'))
        .map(({ body }) => body);
      const titleRule = rules.find(({ selector }) =>
        /^\.group-title\[[^\]]*\]$/.test(selector),
      )?.body;
      expect(titleRule).toBeDefined();
      expect(bandRules).not.toHaveLength(0);
      // Bold: the label role of every group heading, weight 600 in _tokens.scss.
      expect(titleRule).toMatch(/font-weight:\s*var\(--typography-label-font-weight\)/);
      expect(bandRules.join(' ')).toMatch(/border-radius:\s*var\(--rounded-lg\)/);
      // 12 px above and below, 16 px at the sides: the text lines up with the text of the rows.
      expect(bandRules.join(' ')).toMatch(/padding:\s*var\(--spacing-3\) var\(--spacing-4\);/);
      expect(bandRules.join(' ')).toMatch(/background-color:\s*var\(--color-warning-tint\)/);
      // Not pulled out to the edges of the column, at any width.
      for (const { body } of rules) {
        expect(body).not.toMatch(
          /margin[\w-]*:(?:[^;]*[\s(])?-(?:\d|var|calc)|margin[\w-]*:[^;]*\*\s*-1/,
        );
      }
    });

    it('shows a row with the description, Customer, address, date and purpose, linking to the Job', () => {
      const row = root().querySelector('app-job-row')!;

      expect([...row.querySelectorAll('.text > *')].map((part) => text(part))).toEqual([
        'Fix the faucet',
        'Maple Street Dental',
        '2250 Willowbrook Heights Boulevard',
        '11/30/2026',
        'Remove the old faucet',
      ]);
      expect(row.querySelector('a')?.getAttribute('href')).toBe('/jobs/id-Fix%20the%20faucet');
    });

    it('has a labelled search field with the placeholder Job, customer or address and no clear button until there is text', () => {
      expect(field().placeholder).toBe('Job, customer or address');
      expect(field().labels?.[0].textContent?.trim()).toBe('Search jobs');
      expect(field().labels?.[0].classList).not.toContain('visually-hidden');
      expect(root().querySelector('button[aria-label="Clear search"]')).toBeNull();
    });
  });

  describe('Completed and Canceled tabs', () => {
    it('opens Completed from ?tab=, newest payment first, each Job with its green Paid chip', async () => {
      await open('/jobs?tab=completed');

      expect(selectedTab()).toBe('Completed');
      expect(bands()).toEqual([[undefined, ['Replace the disposal', 'Repair the drywall']]]);
      expect([...root().querySelectorAll('.chip')].map((chip) => text(chip))).toEqual([
        'Paid 11/28/2026',
        'Paid 11/25/2026',
      ]);
    });

    it('opens Canceled from ?tab=, with its red Canceled chip', async () => {
      await open('/jobs?tab=canceled');

      expect(selectedTab()).toBe('Canceled');
      expect(descriptions()).toEqual(['Build a deck']);
      expect(text(root().querySelector('.chip')!)).toBe('Canceled 11/24/2026');
    });

    it('opens Active for a ?tab= that is not a tab', async () => {
      await open('/jobs?tab=paid');

      expect(selectedTab()).toBe('Active');
    });
  });

  describe('tabs', () => {
    beforeEach(() => open('/jobs'));

    it('switch without loading again, writing ?tab= and replacing the entry; Active has no ?tab=', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');

      tab('Completed').click();
      await wait(0);
      expect(url()).toBe('/jobs?tab=completed');
      expect(selectedTab()).toBe('Completed');
      expect(descriptions()).toEqual(['Replace the disposal', 'Repair the drywall']);
      expect(navigate.mock.calls[0][1]).toMatchObject({ replaceUrl: true });

      tab('Canceled').click();
      await wait(0);
      expect(url()).toBe('/jobs?tab=canceled');
      expect(descriptions()).toEqual(['Build a deck']);

      tab('Active').click();
      await wait(0);
      expect(url()).toBe('/jobs');
      expect(descriptions()).toHaveLength(6);
      expect(list).toHaveBeenCalledOnce();
    });

    it('keep the search text, in the field and in the URL', async () => {
      await type('repair');
      await wait(SEARCH_URL_DELAY_MS);
      expect(url()).toBe('/jobs?q=repair');
      expect(descriptions()).toEqual([]);

      tab('Completed').click();
      await wait(0);

      expect(url()).toBe('/jobs?q=repair&tab=completed');
      expect(field().value).toBe('repair');
      expect(descriptions()).toEqual(['Repair the drywall']);

      await type('disposal');
      await wait(SEARCH_URL_DELAY_MS);
      expect(url()).toBe('/jobs?q=disposal&tab=completed');
      expect(descriptions()).toEqual(['Replace the disposal']);
    });

    it('keep text typed a moment before, which has no place in the URL yet', async () => {
      await type('drywall');
      tab('Completed').click();
      await wait(0);

      expect(url()).toBe('/jobs?q=drywall&tab=completed');
      expect(field().value).toBe('drywall');
      expect(descriptions()).toEqual(['Repair the drywall']);

      await wait(SEARCH_URL_DELAY_MS * 2);
      expect(url()).toBe('/jobs?q=drywall&tab=completed');
      expect(field().value).toBe('drywall');
    });

    it('move with the arrow keys', async () => {
      tab('Active').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      );
      await wait(0);

      expect(selectedTab()).toBe('Completed');
      expect(url()).toBe('/jobs?tab=completed');
    });
  });

  describe('search', () => {
    beforeEach(() => open('/jobs'));

    it('filters at once in the open tab and writes the trimmed text as ?q= 300 ms after the last key', async () => {
      await type('GUTTER ');

      expect(bands()).toEqual([
        ['Tomorrow', ['Clean the gutters']],
        ['Later this week', ['Install gutter guards']],
      ]);
      expect(url()).toBe('/jobs');

      await wait(SEARCH_URL_DELAY_MS);
      expect(url()).toBe('/jobs?q=GUTTER');
      expect(field().value).toBe('GUTTER ');
    });

    it('counts the Jobs of the open tab: "6 jobs", "2 jobs" on Completed, then "1 job found", then "0 jobs found"', async () => {
      const counter = () => root().querySelector('.counter')?.textContent?.trim();
      expect(counter()).toBe('6 jobs');
      expect(root().querySelector('.counter')?.getAttribute('role')).toBe('status');

      tab('Completed').click();
      await wait(0);
      expect(counter()).toBe('2 jobs');

      tab('Active').click();
      await wait(0);

      await type('riverside');
      expect(counter()).toBe('1 job found');

      await type('zzz');
      expect(counter()).toBe('0 jobs found');
    });

    it('finds by the Customer name', async () => {
      await type('riverside');

      expect(descriptions()).toEqual(['Clean the gutters']);
    });

    it('finds by the address', async () => {
      await type('willowbrook');

      expect(descriptions()).toEqual(['Fix the faucet']);
    });

    it('finds every word typed, in any order, across the description, the Customer and the address', async () => {
      await type('dental faucet');
      expect(descriptions()).toEqual(['Fix the faucet']);

      await type('boulevard maple');
      expect(descriptions()).toEqual(['Fix the faucet']);

      await type('faucet bakery');
      expect(descriptions()).toEqual([]);
    });

    it('does not search the phone', async () => {
      await type('5550100103');

      expect(descriptions()).toEqual([]);
    });

    it('does not look at the other tabs', async () => {
      await type('disposal');

      expect(descriptions()).toEqual([]);
      expect(noMatch()).toEqual({ title: "No jobs found for 'disposal'.", hint: undefined });
    });

    it.each(['Active', 'Completed', 'Canceled'])(
      'says no Job is found in one line on %s, with the text in straight quotes and no icon',
      async (name) => {
        tab(name).click();
        await wait(0);
        await type('  zzz ');

        expect(selectedTab()).toBe(name);
        expect(noMatch()).toEqual({ title: "No jobs found for 'zzz'.", hint: undefined });
        expect(root().querySelector('.empty-icon')).toBeNull();
        expect(root().querySelector('.empty-title')).toBeNull();
        expect(root().querySelector('[role="tablist"]')).not.toBeNull();
      },
    );

    it('clears with the button, which gives the focus back to the field', async () => {
      await type('zzz');
      const clear = root().querySelector<HTMLButtonElement>('button[aria-label="Clear search"]')!;

      clear.click();
      await wait(0);

      expect(field().value).toBe('');
      expect(document.activeElement).toBe(field());
      expect(descriptions()).toHaveLength(6);
      await wait(SEARCH_URL_DELAY_MS);
      expect(url()).toBe('/jobs');
    });
  });

  describe('the URL', () => {
    it('opens with the tab and the search of ?tab= and ?q=', async () => {
      await open('/jobs?tab=completed&q=repair');

      expect(selectedTab()).toBe('Completed');
      expect(field().value).toBe('repair');
      expect(descriptions()).toEqual(['Repair the drywall']);
    });

    it('opens Active with no search from /jobs, which is what Jobs in the bar opens', async () => {
      await open('/jobs?tab=completed&q=repair');

      await harness.navigateByUrl('/jobs');
      await wait(0);

      expect(selectedTab()).toBe('Active');
      expect(field().value).toBe('');
      expect(descriptions()).toHaveLength(6);
    });

    it('brings the tab and the search back with ← Back from a Job, also when the Provider tapped the row at once', async () => {
      await open('/jobs');
      tab('Completed').click();
      await wait(0);
      await type('dis');
      expect(url()).toBe('/jobs?tab=completed');

      root().querySelector<HTMLAnchorElement>('app-job-row a')!.click();
      await wait(0);
      expect(url()).toBe('/jobs/id-Replace%20the%20disposal');

      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);

      expect(url()).toBe('/jobs?tab=completed&q=dis');
      expect(selectedTab()).toBe('Completed');
      expect(field().value).toBe('dis');
      expect(descriptions()).toEqual(['Replace the disposal']);
    });
  });

  describe('empty tabs', () => {
    it.each([
      ['/jobs', 'No active jobs yet.', 'Tap Add job to create one.'],
      ['/jobs?tab=completed', 'No completed jobs yet.', 'Paid jobs show up here.'],
      ['/jobs?tab=canceled', 'No canceled jobs yet.', 'Jobs you cancel show up here.'],
    ])('%s says "%s"', async (address, title, line) => {
      await open(address, answer([]));

      expect(empty()).toEqual({ title, text: line });
      expect(root().querySelector('.empty-icon')).not.toBeNull();
      expect(root().querySelector('[role="tablist"]')).not.toBeNull();
      expect(root().querySelector('#job-search')).not.toBeNull();
      expect(root().querySelector('.counter')).toBeNull();
    });

    it('says no Job is found for a search on a tab with no Jobs, and the tab text again once it is cleared', async () => {
      await open('/jobs', answer([]));

      await type('zzz');
      expect(noMatch()).toEqual({ title: "No jobs found for 'zzz'.", hint: undefined });
      expect(root().querySelector('.empty-title'), 'no empty-state title').toBeNull();

      await type('');
      expect(empty()).toEqual({ title: 'No active jobs yet.', text: 'Tap Add job to create one.' });
      expect(root().querySelector('app-no-match'), 'no no-match line').toBeNull();
    });

    it('says the tab is empty when the other tabs have Jobs', async () => {
      await open(
        '/jobs?tab=canceled',
        answer(ITEMS.filter((item) => item.status === JobStatus.Active)),
      );

      expect(empty().title).toBe('No canceled jobs yet.');
    });
  });

  describe('loading and failure', () => {
    it('shows nothing for 300 ms, then a skeleton of three cards, under the tabs and the search', async () => {
      const pending = new Subject<JobListResponse>();
      await open('/jobs', pending);

      expect(root().querySelector('app-screen-state')?.getAttribute('aria-busy')).toBe('true');
      expect(root().querySelector('.skeleton-card')).toBeNull();
      expect(tabs()).toHaveLength(3);
      expect(field()).not.toBeNull();

      await wait(SKELETON_DELAY_MS);
      expect(root().querySelectorAll('.skeleton-card')).toHaveLength(3);

      pending.next({ today: TODAY, items: ITEMS });
      pending.complete();
      await wait(0);
      expect(root().querySelector('.skeleton-card')).toBeNull();
      expect(bands()[0][0]).toBe('Today');
    });

    it('says "Couldn’t load." in the centre, with the grey line and an outlined Try again, under the tabs and the search', async () => {
      await open(
        '/jobs',
        throwError(() => new Error('offline')),
      );

      const alert = root().querySelector('[role="alert"]')!;
      expect(alert.querySelector('h2')?.textContent?.trim()).toBe("Couldn't load.");
      expect(alert.querySelector('p')?.textContent?.trim()).toBe(
        'Check your signal and try again.',
      );
      expect(root().querySelector('button.retry')?.textContent?.trim()).toBe('Try again');
      expect(root().querySelector('app-banner')).toBeNull();
      expect(tabs()).toHaveLength(3);
      expect(field()).not.toBeNull();
    });

    it('loads the list again on Try again', async () => {
      await open(
        '/jobs',
        throwError(() => new Error('offline')),
        answer(),
      );

      root().querySelector<HTMLButtonElement>('button.retry')!.click();
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(root().querySelector('[role="alert"]')).toBeNull();
      expect(bands()[0][0]).toBe('Today');
    });

    it('fails again to the error when the second load fails too', async () => {
      await open(
        '/jobs',
        throwError(() => new Error('offline')),
      );

      root().querySelector<HTMLButtonElement>('button.retry')!.click();
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(root().querySelector('[role="alert"]')).not.toBeNull();
    });
  });
});
