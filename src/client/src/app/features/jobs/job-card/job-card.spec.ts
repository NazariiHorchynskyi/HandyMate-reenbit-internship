import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JobStatus } from '../../../api/generated/api-client';
import { text } from '../jobs.testing';
import { JobCard } from './job-card';

/*
 * The Job card (Design Note 3.4-T1b, section 4.1): the whole description, "Created MM/DD/YYYY" from `createdOn` and the
 * status word right of it. Found by visible text only. The chip's colour, a CSS line clamp or ellipsis on the
 * description and 200% text are not testable in jsdom: they are for the manual check of 3.4-T1c.
 */

// 100 characters, the most a description can have; its end is "for leaks.".
const LONG_DESCRIPTION =
  'Replace the old kitchen faucets and both shut-off valves under the sink, then check pipes for leaks.';

describe('JobCard', () => {
  let fixture: ComponentFixture<JobCard>;

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function show(inputs: {
    description?: string;
    createdOn?: string;
    status?: JobStatus;
    paidOn?: string | null;
  }): void {
    fixture = TestBed.createComponent(JobCard);
    set({
      description: 'Fix the leak',
      createdOn: '2026-11-18',
      status: JobStatus.Active,
      ...inputs,
    });
  }

  function set(inputs: Record<string, unknown>): void {
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
  }

  it('shows the whole 100-character description, with its end', () => {
    expect(LONG_DESCRIPTION).toHaveLength(100);
    show({ description: LONG_DESCRIPTION });

    const shown = [...root().querySelectorAll('*')].find(
      (element) => text(element) === LONG_DESCRIPTION,
    );
    expect(shown).toBeDefined();
    expect(text(root())).toContain('for leaks.');
  });

  it('shows "Created" with the day from createdOn, as MM/DD/YYYY', () => {
    show({ createdOn: '2026-11-18' });
    expect(text(root())).toContain('Created 11/18/2026');

    set({ createdOn: '2026-01-05' });
    expect(text(root())).toContain('Created 01/05/2026');
    expect(text(root())).not.toContain('11/18/2026');
  });

  it('shows the status word right of "Created …" for Active, Completed and Canceled, and only that one', () => {
    show({});
    const words = Object.values(JobStatus);

    for (const status of words) {
      set({ status });

      const whole = text(root());
      const afterCreated = whole.slice(
        whole.indexOf('Created 11/18/2026') + 'Created 11/18/2026'.length,
      );
      expect(afterCreated.replace(/^\W+/, '')).toBe(status);
      for (const other of words.filter((word) => word !== status)) {
        expect(whole).not.toContain(other);
      }
    }
  });

  // Design Note 3.5-T2b, section 4.1: the word is a status chip in the family of its status (one place: the registry).
  it('shows the status word as a chip of its family: Active info, Completed success, Canceled danger', () => {
    show({});
    const families: Record<JobStatus, string> = {
      [JobStatus.Active]: 'chip-info',
      [JobStatus.Completed]: 'chip-success',
      [JobStatus.Canceled]: 'chip-danger',
    };

    for (const [status, family] of Object.entries(families)) {
      set({ status });

      const chip = [...root().querySelectorAll('*')].find(
        (element) => text(element) === status && element.classList.contains(family),
      );
      expect(chip, status).toBeDefined();
      expect(
        root().querySelectorAll(
          '.chip-neutral, .chip-info, .chip-success, .chip-warning, .chip-danger',
        ),
        status,
      ).toHaveLength(1);
    }
  });

  // A status the client does not know (an older cached client meets a newer server) must not fail the screen.
  it('shows a neutral "Status unavailable" chip for a status the client does not know', () => {
    show({ status: 'Archived' as JobStatus });

    const chip = [...root().querySelectorAll('*')].find(
      (element) =>
        text(element) === 'Status unavailable' && element.classList.contains('chip-neutral'),
    );
    expect(chip).toBeDefined();
    expect(text(root())).toContain('Created 11/18/2026');
  });

  // Design Note 5.10-T2, decision 5 (layout `job_completed_paid`): the day the Invoice was paid, as the Jobs list row.
  it('shows "Paid MM/DD/YYYY" for a Completed Job with paidOn, after the chip, from the YYYY-MM-DD text', () => {
    show({ status: JobStatus.Completed, paidOn: '2026-11-24' });

    const whole = text(root());
    expect(whole).toMatch(/Created 11\/18\/2026\W*Completed\W*Paid 11\/24\/2026$/);
    const chip = root().querySelector('.chip-success')!;
    const paid = [...root().querySelectorAll('*')].find(
      (element) => text(element) === 'Paid 11/24/2026',
    );
    expect(paid).toBeDefined();
    expect(chip.compareDocumentPosition(paid!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows no paid line for a Completed Job with no paidOn, nor for an Active or Canceled Job', () => {
    show({ status: JobStatus.Completed, paidOn: null });
    expect(text(root())).not.toContain('Paid');

    for (const status of [JobStatus.Active, JobStatus.Canceled]) {
      set({ status, paidOn: '2026-11-24' });
      expect(text(root()), status).not.toContain('Paid');
    }
  });
});
