import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  JobListItemResponse,
  JobListResponse,
  JobStatus,
  SwaggerException,
} from '../../../api/generated/api-client';
import { JobListService } from '../../jobs/job-list.service';
import { SKELETON_DELAY_MS } from '../../ui/screen-state/screen-state';
import { emptyIconName } from '../../ui/screen-state/screen-state.testing';
import { jobListItem, jobListVisit } from '../../jobs/jobs.testing';
import { accessibleName, text } from '../documents.testing';
import { DocumentKind } from '../document-views';
import { JobChoice } from '../job-choice';
import { ChooseJob } from './choose-job';

/*
 * Choose job (Design Note 4.14-T1, data flow 3 to 5; layouts/estimate-from-list/choose_job_*) through a stub caller
 * that shows it and removes it on either answer, as the new Estimate form does. The server is stubbed at
 * `JobListService.list`. Found by role, accessible name and visible text.
 */

const DUCTS = jobListItem('Duct cleaning, upstairs unit', {
  id: 'j-ducts',
  customerName: 'Dana Pryor',
  address: '14 Oak St, Austin, TX 78701',
  customerPhones: ['5125550187'],
  nextVisit: jobListVisit('2026-12-01', 'Clean the ducts'),
});
const DECK = jobListItem('Deck board repair', {
  id: 'j-deck',
  customerName: 'Owen Talbot',
  address: '3 Mill Rd, Pflugerville, TX 78660',
  nextVisit: jobListVisit('2026-12-02', 'Replace the boards'),
});
const FAN = jobListItem('Ceiling fan install, living room', {
  id: 'j-fan',
  customerName: 'Marcus Bell',
  lastVisit: jobListVisit('2026-11-20', 'Look at the wiring'),
});
const TAKEN = jobListItem('Kitchen faucet replacement', { id: 'j-taken', hasEstimate: true });
const CANCELED = jobListItem('Gutter cleaning', {
  id: 'j-canceled',
  status: JobStatus.Canceled,
  canceledOn: '2026-11-28',
});
const COMPLETED = jobListItem('Fence post repair', {
  id: 'j-completed',
  status: JobStatus.Completed,
  paidOn: '2026-11-28',
});

/** The server's order: newest first; the taken ones mixed in. */
const LIST: readonly JobListItemResponse[] = [DUCTS, TAKEN, DECK, CANCELED, FAN, COMPLETED];

function answer(items: readonly JobListItemResponse[] = LIST): Observable<JobListResponse> {
  return of({ today: '2026-11-30', items: [...items] });
}

/** Stands in for the new Estimate form: shows the sheet and records each answer, removing the sheet on it. */
@Component({
  selector: 'app-choose-job-caller',
  imports: [ChooseJob],
  template: `
    @if (showing()) {
      <app-choose-job [kind]="kind()" (chosen)="onChosen($event)" (closed)="onClosed()" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ChooseJobCaller {
  readonly showing = signal(true);
  readonly kind = signal<DocumentKind>('estimate');
  readonly chosen: JobChoice[] = [];
  closed = 0;
  readonly sheet = viewChild(ChooseJob);

  onChosen(job: JobChoice): void {
    this.chosen.push(job);
    this.showing.set(false);
  }

  onClosed(): void {
    this.closed++;
    this.showing.set(false);
  }
}

describe('ChooseJob', () => {
  let fixture: ComponentFixture<ChooseJobCaller>;
  let jobs: ReturnType<typeof vi.fn<() => Observable<JobListResponse>>>;

  async function open(...answers: Observable<JobListResponse>[]): Promise<void> {
    await openFor('estimate', ...answers);
  }

  /** Opens Choose job for a new document of `kind` (the form's `kind`). */
  async function openFor(
    kind: DocumentKind,
    ...answers: Observable<JobListResponse>[]
  ): Promise<void> {
    let call = 0;
    const given = answers.length ? answers : [answer()];
    jobs = vi.fn(() => given[Math.min(call++, given.length - 1)]);
    TestBed.configureTestingModule({
      providers: [{ provide: JobListService, useValue: { list: jobs } }],
    });
    fixture = TestBed.createComponent(ChooseJobCaller);
    fixture.componentInstance.kind.set(kind);
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function dialog(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        (candidate) => accessibleName(candidate) === 'Choose job',
      ) ?? null
    );
  }

  /** The search field, found by its visible label. */
  function field(): HTMLInputElement | null {
    const label = [...root().querySelectorAll('label')].find((l) => text(l) === 'Search jobs');
    return label?.htmlFor ? root().querySelector<HTMLInputElement>(`#${label.htmlFor}`) : null;
  }

  async function type(value: string): Promise<void> {
    expect(field(), 'the search field').not.toBeNull();
    field()!.value = value;
    field()!.dispatchEvent(new Event('input'));
    await settle();
  }

  /** The cards, each one button; by the title, its first line. */
  function cards(): HTMLButtonElement[] {
    return [...(dialog()?.querySelectorAll<HTMLButtonElement>('li button') ?? [])];
  }

  function titles(): string[] {
    return cards().map((card) => text(card.querySelector('span span') ?? card));
  }

  /** The lines of a card, top to bottom. */
  function lines(element: HTMLElement): string[] {
    return [...element.querySelectorAll('span span')].map((line) => text(line));
  }

  function card(title: string): HTMLButtonElement | undefined {
    return cards().find((candidate) => text(candidate).startsWith(title));
  }

  function control(name: string): HTMLButtonElement | null {
    return (
      [...root().querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => accessibleName(button) === name,
      ) ?? null
    );
  }

  it('reads the Jobs once on opening and shows the sheet "Choose job"', async () => {
    await open();

    expect(jobs).toHaveBeenCalledOnce();
    expect(dialog(), 'the sheet').not.toBeNull();
    expect(control('Close'), '✕').not.toBeNull();
  });

  it('lists only the Active Jobs with no Estimate, in the server order', async () => {
    await open();

    expect(titles()).toEqual([
      'Duct cleaning, upstairs unit',
      'Deck board repair',
      'Ceiling fan install, living room',
    ]);
  });

  it('for an Estimate (the default) leaves out a Job that has an Invoice, as one that has an Estimate (5.6)', async () => {
    const invoiced = jobListItem('Porch light repair', { id: 'j-invoiced', hasInvoice: true });
    await open(answer([DUCTS, invoiced, DECK]));

    expect(titles()).toEqual(['Duct cleaning, upstairs unit', 'Deck board repair']);
  });

  it('for an Invoice lists the Jobs with no Estimate and no Invoice, in the server order (5.6)', async () => {
    const invoiced = jobListItem('Porch light repair', { id: 'j-invoiced', hasInvoice: true });
    await openFor('invoice', answer([DUCTS, TAKEN, invoiced, DECK, CANCELED, FAN, COMPLETED]));

    expect(titles()).toEqual([
      'Duct cleaning, upstairs unit',
      'Deck board repair',
      'Ceiling fan install, living room',
    ]);
  });

  it('for an Invoice with every Job taken says "No jobs without an estimate or an invoice." (5.6)', async () => {
    const invoiced = jobListItem('Porch light repair', { id: 'j-invoiced', hasInvoice: true });
    await openFor('invoice', answer([TAKEN, invoiced, CANCELED, COMPLETED]));

    expect(text(dialog()!)).toContain('No jobs without an estimate or an invoice.');
    expect(cards()).toEqual([]);
    expect(dialog()!.querySelector('.counter')).toBeNull();
  });

  it('for an Invoice a tap on a card answers with the Job as the form keeps it (5.6)', async () => {
    await openFor('invoice');

    card('Deck board repair')!.click();
    await settle();

    expect(fixture.componentInstance.chosen.map((job) => job.id)).toEqual(['j-deck']);
  });

  it('shows the title, the name, the address and "Next visit MM/DD/YYYY · purpose" on a card', async () => {
    await open();

    expect(lines(card('Duct cleaning, upstairs unit')!)).toEqual([
      'Duct cleaning, upstairs unit',
      'Dana Pryor',
      '14 Oak St, Austin, TX 78701',
      'Next visit 12/01/2026 · Clean the ducts',
    ]);
  });

  it('leaves the address line out with no address, and the visit line out when every Visit is over', async () => {
    await open();

    expect(lines(card('Ceiling fan install, living room')!)).toEqual([
      'Ceiling fan install, living room',
      'Marcus Bell',
    ]);
  });

  it('has the field "Search jobs" with the hint "Job, customer or address", and the focus is not in it', async () => {
    await open();

    expect(field(), 'the field with its label').not.toBeNull();
    expect(field()!.placeholder).toBe('Job, customer or address');
    expect(document.activeElement).not.toBe(field());
  });

  it('finds every word in any order in the title, the name or the address', async () => {
    await open();

    await type('dana duct');
    expect(titles()).toEqual(['Duct cleaning, upstairs unit']);

    await type('PFLUGERVILLE');
    expect(titles()).toEqual(['Deck board repair']);

    await type('');
    expect(titles()).toHaveLength(3);
  });

  it('never finds a Job that takes no Estimate', async () => {
    await open();

    await type('faucet');

    expect(cards()).toEqual([]);
  });

  it('with no match shows "No jobs found for \'faucet\'." and why some Jobs are not listed', async () => {
    await open();

    await type('  faucet ');

    const shown = text(dialog()!);
    expect(shown).toContain("No jobs found for 'faucet'.");
    expect(shown).toContain("Jobs that already have an estimate or an invoice aren't shown.");
    const line = dialog()!.querySelector('app-no-match')!;
    expect(line.querySelector('h3')?.textContent?.trim()).toBe("No jobs found for 'faucet'.");
    expect(line.querySelector('p')?.textContent?.trim()).toBe(
      "Jobs that already have an estimate or an invoice aren't shown.",
    );
    expect(dialog()!.querySelector('.empty-title'), 'no empty-state title').toBeNull();
    expect(field(), 'the search stays').not.toBeNull();
  });

  it('counts the Jobs: "3 jobs", then "1 job found", then "0 jobs found" for a search with no match', async () => {
    await open();
    const counter = () => dialog()!.querySelector('.counter')?.textContent?.trim();
    expect(counter()).toBe('3 jobs');
    expect(dialog()!.querySelector('.counter')?.getAttribute('role')).toBe('status');

    await type('dana duct');
    expect(counter()).toBe('1 job found');

    await type('faucet');
    expect(counter()).toBe('0 jobs found');
  });

  it('shows the cards again when a search with no match is cleared', async () => {
    await open();

    await type('faucet');
    expect(cards()).toEqual([]);
    await type('');

    expect(cards().length).toBeGreaterThan(0);
    expect(dialog()!.querySelector('app-no-match')).toBeNull();
  });

  it('shows ✕ "Clear search" only while there is text; it empties the field and puts the focus back in it', async () => {
    await open();
    expect(control('Clear search')).toBeNull();

    await type('duct');
    expect(control('Clear search'), 'Clear search').not.toBeNull();
    control('Clear search')!.click();
    await settle();

    expect(field()!.value).toBe('');
    expect(document.activeElement).toBe(field());
    expect(titles()).toHaveLength(3);
    expect(control('Clear search')).toBeNull();
  });

  it('a tap on a card answers with the Job as the form keeps it, once', async () => {
    await open();

    card('Duct cleaning, upstairs unit')!.click();
    await settle();

    expect(fixture.componentInstance.chosen).toEqual([
      {
        id: 'j-ducts',
        description: 'Duct cleaning, upstairs unit',
        customerName: 'Dana Pryor',
        address: '14 Oak St, Austin, TX 78701',
        firstPhone: '5125550187',
      },
    ]);
    expect(fixture.componentInstance.closed).toBe(0);
    expect(dialog()).toBeNull();
  });

  it('✕, Esc, the scrim and Back (requestClose) each close it with nothing chosen', async () => {
    const closers: [string, () => void][] = [
      ['✕', () => control('Close')!.click()],
      [
        'Esc',
        () =>
          dialog()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
      ],
      ['the scrim', () => root().querySelector<HTMLElement>('app-sheet .scrim')!.click()],
      ['Back', () => fixture.componentInstance.sheet()!.requestClose()],
    ];

    for (const [name, close] of closers) {
      TestBed.resetTestingModule();
      await open();
      expect(dialog(), `the sheet before ${name}`).not.toBeNull();

      close();
      await settle();

      expect(fixture.componentInstance.closed, name).toBe(1);
      expect(fixture.componentInstance.chosen).toEqual([]);
      expect(dialog()).toBeNull();
    }
  });

  it('with no Job to choose says so under the jobs icon, with no search field', async () => {
    await open(answer([TAKEN, CANCELED, COMPLETED]));

    expect(emptyIconName(fixture), 'BUG-061').toBe('jobs');
    const shown = text(dialog()!);
    expect(shown).toContain('No jobs without an estimate or an invoice.');
    expect(shown).toContain('Create a new job first.');
    expect(field()).toBeNull();
    expect(cards()).toEqual([]);
    expect(dialog()!.querySelector('.counter')).toBeNull();
  });

  describe('loading and error', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('shows the skeleton while the Jobs load', async () => {
      await open(new Subject<JobListResponse>());
      await vi.advanceTimersByTimeAsync(SKELETON_DELAY_MS);
      fixture.detectChanges();

      expect(dialog()!.querySelector('app-screen-state[aria-busy="true"]')).not.toBeNull();
      expect(dialog()!.querySelector('.skeleton-card')).not.toBeNull();
      expect(cards()).toEqual([]);
    });
  });

  it('a failed read shows "Couldn\'t load." with Try again, which reads the Jobs again', async () => {
    await open(
      throwError(() => new SwaggerException('x', 0, '', {}, null)),
      answer(),
    );

    expect(text(dialog()!)).toContain("Couldn't load.");
    expect(cards()).toEqual([]);
    const retry = [...dialog()!.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => text(button) === 'Try again',
    );
    expect(retry, 'Try again').toBeTruthy();

    retry!.click();
    await settle();

    expect(jobs).toHaveBeenCalledTimes(2);
    expect(titles()).toHaveLength(3);
  });
});
