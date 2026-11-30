import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { JobListItemResponse, JobStatus } from '../../../api/generated/api-client';
import { jobListItem, jobListVisit, text } from '../jobs.testing';
import { JobRow } from './job-row';

describe('JobRow', () => {
  let fixture: ComponentFixture<JobRow>;

  function show(job: JobListItemResponse): void {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'jobs/:id', children: [] }])],
    });
    fixture = TestBed.createComponent(JobRow);
    fixture.componentRef.setInput('job', job);
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function part(selector: string): string | undefined {
    const element = root().querySelector(selector);
    return element ? text(element) : undefined;
  }

  it('shows the description, the Customer, the address, the date of the next Visit and its purpose', () => {
    show(
      jobListItem('Fix the leaking pipe', {
        customerName: 'Harbor View Cafe',
        address: '9 Harbor View Street, Austin, TX 78701',
        nextVisit: jobListVisit('2026-12-05', 'Replace the supply line'),
      }),
    );

    expect(part('.description')).toBe('Fix the leaking pipe');
    expect(part('.customer')).toBe('Harbor View Cafe');
    expect(part('.address')).toBe('9 Harbor View Street, Austin, TX 78701');
    expect(part('.when')).toBe('12/05/2026');
    expect(root().querySelector('.when app-icon')).not.toBeNull();
    expect(part('.purpose')).toBe('Replace the supply line');
    expect(root().querySelector('.chip')).toBeNull();
  });

  it('leaves out the address when there is none', () => {
    show(jobListItem('Mow the lawn', { nextVisit: jobListVisit('2026-12-05') }));

    expect(root().querySelector('.address')).toBeNull();
    expect(part('.customer')).toBe('Oakridge Apartments');
  });

  it('shows the last Visit of a Job whose Visits are all over', () => {
    show(
      jobListItem('Unclog the drain', { lastVisit: jobListVisit('2026-11-24', 'Run the camera') }),
    );

    expect(part('.when')).toBe('11/24/2026');
    expect(part('.purpose')).toBe('Run the camera');
  });

  it('is one link to the Job with the chevron inside it', () => {
    show(jobListItem('Fix it', { id: 'job-7', nextVisit: jobListVisit('2026-12-05') }));

    const link = root().querySelector<HTMLAnchorElement>('a.row')!;
    expect(link.getAttribute('href')).toBe('/jobs/job-7');
    expect(link.querySelector('.chevron')).not.toBeNull();
  });

  it('tells the page it was tapped', () => {
    show(jobListItem('Fix it', { nextVisit: jobListVisit('2026-12-05') }));
    const opened = vi.fn<() => void>();
    fixture.componentInstance.opened.subscribe(opened);

    root().querySelector<HTMLAnchorElement>('a.row')!.click();

    expect(opened).toHaveBeenCalledOnce();
  });

  it('shows a green "Paid" chip with the date instead of the date and the purpose of a Completed Job', () => {
    show(
      jobListItem('Replace the disposal', {
        status: JobStatus.Completed,
        paidOn: '2026-11-28',
        lastVisit: jobListVisit('2026-11-20', 'Fit it'),
      }),
    );

    expect(part('.chip')).toBe('Paid 11/28/2026');
    expect(root().querySelector('.chip')?.classList).toContain('chip-success');
    expect(root().querySelector('.when')).toBeNull();
    expect(root().querySelector('.purpose')).toBeNull();
  });

  it('shows a red "Canceled" chip with the date instead of the date and the purpose of a Canceled Job', () => {
    show(
      jobListItem('Build a deck', {
        status: JobStatus.Canceled,
        canceledOn: '2026-11-24',
        nextVisit: jobListVisit('2026-12-05'),
      }),
    );

    expect(part('.chip')).toBe('Canceled 11/24/2026');
    expect(root().querySelector('.chip')?.classList).toContain('chip-danger');
    expect(root().querySelector('.when')).toBeNull();
    expect(root().querySelector('.purpose')).toBeNull();
  });

  it('shows only the word when a Completed or Canceled Job has no date', () => {
    show(jobListItem('Odd one', { status: JobStatus.Completed }));

    expect(part('.chip')).toBe('Paid');
  });

  it('shows the whole of every long text (the cut of the purpose is only a style)', () => {
    const long = 'x'.repeat(300);
    show(
      jobListItem(long, {
        customerName: long,
        address: long,
        nextVisit: jobListVisit('2026-12-05', long),
      }),
    );

    expect(part('.description')).toBe(long);
    expect(part('.customer')).toBe(long);
    expect(part('.address')).toBe(long);
    expect(part('.purpose')).toBe(long);
  });
});
