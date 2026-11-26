import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateVisitRequest } from '../../../api/generated/api-client';
import { VISIT_NOW, VisitNow } from '../visit-now';
import { VisitCard } from './visit-card';

/*
 * The Visit card (Design Note 3.3-T2b, section 1; BA documents of 25 Nov and answers of 26 Nov): the day in blue, the
 * start time, "–end", the Purpose and ›, as one button. "Now" is fixed to Wed, 11/25/2026, 9:00 AM. Everything is
 * found by role, accessible name and visible text only; where "(next day)" sits is not decided, so only its presence
 * is checked.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };

const TODAY_VISIT: CreateVisitRequest = {
  date: '2026-11-25',
  startTime: '08:00:00',
  endTime: '12:00:00',
  purpose: 'Fix the kitchen sink',
};

describe('VisitCard', () => {
  let fixture: ComponentFixture<VisitCard>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: VISIT_NOW, useValue: () => NOW }],
    });
  });

  afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

  function create(visit: CreateVisitRequest): void {
    fixture = TestBed.createComponent(VisitCard);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.componentRef.setInput('visit', visit);
    fixture.detectChanges();
  }

  function show(visit: CreateVisitRequest): void {
    fixture.componentRef.setInput('visit', visit);
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /** Visible text with runs of whitespace as one space. */
  function text(element: Element): string {
    return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  /** The accessible name: `aria-labelledby`, else `aria-label`, else the text. */
  function accessibleName(element: Element): string {
    const ids = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
    if (ids.length > 0) {
      return ids
        .map((id) => document.getElementById(id))
        .map((labeller) => (labeller ? text(labeller) : ''))
        .join(' ')
        .trim();
    }
    return element.getAttribute('aria-label') ?? text(element);
  }

  /** The card: the one button. */
  function card(): HTMLButtonElement {
    const buttons = [...root().querySelectorAll('button')];
    if (buttons.length !== 1) {
      throw new Error(`Expected the card to be one button, found ${buttons.length}`);
    }
    return buttons[0];
  }

  function appearsInOrder(whole: string, texts: readonly string[]): boolean {
    let from = 0;
    for (const shown of texts) {
      const at = whole.indexOf(shown, from);
      if (at < 0) {
        return false;
      }
      from = at + shown.length;
    }
    return true;
  }

  it('shows "Today", the start time, "–" and the end time, then the Purpose, in that order', () => {
    create(TODAY_VISIT);

    const shown = text(card());
    expect(appearsInOrder(shown, ['Today', '8:00 AM', '–12:00 PM', TODAY_VISIT.purpose!])).toBe(
      true,
    );
    expect(shown).not.toContain('11/25/2026');
  });

  it('shows "Tomorrow" for the next day and the weekday, month and day for a later one', () => {
    create({ ...TODAY_VISIT, date: '2026-11-26' });
    expect(text(card())).toContain('Tomorrow');
    expect(text(card())).not.toContain('Today');

    show({ ...TODAY_VISIT, date: '2026-11-30' });
    expect(text(card())).toContain('Mon, Nov 30');
    expect(text(card())).not.toContain('Tomorrow');
    expect(text(card())).not.toContain('2026');
  });

  it('adds the year for a Visit in another year', () => {
    create({ ...TODAY_VISIT, date: '2027-01-07' });

    expect(text(card())).toContain('Thu, Jan 7, 2027');
  });

  it('shows "(next day)" for an end earlier than the start, and not for a Visit within one day', () => {
    create({ ...TODAY_VISIT, startTime: '22:00:00', endTime: '01:00:00' });

    const shown = text(card());
    expect(shown).toContain('10:00 PM');
    expect(shown).toContain('1:00 AM');
    expect(shown).toContain('(next day)');

    show(TODAY_VISIT);
    expect(text(card())).not.toContain('(next day)');
  });

  it('shows a 100-character Purpose whole', () => {
    const purpose = `Replace ${'the old pipes '.repeat(7)}`.slice(0, 99) + 'X';
    expect(purpose).toHaveLength(100);
    create({ ...TODAY_VISIT, purpose });

    expect(text(card())).toContain(purpose);
    expect(text(card())).not.toContain('…');
  });

  it('is one button named with the day, both times and the Purpose, and emits pressed on a tap', () => {
    create(TODAY_VISIT);
    let presses = 0;
    fixture.componentInstance.pressed.subscribe(() => presses++);

    const name = accessibleName(card());
    expect(name).toContain('Today');
    expect(name).toContain('8:00 AM');
    expect(name).toContain('12:00 PM');
    expect(name).toContain(TODAY_VISIT.purpose);

    card().click();
    expect(presses).toBe(1);
  });
});
