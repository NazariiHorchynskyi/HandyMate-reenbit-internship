import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PickerDialog } from './picker-dialog';

@Component({
  imports: [PickerDialog],
  template: `
    <button id="opener" type="button">Date</button>
    <p id="outside">Behind the dialog</p>
    @if (open()) {
      <app-picker-dialog
        heading="Select time"
        (confirmed)="confirmed = confirmed + 1"
        (cancelled)="cancel()"
      >
        <button id="first" type="button">First</button>
        <ul id="target" role="listbox" aria-label="Hour" tabindex="0" data-picker-focus></ul>
      </app-picker-dialog>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly open = signal(false);
  confirmed = 0;
  cancelled = 0;

  cancel(): void {
    this.cancelled++;
    this.open.set(false);
  }
}

describe('PickerDialog', () => {
  let fixture: ComponentFixture<Host>;

  afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
    await new Promise((resolve) => setTimeout(resolve));
  }

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    await settle();
    (document.getElementById('opener') as HTMLButtonElement).focus();
    fixture.componentInstance.open.set(true);
    await settle();
  }

  function dialog(): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]');
  }

  function button(name: string): HTMLButtonElement {
    return [...dialog()!.querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!;
  }

  function key(target: Element, name: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
      key: name,
      shiftKey,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
    return event;
  }

  it('is a modal dialog named by its title, with Cancel and OK after the picker', async () => {
    await open();

    const shown = dialog()!;
    expect(shown.getAttribute('aria-modal')).toBe('true');
    const title = document.getElementById(shown.getAttribute('aria-labelledby')!);
    expect(title?.textContent?.trim()).toBe('Select time');
    const names = [...shown.querySelectorAll('button')].map((b) => b.textContent?.trim());
    expect(names).toEqual(['First', 'Cancel', 'OK']);
  });

  it('takes the focus to the element marked data-picker-focus', async () => {
    await open();

    expect(document.activeElement?.id).toBe('target');
  });

  it('makes everything behind it inert, and frees it again when it closes', async () => {
    await open();
    expect(document.getElementById('outside')!.hasAttribute('inert')).toBe(true);
    expect(document.getElementById('opener')!.hasAttribute('inert')).toBe(true);

    await (button('Cancel').click(), settle());

    expect(document.getElementById('outside')!.hasAttribute('inert')).toBe(false);
    expect(document.getElementById('opener')!.hasAttribute('inert')).toBe(false);
  });

  it('emits confirmed on OK and cancelled on Cancel', async () => {
    await open();

    button('OK').click();
    expect(fixture.componentInstance.confirmed).toBe(1);
    expect(fixture.componentInstance.cancelled).toBe(0);

    button('Cancel').click();
    expect(fixture.componentInstance.cancelled).toBe(1);
  });

  it('takes Esc as Cancel and keeps it from the page under it, and gives the focus back to the opener', async () => {
    await open();
    const underneath = vi.fn();
    document.addEventListener('keydown', underneath);

    const event = key(document.getElementById('target')!, 'Escape');
    await settle();
    document.removeEventListener('keydown', underneath);

    expect(event.defaultPrevented).toBe(true);
    expect(underneath).not.toHaveBeenCalled();
    expect(fixture.componentInstance.cancelled).toBe(1);
    expect(dialog()).toBeNull();
    expect(document.activeElement?.id).toBe('opener');
  });

  it('takes a tap on the scrim as Cancel', async () => {
    await open();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.scrim')!.click();

    expect(fixture.componentInstance.cancelled).toBe(1);
  });

  it('wraps Tab at both ends and keeps it from the page under it', async () => {
    await open();
    const underneath = vi.fn();
    document.addEventListener('keydown', underneath);

    button('OK').focus();
    const forward = key(button('OK'), 'Tab');
    expect(forward.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe('first');

    const back = key(document.getElementById('first')!, 'Tab', true);
    expect(back.defaultPrevented).toBe(true);
    expect(document.activeElement?.textContent?.trim()).toBe('OK');
    document.removeEventListener('keydown', underneath);
    expect(underneath).not.toHaveBeenCalled();
  });

  it('brings back focus that lands outside it', async () => {
    await open();

    const outside = document.getElementById('opener') as HTMLButtonElement;
    outside.removeAttribute('inert');
    outside.focus();
    await settle();

    expect(dialog()!.contains(document.activeElement)).toBe(true);
  });
});

@Component({
  imports: [PickerDialog],
  template: `
    <button id="field" type="button">Start time</button>
    @if (banner()) {
      <p id="banner" role="status">You have another visit that day.</p>
    }
    @if (open()) {
      <app-picker-dialog
        heading="Select time"
        [returnFocus]="returnTo()"
        (confirmed)="open.set(false)"
        (cancelled)="open.set(false)"
      >
        <input id="note" aria-label="Note" />
        <button id="ghost" type="button" hidden>Hidden</button>
        <button id="gone" type="button" style="display: none">Gone</button>
        <button id="off" type="button" disabled>Off</button>
      </app-picker-dialog>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class MoreHost {
  readonly open = signal(false);
  readonly banner = signal(false);
  readonly returnTo = signal<HTMLElement | null>(null);
}

describe('PickerDialog: tabbing, content added outside, and the focus it gives back', () => {
  let fixture: ComponentFixture<MoreHost>;

  afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
    await new Promise((resolve) => setTimeout(resolve));
  }

  async function open(withReturn = false): Promise<void> {
    fixture = TestBed.createComponent(MoreHost);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    await settle();
    if (withReturn) {
      fixture.componentInstance.returnTo.set(document.getElementById('field'));
    }
    // After a tap on an iPhone nothing has the focus.
    (document.activeElement as HTMLElement | null)?.blur();
    fixture.componentInstance.open.set(true);
    await settle();
  }

  function key(target: Element, name: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
      key: name,
      shiftKey,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
    return event;
  }

  function okButton(): HTMLButtonElement {
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')!;
    return [...dialog.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'OK')!;
  }

  it('tabs through a projected input and skips hidden and disabled buttons', async () => {
    await open();
    expect(document.activeElement?.id).toBe('note');

    const back = key(document.getElementById('note')!, 'Tab', true);
    expect(back.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(okButton());

    const forward = key(okButton(), 'Tab');
    expect(forward.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe('note');
  });

  it('makes an element added outside while it is open inert, and frees it on close', async () => {
    await open();

    fixture.componentInstance.banner.set(true);
    await settle();
    expect(document.getElementById('banner')!.hasAttribute('inert')).toBe(true);

    fixture.componentInstance.open.set(false);
    await settle();

    expect(document.getElementById('banner')!.hasAttribute('inert')).toBe(false);
    expect(document.getElementById('field')!.hasAttribute('inert')).toBe(false);
  });

  it('gives the focus to returnFocus when it closes, though nothing had it when it opened', async () => {
    await open(true);

    okButton().click();
    await settle();

    expect(document.activeElement?.id).toBe('field');
  });
});
