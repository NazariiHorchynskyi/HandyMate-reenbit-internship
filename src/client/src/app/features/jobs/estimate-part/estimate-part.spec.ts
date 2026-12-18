import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstimateStatus, EstimateSummaryResponse } from '../../../api/generated/api-client';
import { accessibleName, drawnAsCard, text } from '../jobs.testing';
import { EstimatePart } from './estimate-part';

/*
 * The Estimate part of the Job screen (Design Note 4.1-T2 tests, section 4.1; layouts `job_no_estimate` and
 * `job_with_estimate`): "No estimate yet." with Add estimate, or the Estimate's row. A host binds the inputs and counts
 * the outputs. With `invoiced` (the Job has an Invoice and no Estimate; Design Note 5.2-T2, decision 7; layout
 * `layouts/invoice-form/job_invoice_no_estimate`) it says "No estimate." with no Add estimate. Everything is found by
 * role, accessible name and visible text only.
 */

const ESTIMATE: EstimateSummaryResponse = {
  id: 'e-1',
  number: 'E-0001',
  status: EstimateStatus.Draft,
  createdOn: '2026-12-01',
  // The stored Total with tax, $275.00 + $7.43, so the row shows the Total and not a Subtotal (4.3-T2).
  total: 282.43,
  version: 0,
};

@Component({
  selector: 'app-estimate-part-host',
  imports: [EstimatePart],
  template: `
    <app-estimate-part
      [estimate]="estimate()"
      [canAdd]="canAdd()"
      [invoiced]="invoiced()"
      (add)="adds = adds + 1"
      (opened)="opens = opens + 1"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly estimate = signal<EstimateSummaryResponse | undefined>(undefined);
  readonly canAdd = signal(true);
  readonly invoiced = signal(false);
  adds = 0;
  opens = 0;
}

describe('EstimatePart', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
  });

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function show(estimate: EstimateSummaryResponse | undefined, canAdd = true): Promise<void> {
    fixture.componentInstance.estimate.set(estimate);
    fixture.componentInstance.canAdd.set(canAdd);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** The links and buttons whose accessible name starts with `name`. */
  function controls(name: string): HTMLElement[] {
    return [...root().querySelectorAll<HTMLElement>('a, button')].filter((candidate) =>
      accessibleName(candidate).startsWith(name),
    );
  }

  /** The text line of the part that reads `words`. */
  function lineOf(words: string): HTMLElement {
    const found = [...root().querySelectorAll<HTMLElement>('p')].find(
      (line) => text(line) === words,
    );
    expect(found, words).toBeDefined();
    return found!;
  }

  function heading(): string | null {
    const found = root().querySelector('h2, h3, [role="heading"]');
    return found ? text(found) : null;
  }

  it('with no Estimate shows the heading "Estimate", "No estimate yet." and Add estimate, which emits add', async () => {
    await show(undefined);

    expect(heading()).toBe('Estimate');
    expect(text(root())).toContain('No estimate yet.');
    const add = controls('Add estimate');
    expect(add).toHaveLength(1);

    add[0].click();

    expect(fixture.componentInstance.adds).toBe(1);
    expect(fixture.componentInstance.opens).toBe(0);
  });

  // BUG-033: the empty line is a white card, and Add estimate is under the card, not in it.
  it('with no Estimate draws "No estimate yet." as a card, with Add estimate after the card', async () => {
    await show(undefined);

    const empty = lineOf('No estimate yet.');
    expect(drawnAsCard(empty), 'a card').toBe(true);
    expect(empty.contains(controls('Add estimate')[0])).toBe(false);
    expect(
      empty.compareDocumentPosition(controls('Add estimate')[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('with no Estimate and invoiced draws "No estimate." as a card too', async () => {
    fixture.componentInstance.invoiced.set(true);
    await show(undefined, true);

    expect(drawnAsCard(lineOf('No estimate.')), 'a card').toBe(true);
  });

  it('with no Estimate and canAdd false shows "No estimate yet." with no Add estimate', async () => {
    await show(undefined, false);

    expect(text(root())).toContain('No estimate yet.');
    expect(controls('Add estimate')).toHaveLength(0);
  });

  it('with an Estimate shows one row: the number, the Created date, the Total and Pending, and no Add estimate', async () => {
    await show(ESTIMATE);

    expect(heading()).toBe('Estimate');
    const whole = text(root());
    expect(whole).toContain('Estimate E-0001');
    expect(whole).toContain('Created 12/01/2026');
    expect(whole).toContain('$282.43');
    expect(whole).toContain('Pending');
    expect(whole).not.toContain('No estimate yet.');
    expect(controls('Add estimate')).toHaveLength(0);
  });

  // Design Note 4.5-T1, matrix "Part: row" (mockup 2): an answered Estimate shows the same row, with its chip and ›.
  it('with an Approved Estimate shows "Estimate E-0001", "Created 11/20/2026", "$187.43", the Approved chip and ›, and no Add estimate', async () => {
    await show({
      ...ESTIMATE,
      status: EstimateStatus.Approved,
      createdOn: '2026-11-20',
      total: 187.43,
    });

    const rows = controls('Estimate E-0001');
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(text(row)).toContain('Estimate E-0001');
    expect(text(row)).toContain('Created 11/20/2026');
    expect(text(row)).toContain('$187.43');
    const chip = row.querySelector('app-status-chip');
    expect(chip && text(chip)).toBe('Approved');
    expect(chip?.classList).toContain('chip-success');
    expect(row.querySelector('app-icon[name="chevron-right"]')).not.toBeNull();
    expect(text(root())).not.toContain('No estimate yet.');
    expect(controls('Add estimate')).toHaveLength(0);
  });

  // Developer decision D2 (Design Note 4.5-T1): the chip keeps the 4.1-T2 colours, so Canceled stays danger.
  it.each([
    [EstimateStatus.Draft, 'chip-neutral'],
    [EstimateStatus.Approved, 'chip-success'],
    [EstimateStatus.NotApproved, 'chip-warning'],
    [EstimateStatus.Canceled, 'chip-danger'],
  ])('keeps the 4.1-T2 chip colour: %s is %s', async (status, family) => {
    await show({ ...ESTIMATE, status });

    const chips = root().querySelectorAll('app-status-chip');
    expect(chips).toHaveLength(1);
    expect(chips[0].classList).toContain(family);
  });

  // A status the client does not know (an older cached client meets a newer server) must not fail the screen.
  it('shows a neutral "Status unavailable" chip for a status the client does not know', async () => {
    await show({ ...ESTIMATE, status: 'Sent' as EstimateStatus });

    const rows = controls('Estimate E-0001');
    expect(rows).toHaveLength(1);
    const chip = rows[0].querySelector('app-status-chip');
    expect(chip && text(chip)).toBe('Status unavailable');
    expect(chip?.classList).toContain('chip-neutral');
    expect(accessibleName(rows[0])).toBe(
      'Estimate E-0001, Created 12/01/2026, $282.43, Status unavailable',
    );
  });

  it('the row is one link or button named by the number, and a tap emits opened', async () => {
    await show(ESTIMATE);

    const rows = controls('Estimate E-0001');
    expect(rows).toHaveLength(1);

    rows[0].click();

    expect(fixture.componentInstance.opens).toBe(1);
    expect(fixture.componentInstance.adds).toBe(0);
  });

  it.each([
    { status: EstimateStatus.Approved, word: 'Approved' },
    { status: EstimateStatus.NotApproved, word: 'Rejected' },
  ])(
    'shows the chip $word for the status $status (Design Note 4.8-T2)',
    async ({ status, word }) => {
      await show({ ...ESTIMATE, status });

      expect(text(root())).toContain(word);
      expect(text(root())).not.toContain('Pending');
    },
  );

  it('with no Estimate and invoiced says "No estimate." with no Add estimate, even when canAdd is true', async () => {
    fixture.componentInstance.invoiced.set(true);
    await show(undefined, true);

    expect(heading()).toBe('Estimate');
    expect([...root().querySelectorAll('h2, p, button')].map((line) => text(line))).toEqual([
      'Estimate',
      'No estimate.',
    ]);
    expect(text(root())).not.toContain('No estimate yet.');
    expect(controls('Add estimate')).toHaveLength(0);
  });

  it('with an Estimate and invoiced still shows the row of the Estimate', async () => {
    fixture.componentInstance.invoiced.set(true);
    await show(ESTIMATE, false);

    expect(controls('Estimate E-0001')).toHaveLength(1);
    expect(text(root())).not.toContain('No estimate.');
  });
});
