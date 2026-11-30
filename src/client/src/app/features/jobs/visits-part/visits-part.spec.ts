import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateVisitRequest } from '../../../api/generated/api-client';
import { accessibleName, text } from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { VisitsPart } from './visits-part';

/*
 * The Visits part (Design Note 3.3-T2b, section 1): the Visits as cards by date, then start time, Add visit below them
 * while there are fewer than 5 and the part isn't `readOnly`, and `opened` with the index of the tapped Visit in the
 * `visits` given (not its place on screen). A host binds the inputs and records the outputs. "Now" is fixed to Wed,
 * 11/25/2026, 9:00 AM. Everything is found by role, accessible name and visible text only.
 *
 * The Add visit test passes before 3.3-T2c: the part built in 3.1-T2c already puts Add visit below the list and hides
 * it at 5. It stays as a check for 3.3-T2c.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };

function visit(date: string, start: string, purpose: string): CreateVisitRequest {
  const end = `${String((Number(start.slice(0, 2)) + 1) % 24).padStart(2, '0')}:00:00`;
  return { date, startTime: `${start}:00`, endTime: end, purpose };
}

@Component({
  selector: 'app-visits-part-host',
  imports: [VisitsPart],
  template: `
    <app-visits-part
      [visits]="visits()"
      [readOnly]="readOnly()"
      (opened)="opened.push($event)"
      (addPressed)="adds = adds + 1"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly visits = signal<readonly CreateVisitRequest[]>([]);
  readonly readOnly = signal(false);
  readonly opened: number[] = [];
  adds = 0;
}

describe('VisitsPart', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: VISIT_NOW, useValue: () => NOW }],
    });
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
  });

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function host(): Host {
    return fixture.componentInstance;
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function show(visits: readonly CreateVisitRequest[], readOnly = false): Promise<void> {
    host().visits.set(visits);
    host().readOnly.set(readOnly);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function addVisitButton(): HTMLButtonElement | null {
    return (
      [...root().querySelectorAll('button')].find(
        (candidate) => accessibleName(candidate) === 'Add visit',
      ) ?? null
    );
  }

  /** The card of the Visit whose Purpose is `purpose`: the button named with it. */
  function card(purpose: string): HTMLButtonElement {
    const found = [...root().querySelectorAll('button')].find((candidate) =>
      accessibleName(candidate).includes(purpose),
    );
    if (!found) {
      throw new Error(`No card for "${purpose}"`);
    }
    return found;
  }

  /** The cards whose name includes `purpose`, in the order the part shows them. */
  function cards(purpose: string): HTMLButtonElement[] {
    return [...root().querySelectorAll('button')].filter((candidate) =>
      accessibleName(candidate).includes(purpose),
    );
  }

  /** The innermost elements whose text includes `shown`: found by text only, whatever the card is built of. */
  function elementsShowing(shown: string): Element[] {
    return [...root().querySelectorAll('*')].filter(
      (candidate) =>
        text(candidate).includes(shown) &&
        ![...candidate.children].some((child) => text(child).includes(shown)),
    );
  }

  /** The Purposes in the order the part shows them. */
  function shownOrder(purposes: readonly string[]): string[] {
    const whole = text(root());
    return [...purposes]
      .filter((purpose) => whole.includes(purpose))
      .sort((a, b) => whole.indexOf(a) - whole.indexOf(b));
  }

  it('lists Visits given out of order by date, then start time', async () => {
    await show([
      visit('2026-11-27', '08:00', 'Visit Bravo'),
      visit('2026-11-26', '14:00', 'Visit Alpha'),
      visit('2026-11-26', '09:00', 'Visit Charlie'),
    ]);

    expect(shownOrder(['Visit Alpha', 'Visit Bravo', 'Visit Charlie'])).toEqual([
      'Visit Charlie',
      'Visit Alpha',
      'Visit Bravo',
    ]);
  });

  it('moves a Visit added for an earlier date to the top', async () => {
    const later = visit('2026-11-28', '08:00', 'Visit Later');
    await show([later]);

    await show([later, visit('2026-11-26', '10:00', 'Visit Earlier')]);

    expect(shownOrder(['Visit Later', 'Visit Earlier'])).toEqual(['Visit Earlier', 'Visit Later']);
  });

  it('shows Add visit below the list, hides it at 5 Visits and shows it again after one is removed', async () => {
    const five = [1, 2, 3, 4, 5].map((n) => visit(`2026-11-2${5 + n - 1}`, '10:00', `Visit ${n}`));
    await show(five.slice(0, 4));

    const add = addVisitButton();
    expect(add).not.toBeNull();
    const whole = text(root());
    expect(whole).toContain('Visit 4');
    expect(whole.indexOf('Add visit')).toBeGreaterThan(whole.indexOf('Visit 4'));
    const visit4 = elementsShowing('Visit 4');
    expect(visit4.length).toBeGreaterThan(0);
    for (const shown of visit4) {
      expect(shown.compareDocumentPosition(add!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    await show(five);
    expect(addVisitButton()).toBeNull();

    await show(five.filter((_, i) => i !== 2));
    expect(addVisitButton()).not.toBeNull();
  });

  it('emits opened with the index of the tapped Visit in the Visits given, not its place on screen', async () => {
    await show([
      visit('2026-11-27', '09:00', 'Visit Bravo'),
      visit('2026-11-26', '09:00', 'Visit Alpha'),
    ]);
    expect(shownOrder(['Visit Alpha', 'Visit Bravo'])).toEqual(['Visit Alpha', 'Visit Bravo']);

    card('Visit Bravo').click();

    expect(host().opened).toEqual([0]);
  });

  it('keeps Visits with the same date, times and Purpose in the order given, and emits the index of each', async () => {
    await show([
      visit('2026-11-26', '09:00', 'Visit Twin'),
      visit('2026-11-26', '09:00', 'Visit Twin'),
    ]);
    expect(cards('Visit Twin')).toHaveLength(2);
    const [first, second] = cards('Visit Twin');

    second.click();
    first.click();

    expect(host().opened).toEqual([1, 0]);
  });

  it('has no Add visit when readOnly, and a tap on a card still emits opened', async () => {
    await show([visit('2026-11-26', '09:00', 'Visit Alpha')], true);

    expect(addVisitButton()).toBeNull();
    expect(text(root())).toContain('Visit Alpha');

    card('Visit Alpha').click();

    expect(host().opened).toEqual([0]);
  });
});
