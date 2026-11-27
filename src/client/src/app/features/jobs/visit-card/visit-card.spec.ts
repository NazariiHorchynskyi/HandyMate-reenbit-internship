import { ComponentFixture, TestBed } from '@angular/core/testing';
import { accessibleName, text } from '../jobs.testing';
import { VisitView } from '../visit-view';
import { VisitCard } from './visit-card';

/*
 * The Visit card (Design Note 3.3-T2c, section 1, developer decision of 27 Nov): the date and the window in bold
 * ("11/25/2026, 8:00 AM–12:00 PM"), the Purpose under it and ›, as one button. Nothing depends on "now": no "Today",
 * "Tomorrow" or "Yesterday", no weekday and no "(next day)". Everything is found by role, accessible name and visible
 * text only.
 */

const VISIT: VisitView = {
  date: '2026-11-25',
  startTime: '08:00:00',
  endTime: '12:00:00',
  purpose: 'Fix the kitchen sink',
};

describe('VisitCard', () => {
  let fixture: ComponentFixture<VisitCard>;

  afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

  function create(visit: VisitView): void {
    fixture = TestBed.createComponent(VisitCard);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.componentRef.setInput('visit', visit);
    fixture.detectChanges();
  }

  /** The card: the one button. */
  function card(): HTMLButtonElement {
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    if (buttons.length !== 1) {
      throw new Error(`Expected the card to be one button, found ${buttons.length}`);
    }
    return buttons[0];
  }

  it('shows the date and the window, then the Purpose', () => {
    create(VISIT);

    const shown = text(card());
    const when = '11/25/2026, 8:00 AM–12:00 PM';
    expect(shown).toContain(when);
    expect(shown).toContain(VISIT.purpose);
    expect(shown.indexOf(when)).toBeLessThan(shown.indexOf(VISIT.purpose));
  });

  it('shows an overnight Visit by its own date and times, with no "(next day)"', () => {
    create({ ...VISIT, date: '2026-11-24', startTime: '22:00:00', endTime: '01:00:00' });

    expect(text(card())).toContain('11/24/2026, 10:00 PM–1:00 AM');
    expect(text(card())).not.toContain('(next day)');
    expect(accessibleName(card())).not.toContain('(next day)');
  });

  it('shows the full date of a Visit in another year', () => {
    create({ ...VISIT, date: '2027-01-07' });

    expect(text(card())).toContain('01/07/2027, 8:00 AM–12:00 PM');
  });

  it('shows no "Today", "Tomorrow", "Yesterday" or weekday', () => {
    for (const date of ['2026-11-24', '2026-11-25', '2026-11-26']) {
      create({ ...VISIT, date });
      const shown = text(card());
      for (const word of ['Today', 'Tomorrow', 'Yesterday', 'Tue', 'Wed', 'Thu']) {
        expect(shown).not.toContain(word);
      }
      (fixture.nativeElement as HTMLElement).remove();
    }
  });

  // jsdom lays nothing out, so CSS truncation (`text-overflow`, `line-clamp`) can't be seen here: the text is checked
  // whole, and the build checks by hand that a long Purpose wraps and is never cut off.
  it('shows a 100-character Purpose whole', () => {
    const purpose = `Replace ${'the old pipes '.repeat(7)}`.slice(0, 99) + 'X';
    expect(purpose).toHaveLength(100);
    create({ ...VISIT, purpose });

    expect(text(card())).toContain(purpose);
    expect(text(card())).not.toContain('…');
  });

  it('is one button named with the date, the window and the Purpose, and emits pressed on a tap', () => {
    create(VISIT);
    let presses = 0;
    fixture.componentInstance.pressed.subscribe(() => presses++);

    expect(accessibleName(card())).toBe('11/25/2026, 8:00 AM–12:00 PM, Fix the kitchen sink');

    card().click();
    expect(presses).toBe(1);
  });
});
