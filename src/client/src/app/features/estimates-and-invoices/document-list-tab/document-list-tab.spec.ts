import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { EMPTY, Observable, Subject, of, throwError } from 'rxjs';
import { SwaggerException } from '../../../api/generated/api-client';
import { VISIT_NOW } from '../../../shared/time/visit-now';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { emptyIconName } from '../../../shared/ui/screen-state/screen-state.testing';
import { OtherScreen, text } from '../../estimates/estimates.testing';
import { DocumentRow, INVOICE_LIST, LIST_READ_TIMEOUT_MS } from '../document-kinds';
import { TODAY } from '../estimates-and-invoices.testing';
import { INVOICE_ROWS, invoiceRow } from '../invoices.testing';
import { DocumentListTab } from './document-list-tab';

/*
 * The list tab of Estimates & Invoices (Design Note 5.5-T2, decision 1; layouts `layouts/invoices-list/`) with
 * `INVOICE_LIST` and a stubbed `load`; "today" is the Provider's date (`VISIT_NOW`, Mon, Nov 30, 2026). The Estimates
 * kind is covered through the page spec. Found by role and visible text.
 */

const RETURN_URL = '/more/estimates-and-invoices?tab=invoices';

@Component({
  selector: 'app-tab-host',
  imports: [DocumentListTab],
  template: `<app-document-list-tab
    [kind]="kind"
    [load]="load"
    [text]="text()"
    [search]="search()"
    [returnUrl]="returnUrl"
    (typed)="typed.push($event)"
    (opened)="openedCount = openedCount + 1"
    (counterChange)="counters.push($event)"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TabHost {
  readonly kind = INVOICE_LIST;
  load: () => Observable<readonly DocumentRow[]> = () => of(INVOICE_ROWS);
  readonly text = signal('');
  readonly search = signal('');
  readonly returnUrl = RETURN_URL;
  readonly typed: string[] = [];
  readonly counters: string[] = [];
  openedCount = 0;
}

describe('DocumentListTab', () => {
  let fixture: ComponentFixture<TabHost>;
  let load: ReturnType<typeof vi.fn<() => Observable<readonly DocumentRow[]>>>;

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Renders the tab; each read answers with the next of `answers` (the last one repeats). */
  async function render(...answers: Observable<readonly DocumentRow[]>[]): Promise<void> {
    let call = 0;
    const given = answers.length ? answers : [of(INVOICE_ROWS)];
    load = vi.fn(() => given[Math.min(call++, given.length - 1)]);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([{ path: 'jobs/:jobId/invoices/:id', component: OtherScreen }]),
        { provide: VISIT_NOW, useValue: () => ({ date: TODAY, time: '10:00' }) },
      ],
    });
    fixture = TestBed.createComponent(TabHost);
    fixture.componentInstance.load = load;
    await settle();
  }

  async function settle(ms = 0): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  async function setSearch(value: string): Promise<void> {
    fixture.componentInstance.text.set(value);
    fixture.componentInstance.search.set(value.trim());
    await settle();
  }

  function host(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function field(): HTMLInputElement | null {
    const label = [...host().querySelectorAll('label')].find((l) => text(l) === 'Search invoices');
    return label?.htmlFor ? host().querySelector<HTMLInputElement>(`#${label.htmlFor}`) : null;
  }

  /** The visible counter's text, or `undefined` when it is empty (loading, error, no Invoice). */
  function counter(): string | undefined {
    const visible = host().querySelector('.counter');
    return visible && text(visible) !== '' ? text(visible) : undefined;
  }

  /** The row of the visible counter (not the skeleton's). */
  function counterRow(): HTMLElement | null {
    return host().querySelector<HTMLElement>('.counter')?.closest<HTMLElement>('.bar') ?? null;
  }

  /** The last text the tab sent out for the page's live region. */
  function sentCounter(): string | undefined {
    return fixture.componentInstance.counters.at(-1);
  }

  function cards(): HTMLElement[] {
    return [...host().querySelectorAll<HTMLElement>('app-document-card')];
  }

  function groups(): [string, string[]][] {
    return [...host().querySelectorAll('section')].map((section) => [
      text(section.querySelector('h2')!),
      [...section.querySelectorAll('app-document-card')].map(
        (card) => /I-\d{4}/.exec(text(card))?.[0] ?? '',
      ),
    ]);
  }

  it('reads once on creation and groups the Invoices under "Today", "Yesterday" and "Wed, Nov 25"', async () => {
    await render();

    expect(load).toHaveBeenCalledOnce();
    expect(groups()).toEqual([
      ['Today', ['I-0003']],
      ['Yesterday', ['I-0002']],
      ['Wed, Nov 25', ['I-0001']],
    ]);
    expect(
      cards().map((card) => text(card.querySelector('app-status-chip')!)),
      'the chips',
    ).toEqual(['Pending', 'Paid', 'Canceled']);
  });

  it('shows the label "Search invoices", the hint "Customer or job" and the counter "3 invoices", with no total', async () => {
    await render();

    expect(field(), 'the field with its label').not.toBeNull();
    expect(field()!.placeholder).toBe('Customer or job');
    expect(counter()).toBe('3 invoices');
    expect(counter()).not.toContain('$');
  });

  it('says "1 invoice" for one Invoice', async () => {
    await render(of([invoiceRow()]));

    expect(counter()).toBe('1 invoice');
  });

  it('sends what is typed out, and shows the text it is given in the field', async () => {
    await render();
    field()!.value = 'duct';
    field()!.dispatchEvent(new Event('input'));
    await settle();

    expect(fixture.componentInstance.typed).toEqual(['duct']);

    await setSearch('tune');
    expect(field()!.value).toBe('tune');
  });

  it('"duct" shows one card and "1 invoice found"', async () => {
    await render();

    await setSearch('duct');

    expect(groups()).toEqual([['Wed, Nov 25', ['I-0001']]]);
    expect(counter()).toBe('1 invoice found');
  });

  it('"gazebo" shows "0 invoices found" and "No invoices found for \'gazebo\'."', async () => {
    await render();

    await setSearch('gazebo');

    expect(counter()).toBe('0 invoices found');
    expect(host().querySelector('app-no-match h2')?.textContent?.trim()).toBe(
      "No invoices found for 'gazebo'.",
    );
    expect(host().querySelector('.empty-title'), 'no empty-state title').toBeNull();
    expect(cards()).toEqual([]);
  });

  it('does not search the number: "I-0003" finds no card', async () => {
    await render();

    await setSearch('I-0003');

    expect(counter()).toBe('0 invoices found');
    expect(cards()).toEqual([]);
  });

  // BUG-060 and BUG-061: no count line on a list with nothing in it, and the section's icon.
  it('shows the file-text icon, "No invoices yet." and "Tap Add invoice to create one." with the search field and no count line when there are none', async () => {
    await render(of([]));

    expect(emptyIconName(fixture)).toBe('file-text');
    expect(host().querySelector('.empty-title')?.textContent?.trim()).toBe('No invoices yet.');
    expect(text(host())).toContain('Tap Add invoice to create one.');
    expect(host().querySelector('app-no-match')).toBeNull();
    expect(field(), 'the search field').not.toBeNull();
    expect(counter()).toBeUndefined();
    expect(counterRow(), 'no counter row').toBeNull();
    expect(sentCounter(), 'the text for the live region').toBe('No invoices yet.');
  });

  // Nazarii's review of BUG-061: jsdom has no CSS, so the spacing is checked by hand; the icon comes first.
  it('puts the icon first in the empty state, above the title and the line', async () => {
    await render(of([]));

    const empty = host().querySelector('app-screen-state .empty')!;
    expect([...empty.children].map((child) => child.className)).toEqual([
      'empty-icon',
      'empty-title',
      'empty-text',
    ]);
  });

  it('shows no count line for a search when there is no Invoice at all', async () => {
    await render(of([]));

    await setSearch('gazebo');

    expect(host().querySelector('.empty-title')?.textContent?.trim()).toBe('No invoices yet.');
    expect(counter()).toBeUndefined();
    expect(sentCounter()).toBe('No invoices yet.');
  });

  it('shows the shared skeleton after 300 ms while loading, with no counter', async () => {
    await render(new Subject<readonly DocumentRow[]>());
    await settle(SKELETON_DELAY_MS);

    expect(host().querySelector('app-screen-state .skeleton')).not.toBeNull();
    expect(counter()).toBeUndefined();
    expect(cards()).toEqual([]);
  });

  // Changed in the 5.5-T2 review: the live region is the page's; the tab sends the text and hides its own counter.
  it('sends an empty counter and shows no counter row while loading, then sends and shows "3 invoices"', async () => {
    const read = new Subject<readonly DocumentRow[]>();
    await render(read);
    await settle(SKELETON_DELAY_MS);

    expect(counterRow(), 'the counter row while loading').toBeNull();
    expect(counter()).toBeUndefined();
    expect(sentCounter()).toBe('');

    read.next(INVOICE_ROWS);
    await settle();

    expect(counterRow(), 'the counter row once loaded').not.toBeNull();
    expect(counter()).toBe('3 invoices');
    expect(sentCounter()).toBe('3 invoices');
  });

  it('hides its visible counter from screen readers and has no live region of its own', async () => {
    await render();

    expect(host().querySelector('.counter')!.getAttribute('aria-hidden')).toBe('true');
    expect(host().querySelector('app-document-list-tab > .bar [role="status"]')).toBeNull();
    expect(host().querySelector('.counter[role="status"]')).toBeNull();
  });

  it('sends the counter while searching', async () => {
    await render();

    await setSearch('duct');

    expect(sentCounter()).toBe('1 invoice found');
  });

  it('shows "Couldn\'t load." with no counter, and Try again reads again', async () => {
    await render(
      throwError(() => new SwaggerException('x', 0, '', {}, null)),
      of(INVOICE_ROWS),
    );

    expect(text(host())).toContain("Couldn't load.");
    expect(text(host())).toContain('Check your signal and try again.');
    expect(counter()).toBeUndefined();
    expect(counterRow(), 'the counter row on error').toBeNull();
    expect(sentCounter()).toBe('');

    const retry = [...host().querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => text(button) === 'Try again',
    );
    expect(retry, 'Try again').toBeTruthy();
    retry!.click();
    await settle();

    expect(load).toHaveBeenCalledTimes(2);
    expect(cards()).toHaveLength(3);
    expect(counter()).toBe('3 invoices');
    expect(counterRow(), 'the counter row once loaded').not.toBeNull();
  });

  // Added in the 5.5-T2 review: one read timeout for both kinds.
  it('shows "Couldn\'t load." when the read has not answered after LIST_READ_TIMEOUT_MS, not before; Try again reads', async () => {
    await render(new Subject<readonly DocumentRow[]>(), of(INVOICE_ROWS));

    await settle(LIST_READ_TIMEOUT_MS - 1);
    expect(text(host())).not.toContain("Couldn't load.");

    await settle(1);
    expect(text(host())).toContain("Couldn't load.");
    expect(counter()).toBeUndefined();

    const retry = [...host().querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => text(button) === 'Try again',
    );
    expect(retry, 'Try again').toBeTruthy();
    retry!.click();
    await settle();

    expect(load).toHaveBeenCalledTimes(2);
    expect(counter()).toBe('3 invoices');
  });

  it('shows "Couldn\'t load." when the read ends with no answer', async () => {
    await render(EMPTY);

    expect(text(host())).toContain("Couldn't load.");
    expect(counter()).toBeUndefined();
    expect(cards()).toEqual([]);
  });

  it('opens the Invoice of a tapped card with "Invoices" and the return URL, and says so', async () => {
    await render();

    const link = cards()[0].querySelector<HTMLAnchorElement>('a');
    expect(link?.getAttribute('href')).toBe('/jobs/job-3/invoices/i-3');
    link!.click();
    await settle();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/jobs/job-3/invoices/i-3');
    expect(TestBed.inject(Location).getState()).toMatchObject({
      returnTarget: { label: 'Invoices', url: RETURN_URL },
    });
    expect(fixture.componentInstance.openedCount).toBe(1);
  });
});
