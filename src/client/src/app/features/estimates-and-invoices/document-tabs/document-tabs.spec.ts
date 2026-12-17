import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { ESTIMATES_LIST_URL, INVOICES_LIST_URL } from '../../../shared/estimates/estimate-urls';
import { accessibleName } from '../../../shared/testing/dom.testing';
import { DocumentTab, DocumentTabs, documentTabOf, tabParamOf } from './document-tabs';

// `INVOICES_LIST_URL` lives in `shared/`, which cannot import this feature's `tabParamOf`, so its `?tab=` value is
// pinned here: if the tab's parameter ever changes, "‹ Invoices" would open the Estimates tab (Design Note 5.6-T1).
describe('INVOICES_LIST_URL', () => {
  it('opens the Invoices tab of Estimates & Invoices, as the page builds it', () => {
    const url = new URL(INVOICES_LIST_URL, 'https://app.test');

    expect(url.pathname).toBe(ESTIMATES_LIST_URL);
    expect(url.searchParams.get('tab')).toBe(tabParamOf('invoices'));
    expect(documentTabOf(url.searchParams.get('tab'))).toBe('invoices');
  });
});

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

  // Design Note 6.7-T2, section 2, step 10 (layouts `tabs_with_dots_360.png`): a red dot, aria-hidden, on a tab with news.
  describe('the dots', () => {
    function news(estimates: boolean, invoices: boolean): void {
      fixture.componentRef.setInput('news', { estimates, invoices });
      fixture.detectChanges();
    }

    function dotOf(tab: HTMLElement): Element | null {
      return tab.querySelector('[aria-hidden="true"]');
    }

    it('has no dot and plain names by default', () => {
      expect(tabs().map(dotOf)).toEqual([null, null]);
      expect(tabs().map(accessibleName)).toEqual(['Estimates', 'Invoices']);
    });

    it('draws a dot on each tab with news, and names it "<tab>, new"', () => {
      news(false, true);
      expect(tabs().map((tab) => dotOf(tab) !== null)).toEqual([false, true]);
      expect(tabs().map(accessibleName)).toEqual(['Estimates', 'Invoices, new']);

      news(true, false);
      expect(tabs().map((tab) => dotOf(tab) !== null)).toEqual([true, false]);
      expect(tabs().map(accessibleName)).toEqual(['Estimates, new', 'Invoices']);

      news(true, true);
      expect(tabs().map((tab) => dotOf(tab) !== null)).toEqual([true, true]);
      expect(tabs().map(accessibleName)).toEqual(['Estimates, new', 'Invoices, new']);
    });

    it('takes a dot away when the news is gone', () => {
      news(true, true);
      news(false, false);

      expect(tabs().map(dotOf)).toEqual([null, null]);
      expect(tabs().map(accessibleName)).toEqual(['Estimates', 'Invoices']);
    });

    it("draws the dot as decoration with no text and no number, and the words stay the tab's own", () => {
      news(true, true);

      for (const tab of tabs()) {
        expect(dotOf(tab)!.textContent?.trim()).toBe('');
        expect(tab.textContent?.replace(/\s+/g, ' ').trim()).toMatch(/^(Estimates|Invoices)$/);
      }
    });

    it('does not change how a tab is chosen: a tap, the arrow keys, the tab stop', () => {
      news(true, true);

      tabs()[1].click();
      expect(changed).toHaveBeenLastCalledWith('invoices');
      expect(tabs().map((tab) => tab.tabIndex)).toEqual([0, -1]);
      expect(tabs().map((tab) => tab.getAttribute('role'))).toEqual(['tab', 'tab']);
    });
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
