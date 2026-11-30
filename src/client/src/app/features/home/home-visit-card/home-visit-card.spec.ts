import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeVisitResponse } from '../../../api/generated/api-client';
import { text } from '../../jobs/jobs.testing';
import { HomeVisitCard } from './home-visit-card';

/*
 * The Home Visit card (Design Note 3.8-T2 tests, section 4.1; `layouts/home/`): on the left the day label, counted
 * from the Provider's today, and the window on one line; on the right the purpose, "customer name · address" and the
 * job name. No ›: the whole card is one link or button. BA decisions of 30 Nov: no next-day mark ("10:00 PM–1:00 AM"),
 * and "Overnight" for a Visit dated yesterday that is still going on (Home only shows Visits that are not over).
 * Everything is found by visible text, never by class. Today is Mon, 11/23/2026.
 *
 * Red by design until the build: the stub draws nothing.
 */

const TODAY = '2026-11-23';

function visit(overrides: Partial<HomeVisitResponse> = {}): HomeVisitResponse {
  return {
    visitId: 'v-1',
    jobId: 'job-1',
    date: TODAY,
    startTime: '08:00:00',
    endTime: '12:00:00',
    purpose: 'Fix the kitchen sink',
    customerName: 'Oak Lane Rentals',
    address: '48 Pine Ave, Austin, TX',
    jobDescription: 'Kitchen sink repair',
    ...overrides,
  };
}

/** The visible texts in reading order, one per text node, so the markup around them is free. */
function texts(host: HTMLElement): string[] {
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  const found: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (value) {
      found.push(value);
    }
  }
  return found;
}

/** Whether one element of the card shows exactly `value`: on one line, not split by a mark. */
function hasElementWithText(host: HTMLElement, value: string): boolean {
  return [...host.querySelectorAll('*')].some((element) => text(element) === value);
}

describe('HomeVisitCard', () => {
  let fixtures: ComponentFixture<HomeVisitCard>[] = [];

  afterEach(() => {
    fixtures.forEach((fixture) => (fixture.nativeElement as HTMLElement).remove());
    fixtures = [];
  });

  function create(shown: HomeVisitResponse): HTMLElement {
    const fixture = TestBed.createComponent(HomeVisitCard);
    fixtures.push(fixture);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.componentRef.setInput('visit', shown);
    fixture.componentRef.setInput('today', TODAY);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it.each([
    ['2026-11-23', 'Today'],
    ['2026-11-24', 'Tomorrow'],
    ['2026-11-25', 'Wed, Nov 25'],
  ])('labels a Visit on %s as "%s"', (date, label) => {
    const host = create(visit({ date }));

    expect(texts(host)[0]).toBe(label);
  });

  it('labels a Visit dated yesterday that is still going on past midnight as "Overnight"', () => {
    const host = create(visit({ date: '2026-11-22', startTime: '22:00:00', endTime: '01:00:00' }));

    expect(texts(host).slice(0, 2)).toEqual(['Overnight', '10:00 PM–1:00 AM']);
    expect(text(host)).not.toContain('Yesterday');
  });

  it('shows the window on one line, and a Visit past midnight with no next-day mark', () => {
    const day = create(visit());
    const night = create(visit({ startTime: '22:00:00', endTime: '01:00:00' }));

    expect(hasElementWithText(day, '8:00 AM–12:00 PM')).toBe(true);
    expect(hasElementWithText(night, '10:00 PM–1:00 AM')).toBe(true);
    expect(text(night).toLowerCase()).not.toContain('next day');
  });

  it('shows the purpose, "customer name · address" and the job name after the day and the window', () => {
    const host = create(visit());

    expect(texts(host).join(' ')).toBe(
      'Today 8:00 AM–12:00 PM Fix the kitchen sink Oak Lane Rentals · 48 Pine Ave, Austin, TX Kitchen sink repair',
    );
  });

  it('shows only the customer name when the Job has no address', () => {
    const host = create(visit({ address: undefined }));

    expect(texts(host).join(' ')).toBe(
      'Today 8:00 AM–12:00 PM Fix the kitchen sink Oak Lane Rentals Kitchen sink repair',
    );
    expect(text(host)).not.toContain('·');
  });

  it('is one link or button with no ›', () => {
    const host = create(visit());

    expect(host.querySelectorAll('a, button')).toHaveLength(1);
    expect(text(host)).not.toContain('›');
    expect(host.querySelector('app-icon[name="chevron-right"]')).toBeNull();
  });
});
