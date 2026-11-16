import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Sheet } from './sheet';

@Component({
  imports: [Sheet],
  template: `
    <button id="opener" type="button" (click)="open.set(true)">Open</button>
    @if (open()) {
      <app-sheet heading="New thing" [dirty]="dirty()" (closeRequested)="requests = requests + 1">
        <input id="first" aria-label="First" />
        <input id="second" aria-label="Second" />
        @if (withInitial()) {
          <input id="marked" aria-label="Marked" data-sheet-initial-focus />
        }
        <button appSheetFooter id="cancel" type="button">Cancel</button>
        <button appSheetFooter id="save" type="button">Save</button>
      </app-sheet>
    }
    <button id="behind" type="button">Behind</button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly open = signal(false);
  readonly dirty = signal(false);
  readonly withInitial = signal(false);
  requests = 0;
}

describe('Sheet', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    document.body.style.overflow = '';
  });

  async function openSheet(setup?: (host: Host) => void): Promise<void> {
    fixture = TestBed.createComponent(Host);
    // The element must be in the document for focus to work.
    document.body.appendChild(fixture.nativeElement);
    setup?.(fixture.componentInstance);
    fixture.detectChanges();
    const opener = el('#opener') as HTMLButtonElement;
    opener.focus();
    opener.click();
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function el(selector: string): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector)!;
  }

  function key(target: Element, key: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  }

  afterEach(() => {
    fixture.destroy();
    (fixture.nativeElement as HTMLElement).remove();
  });

  it('is a modal dialog labelled by its heading, with a body and a footer, and the focus on the first control', async () => {
    await openSheet();

    const dialog = el('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const title = el('h2');
    expect(title.textContent?.trim()).toBe('New thing');
    expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
    expect(el('.body #first')).not.toBeNull();
    expect(el('.footer #save')).not.toBeNull();
    expect(el('.body #save')).toBeNull();
    expect(document.activeElement).toBe(el('#first'));

    // Each sheet has its own title id.
    const other = TestBed.createComponent(Sheet);
    other.componentRef.setInput('heading', 'x');
    other.detectChanges();
    expect(other.nativeElement.querySelector('h2').id).not.toBe(title.id);
  });

  it('puts the focus on the content marked for it', async () => {
    await openSheet((host) => host.withInitial.set(true));

    expect(document.activeElement).toBe(el('#marked'));
  });

  describe('following the visual viewport', () => {
    class FakeViewport extends EventTarget {
      height = 500;
      offsetTop = 40;
    }

    let original: PropertyDescriptor | undefined;
    let viewport: FakeViewport;

    beforeEach(() => {
      original = Object.getOwnPropertyDescriptor(window, 'visualViewport');
      viewport = new FakeViewport();
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
    });

    afterEach(() => {
      if (original) {
        Object.defineProperty(window, 'visualViewport', original);
      } else {
        Reflect.deleteProperty(window, 'visualViewport');
      }
    });

    function sheetStyle(name: string): string {
      return el('app-sheet').style.getPropertyValue(name);
    }

    it('sets --sheet-height and --sheet-top on open, and updates them on resize (the keyboard) and on scroll', async () => {
      await openSheet();
      expect(sheetStyle('--sheet-height')).toBe('500px');
      expect(sheetStyle('--sheet-top')).toBe('40px');

      viewport.height = 300;
      viewport.dispatchEvent(new Event('resize'));
      expect(sheetStyle('--sheet-height')).toBe('300px');

      viewport.offsetTop = 120;
      viewport.dispatchEvent(new Event('scroll'));
      expect(sheetStyle('--sheet-top')).toBe('120px');
    });

    it('stops listening when the sheet is destroyed, removing exactly the listeners it added', async () => {
      const add = vi.spyOn(viewport, 'addEventListener');
      const remove = vi.spyOn(viewport, 'removeEventListener');
      await openSheet();
      const host = el('app-sheet');

      fixture.componentInstance.open.set(false);
      await settle();
      viewport.height = 200;
      viewport.offsetTop = 10;
      viewport.dispatchEvent(new Event('resize'));
      viewport.dispatchEvent(new Event('scroll'));

      expect(host.style.getPropertyValue('--sheet-height')).toBe('500px');
      expect(host.style.getPropertyValue('--sheet-top')).toBe('40px');
      expect(add.mock.calls.map((call) => call[0]).sort()).toEqual(['resize', 'scroll']);
      expect(remove.mock.calls.map((call) => [call[0], call[1]]).sort()).toEqual(
        add.mock.calls.map((call) => [call[0], call[1]]).sort(),
      );
    });
  });

  describe('keeping the focus inside', () => {
    it('wraps Tab from the last control (Save) to the first (✕), and Shift+Tab from ✕ or the dialog to Save', async () => {
      await openSheet();
      el('#save').focus();
      const forward = key(el('#save'), 'Tab');
      expect(forward.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(el('.close'));

      const backward = key(el('.close'), 'Tab', true);
      expect(backward.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(el('#save'));

      el('[role="dialog"]').focus();
      key(el('[role="dialog"]'), 'Tab', true);
      expect(document.activeElement).toBe(el('#save'));
    });

    it('leaves Tab between two controls and other keys alone, and skips disabled controls at the end', async () => {
      await openSheet();
      el('#first').focus();
      expect(key(el('#first'), 'Tab').defaultPrevented).toBe(false);
      expect(key(el('#first'), 'Tab', true).defaultPrevented).toBe(false);
      expect(key(el('#first'), 'a').defaultPrevented).toBe(false);
      expect(fixture.componentInstance.requests).toBe(0);

      (el('#save') as HTMLButtonElement).disabled = true;
      el('#cancel').focus();
      key(el('#cancel'), 'Tab');
      expect(document.activeElement).toBe(el('.close'));
    });

    it('brings the focus back when it lands on the page behind', async () => {
      await openSheet();

      el('#behind').focus();

      expect(el('[role="dialog"]').contains(document.activeElement)).toBe(true);
    });
  });

  describe('closing', () => {
    it('asks to close on Esc, ✕ (named for screen readers) and the scrim, and closes nothing itself', async () => {
      await openSheet();

      const event = key(el('#first'), 'Escape');
      expect(event.defaultPrevented).toBe(true);
      expect(fixture.componentInstance.requests).toBe(1);

      expect(el('.close').getAttribute('aria-label')).toBe('Close');
      el('.close').click();
      expect(fixture.componentInstance.requests).toBe(2);

      el('.scrim').click();
      expect(fixture.componentInstance.requests).toBe(3);

      await settle();
      expect(el('app-sheet')).not.toBeNull();
    });

    it('ignores the scrim when something is typed, but not Esc or ✕', async () => {
      await openSheet((host) => host.dirty.set(true));

      el('.scrim').click();
      expect(fixture.componentInstance.requests).toBe(0);

      key(el('#first'), 'Escape');
      el('.close').click();
      expect(fixture.componentInstance.requests).toBe(2);
    });

    it('lets the page scroll again and gives the focus back to the opener when it is gone', async () => {
      await openSheet();
      expect(document.body.style.overflow).toBe('hidden');
      expect(document.activeElement).toBe(el('#first'));

      fixture.componentInstance.open.set(false);
      await settle();

      expect(document.body.style.overflow).toBe('');
      expect(document.activeElement).toBe(el('#opener'));
    });
  });
});
