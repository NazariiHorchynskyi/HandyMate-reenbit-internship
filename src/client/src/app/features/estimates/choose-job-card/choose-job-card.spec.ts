import { TestBed } from '@angular/core/testing';
import { JobListItemResponse } from '../../../api/generated/api-client';
import { jobListItem, jobListVisit } from '../../jobs/jobs.testing';
import { ChooseJobCard } from './choose-job-card';

/*
 * One Job of Choose job (Design Note 4.14-T1, data flow 3; layouts/estimate-from-list/choose_job_360): the title, the
 * Customer's name, the address only when there is one, "Next visit MM/DD/YYYY · purpose" only with a Visit not yet
 * over, and the whole card one button.
 */

const DUCTS = jobListItem('Duct cleaning, upstairs unit', {
  id: 'j-ducts',
  customerName: 'Dana Pryor',
  address: '14 Oak St, Austin, TX 78701',
  nextVisit: jobListVisit('2026-12-01', 'Clean the ducts'),
});

function render(job: JobListItemResponse) {
  const fixture = TestBed.createComponent(ChooseJobCard);
  fixture.componentRef.setInput('job', job);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const lines = [...host.querySelectorAll('.text > span')].map((line) =>
    (line.textContent ?? '').replace(/\s+/g, ' ').trim(),
  );
  return { fixture, host, lines };
}

describe('ChooseJobCard', () => {
  it('shows the title, the name, the address and "Next visit MM/DD/YYYY · purpose", in that order', () => {
    const { lines } = render(DUCTS);

    expect(lines).toEqual([
      'Duct cleaning, upstairs unit',
      'Dana Pryor',
      '14 Oak St, Austin, TX 78701',
      'Next visit 12/01/2026 · Clean the ducts',
    ]);
  });

  it('keeps the date and its " ·" together with a no-break space', () => {
    const { host } = render(DUCTS);

    expect(host.textContent).toContain('12/01/2026\u00a0·');
  });

  it('has no address line for a Job with no address', () => {
    const { lines } = render({ ...DUCTS, address: undefined });

    expect(lines).toEqual([
      'Duct cleaning, upstairs unit',
      'Dana Pryor',
      'Next visit 12/01/2026 · Clean the ducts',
    ]);
  });

  it('has no visit line when every Visit is over or there is none', () => {
    const over = render({
      ...DUCTS,
      nextVisit: undefined,
      lastVisit: jobListVisit('2026-11-20', 'Look at the vents'),
    });
    expect(over.lines).toEqual([
      'Duct cleaning, upstairs unit',
      'Dana Pryor',
      '14 Oak St, Austin, TX 78701',
    ]);

    const none = render({ ...DUCTS, nextVisit: undefined, lastVisit: undefined });
    expect(none.lines.some((line) => line.startsWith('Next visit'))).toBe(false);
  });

  it('is one button with the card as its name and › hidden from screen readers; a tap emits pressed', () => {
    const { fixture, host } = render(DUCTS);
    const pressed = vi.fn();
    fixture.componentInstance.pressed.subscribe(pressed);

    const buttons = host.querySelectorAll('button');
    expect(buttons.length).toBe(1);
    expect(buttons[0].getAttribute('type')).toBe('button');
    expect(buttons[0].textContent).toContain('Duct cleaning, upstairs unit');
    expect(host.querySelector('app-icon')?.getAttribute('aria-hidden')).toBe('true');

    buttons[0].click();

    expect(pressed).toHaveBeenCalledOnce();
  });
});
