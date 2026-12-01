import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { JobTab } from '../job-groups';
import { JobTabs } from './job-tabs';

describe('JobTabs', () => {
  let fixture: ComponentFixture<JobTabs>;
  let changed: Mock<(tab: JobTab) => void>;

  beforeEach(() => {
    fixture = TestBed.createComponent(JobTabs);
    fixture.componentRef.setInput('selected', 'active');
    changed = vi.fn<(tab: JobTab) => void>();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
  });

  function tabs(): HTMLButtonElement[] {
    return [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ];
  }

  function select(tab: JobTab): void {
    fixture.componentRef.setInput('selected', tab);
    fixture.detectChanges();
  }

  function press(index: number, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    tabs()[index].dispatchEvent(event);
    return event;
  }

  it('is a tablist of Active, Completed and Canceled with the selected tab marked', () => {
    const list = (fixture.nativeElement as HTMLElement).querySelector('[role="tablist"]')!;

    expect(list.getAttribute('aria-label')).toBe('Jobs');
    expect(tabs().map((tab) => tab.textContent?.trim())).toEqual([
      'Active',
      'Completed',
      'Canceled',
    ]);
    expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ]);

    select('canceled');
    expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
      'true',
    ]);
  });

  it('gives each tab an id and points them at the panel', () => {
    expect(tabs().map((tab) => tab.id)).toEqual([
      'job-tab-active',
      'job-tab-completed',
      'job-tab-canceled',
    ]);
    expect(tabs().every((tab) => tab.getAttribute('aria-controls') === 'jobs-panel')).toBe(true);
  });

  it('makes only the selected tab a tab stop', () => {
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);

    select('completed');
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([-1, 0, -1]);
  });

  it('emits the tab that is tapped', () => {
    tabs()[1].click();
    tabs()[2].click();

    expect(changed.mock.calls).toEqual([['completed'], ['canceled']]);
  });

  it('moves with the arrow keys, wrapping, and with Home and End, focusing the new tab', () => {
    expect(press(0, 'ArrowRight').defaultPrevented).toBe(true);
    expect(changed).toHaveBeenLastCalledWith('completed');
    expect(document.activeElement).toBe(tabs()[1]);

    press(2, 'ArrowRight');
    expect(changed).toHaveBeenLastCalledWith('active');

    press(0, 'ArrowLeft');
    expect(changed).toHaveBeenLastCalledWith('canceled');

    press(1, 'Home');
    expect(changed).toHaveBeenLastCalledWith('active');

    press(0, 'End');
    expect(changed).toHaveBeenLastCalledWith('canceled');
    expect(changed).toHaveBeenCalledTimes(5);
  });

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])(
    'ignores the arrow keys with %s held (Alt+Left is the browser Back)',
    (modifier) => {
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        [modifier]: true,
        bubbles: true,
        cancelable: true,
      });
      tabs()[1].dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
      expect(changed).not.toHaveBeenCalled();
    },
  );

  it('ignores other keys', () => {
    expect(press(0, 'a').defaultPrevented).toBe(false);
    expect(press(0, 'Tab').defaultPrevented).toBe(false);

    expect(changed).not.toHaveBeenCalled();
  });
});
