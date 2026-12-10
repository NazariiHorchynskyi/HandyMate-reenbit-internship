import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { DocumentTab, DocumentTabs } from './document-tabs';

describe('DocumentTabs', () => {
  let fixture: ComponentFixture<DocumentTabs>;
  let changed: Mock<(tab: DocumentTab) => void>;

  beforeEach(() => {
    fixture = TestBed.createComponent(DocumentTabs);
    fixture.componentRef.setInput('selected', 'estimates');
    changed = vi.fn<(tab: DocumentTab) => void>();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
  });

  function tabs(): HTMLButtonElement[] {
    return [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ];
  }

  function select(tab: DocumentTab): void {
    fixture.componentRef.setInput('selected', tab);
    fixture.detectChanges();
  }

  function press(index: number, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    tabs()[index].dispatchEvent(event);
    return event;
  }

  it('is a tablist of Estimates and Invoices with the selected tab marked', () => {
    const list = (fixture.nativeElement as HTMLElement).querySelector('[role="tablist"]')!;

    expect(list.getAttribute('aria-label')).toBe('Estimates & Invoices');
    expect(tabs().map((tab) => tab.textContent?.trim())).toEqual(['Estimates', 'Invoices']);
    expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false']);

    select('invoices');
    expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'true']);
  });

  it('gives each tab an id and points them at the panel', () => {
    fixture.componentRef.setInput('panelId', 'documents-panel');
    fixture.detectChanges();

    expect(tabs().map((tab) => tab.id)).toEqual([
      'document-tab-estimates',
      'document-tab-invoices',
    ]);
    expect(tabs().every((tab) => tab.getAttribute('aria-controls') === 'documents-panel')).toBe(
      true,
    );
  });

  it('makes only the selected tab a tab stop', () => {
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([0, -1]);

    select('invoices');
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([-1, 0]);
  });

  it('emits the tab that is tapped', () => {
    tabs()[1].click();
    tabs()[0].click();

    expect(changed.mock.calls).toEqual([['invoices'], ['estimates']]);
  });

  it('moves with the arrow keys, wrapping, and with Home and End, focusing the new tab', () => {
    expect(press(0, 'ArrowRight').defaultPrevented).toBe(true);
    expect(changed).toHaveBeenLastCalledWith('invoices');
    expect(document.activeElement).toBe(tabs()[1]);

    press(1, 'ArrowRight');
    expect(changed).toHaveBeenLastCalledWith('estimates');
    expect(document.activeElement).toBe(tabs()[0]);

    press(0, 'ArrowLeft');
    expect(changed).toHaveBeenLastCalledWith('invoices');

    press(1, 'Home');
    expect(changed).toHaveBeenLastCalledWith('estimates');

    press(0, 'End');
    expect(changed).toHaveBeenLastCalledWith('invoices');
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
