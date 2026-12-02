import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JobStatus } from '../../../api/generated/api-client';
import { DIALOG_SELECTOR, accessibleName, text } from '../jobs.testing';
import { JobMenu } from './job-menu';

/*
 * The **…** menu of the Job screen (Design Note 3.5-T2b, section 4.1; `layouts/job-status/job_active_menu_360.png`,
 * `job_canceled_menu_360.png`): a compact sheet named by the Job description, with the actions of the Job's status.
 * Found by role, accessible name and visible text; the sheet's ✕ (named "Close") is the shared sheet's own and is left
 * aside. The scrim and the touch swipe are the shared compact sheet's (`sheet.spec.ts` covers the gesture itself).
 */

const DESCRIPTION =
  'Replace the leaking kitchen faucet, both shutoff valves and the drain trap, then test water pressure';

type MenuOutput =
  'editRequested' | 'deleteRequested' | 'cancelRequested' | 'moveToActiveRequested' | 'closed';

describe('JobMenu', () => {
  let fixture: ComponentFixture<JobMenu>;
  let emitted: MenuOutput[];

  function show(status: JobStatus, canBeDeleted = status === JobStatus.Active): void {
    fixture = TestBed.createComponent(JobMenu);
    fixture.componentRef.setInput('description', DESCRIPTION);
    fixture.componentRef.setInput('status', status);
    fixture.componentRef.setInput('canBeDeleted', canBeDeleted);
    emitted = [];
    const menu = fixture.componentInstance;
    menu.editRequested.subscribe(() => emitted.push('editRequested'));
    menu.deleteRequested.subscribe(() => emitted.push('deleteRequested'));
    menu.cancelRequested.subscribe(() => emitted.push('cancelRequested'));
    menu.moveToActiveRequested.subscribe(() => emitted.push('moveToActiveRequested'));
    menu.closed.subscribe(() => emitted.push('closed'));
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function sheet(): HTMLElement | null {
    return root().querySelector<HTMLElement>(DIALOG_SELECTOR);
  }

  /** The menu's own buttons, top to bottom, without the sheet's ✕. */
  function actions(): string[] {
    return [...(sheet()?.querySelectorAll<HTMLElement>('button') ?? [])]
      .map(accessibleName)
      .filter((name) => name !== 'Close');
  }

  function action(name: string): HTMLElement | undefined {
    return [...(sheet()?.querySelectorAll<HTMLElement>('button') ?? [])].find(
      (button) => accessibleName(button) === name,
    );
  }

  /** Taps `element`; a missing one fails here, by name, not with a TypeError. */
  function tap(element: HTMLElement | null | undefined, name: string): void {
    expect(element ?? null, name).not.toBeNull();
    element!.click();
  }

  function touch(target: EventTarget, type: string, clientY: number): void {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        clientY,
      }),
    );
  }

  it('for an Active Job is named by the whole description and has Edit, Delete job, Cancel job, then Back to job, and no Move to Active', () => {
    show(JobStatus.Active);

    expect(sheet()).not.toBeNull();
    expect(accessibleName(sheet()!)).toBe(DESCRIPTION);
    expect(text(sheet()!)).toContain(DESCRIPTION);
    expect(actions()).toEqual(['Edit', 'Delete job', 'Cancel job', 'Back to job']);
  });

  // Story 3.6: the server says when a Job can be deleted (`canBeDeleted`; `layouts/job-edit/job_menu_no_delete`).
  it('for an Active Job that cannot be deleted has no Delete job', () => {
    show(JobStatus.Active, false);

    expect(actions()).toEqual(['Edit', 'Cancel job', 'Back to job']);
  });

  it('for a Canceled Job has only Move to Active, then Back to job', () => {
    show(JobStatus.Canceled);

    expect(sheet()).not.toBeNull();
    expect(accessibleName(sheet()!)).toBe(DESCRIPTION);
    expect(actions()).toEqual(['Move to Active', 'Back to job']);

    // Never Edit or Delete job on a Canceled Job, whatever the flag says.
    show(JobStatus.Canceled, true);

    expect(actions()).toEqual(['Move to Active', 'Back to job']);
  });

  it('Edit, Delete job, Cancel job and Move to Active each ask for their action, once and nothing else', () => {
    const cases: [JobStatus, string, MenuOutput][] = [
      [JobStatus.Active, 'Edit', 'editRequested'],
      [JobStatus.Active, 'Delete job', 'deleteRequested'],
      [JobStatus.Active, 'Cancel job', 'cancelRequested'],
      [JobStatus.Canceled, 'Move to Active', 'moveToActiveRequested'],
    ];

    for (const [status, name, output] of cases) {
      show(status);
      tap(action(name), name);
      fixture.detectChanges();

      expect(emitted, name).toEqual([output]);
    }
  });

  it('Back to job, a tap outside, a swipe down, Esc and ✕ close it with no change', () => {
    const ways: [string, () => void][] = [
      ['Back to job', () => tap(action('Back to job'), 'Back to job')],
      ['a tap outside', () => tap(root().querySelector<HTMLElement>('.scrim'), 'the scrim')],
      [
        'a swipe down',
        () => {
          // As `sheet.spec.ts`: jsdom has no layout, so the sheet gets a height and the swipe goes past a third of it.
          Object.defineProperty(sheet()!, 'offsetHeight', { configurable: true, value: 300 });
          const title = sheet()!.querySelector('h2')!;
          touch(title, 'pointerdown', 100);
          touch(document, 'pointermove', 250);
          touch(document, 'pointerup', 250);
        },
      ],
      [
        'Esc',
        () =>
          sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
      ],
      ['✕', () => tap(action('Close'), 'Close')],
    ];

    for (const [way, close] of ways) {
      show(JobStatus.Active);
      expect(sheet(), way).not.toBeNull();

      close();
      fixture.detectChanges();

      expect(emitted, way).toEqual(['closed']);
    }
  });
});
