import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Sheet } from '../sheet/sheet';
import { ConfirmDialog } from './confirm-dialog';

/** The dialog as the Customer form uses it: opened from a button inside an open sheet. */
@Component({
  imports: [ConfirmDialog, Sheet],
  template: `
    <app-sheet heading="Edit thing" (closeRequested)="sheetRequests = sheetRequests + 1">
      <input id="field" aria-label="Field" />
      <button id="opener" type="button" (click)="open.set(true)">Archive thing</button>
      @if (open()) {
        <app-confirm-dialog
          heading="Archive this thing?"
          text="It will be hidden. You can bring it back."
          actionLabel="Archive thing"
          [busy]="busy()"
          (confirmed)="confirmed = confirmed + 1"
          (cancelled)="cancelled = cancelled + 1; open.set(false)"
        />
      }
      <button appSheetFooter id="save" type="button">Save</button>
    </app-sheet>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly open = signal(false);
  readonly busy = signal(false);
  confirmed = 0;
  cancelled = 0;
  sheetRequests = 0;
}

describe('ConfirmDialog', () => {
  let fixture: ComponentFixture<Host>;

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function openDialog(): Promise<void> {
    fixture = TestBed.createComponent(Host);
    // The element must be in the document for focus to work.
    document.body.appendChild(fixture.nativeElement);
    await settle();
    el('#opener').focus();
    el('#opener').click();
    await settle();
  }

  function el(selector: string): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector)!;
  }

  function host(): Host {
    return fixture.componentInstance;
  }

  function button(text: string): HTMLButtonElement {
    return [...el('app-confirm-dialog').querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text,
    )!;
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

  it('is a modal alert dialog labelled by its title and described by its sentence, with the action on top and Keep it under it, and the focus on Keep it', async () => {
    await openDialog();

    const dialog = el('[role="alertdialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(
      document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent?.trim(),
    ).toBe('Archive this thing?');
    expect(
      document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent?.trim(),
    ).toBe('It will be hidden. You can bring it back.');
    expect([...dialog.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
      'Archive thing',
      'Keep it',
    ]);
    expect(button('Archive thing').classList).toContain('primary');
    expect(button('Keep it').classList).toContain('secondary');
    expect(document.activeElement).toBe(button('Keep it'));
  });

  it('emits confirmed on the action, and cancelled on Keep it; the focus goes back to the opener when it closes', async () => {
    await openDialog();

    button('Archive thing').click();
    expect(host().confirmed).toBe(1);
    expect(host().cancelled).toBe(0);

    button('Keep it').click();
    await settle();
    expect(host().cancelled).toBe(1);
    expect(el('app-confirm-dialog')).toBeNull();
    expect(document.activeElement).toBe(el('#opener'));
  });

  it('closes on Esc without the Esc reaching the sheet, and on the scrim', async () => {
    await openDialog();

    const escape = key(button('Keep it'), 'Escape');
    await settle();
    expect(escape.defaultPrevented).toBe(true);
    expect(host().cancelled).toBe(1);
    expect(host().sheetRequests).toBe(0);
    expect(el('app-sheet')).not.toBeNull();
    expect(document.activeElement).toBe(el('#opener'));

    el('#opener').click();
    await settle();
    el('app-confirm-dialog .scrim').click();
    await settle();
    expect(host().cancelled).toBe(2);
    expect(host().sheetRequests).toBe(0);
  });

  it('keeps Tab inside: wraps at both ends, pulls back a focus outside it, and the sheet never sees the Tab', async () => {
    await openDialog();
    const action = button('Archive thing');
    const keep = button('Keep it');

    expect(key(keep, 'Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(action);
    expect(key(action, 'Tab', true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(keep);
    action.focus();
    expect(key(action, 'Tab').defaultPrevented).toBe(false);

    el('[role="alertdialog"]').focus();
    key(el('[role="alertdialog"]'), 'Tab', true);
    expect(document.activeElement).toBe(keep);

    // A focus that lands behind the dialog (a field of the sheet) is brought back to Keep it.
    action.focus();
    el('#field').focus();
    expect(document.activeElement).toBe(keep);

    // The sheet would have moved the focus to its ✕ for a Tab on its last control.
    expect(document.activeElement).not.toBe(el('.close'));
    expect(host().sheetRequests).toBe(0);
  });

  it('makes everything behind it inert while open, and frees only what it made inert when it closes', async () => {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    const outside = document.createElement('div');
    const alreadyInert = document.createElement('div');
    alreadyInert.setAttribute('inert', '');
    document.body.append(outside, alreadyInert);
    await settle();
    el('#opener').click();
    await settle();

    expect(el('#field').hasAttribute('inert')).toBe(true);
    expect(el('#opener').hasAttribute('inert')).toBe(true);
    expect(el('.close').closest('[inert]')).not.toBeNull();
    expect(el('#save').closest('[inert]')).not.toBeNull();
    expect(outside.hasAttribute('inert')).toBe(true);
    expect(el('app-confirm-dialog').closest('[inert]')).toBeNull();

    button('Keep it').click();
    await settle();

    expect((fixture.nativeElement as HTMLElement).querySelector('[inert]')).toBeNull();
    expect(outside.hasAttribute('inert')).toBe(false);
    expect(alreadyInert.hasAttribute('inert')).toBe(true);
    outside.remove();
    alreadyInert.remove();
  });

  it('while busy shows a spinner on the action and ignores the action, Keep it, Esc and the scrim, with the focus kept inside', async () => {
    await openDialog();
    host().busy.set(true);
    await settle();

    const action = button('Archive thing');
    expect(action.querySelector('app-spinner')).not.toBeNull();
    expect(action.getAttribute('aria-busy')).toBe('true');
    expect(action.getAttribute('aria-disabled')).toBe('true');
    expect(button('Keep it').getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(button('Keep it'));

    action.click();
    button('Keep it').click();
    key(button('Keep it'), 'Escape');
    el('app-confirm-dialog .scrim').click();
    await settle();

    expect(host().confirmed).toBe(0);
    expect(host().cancelled).toBe(0);
    expect(host().sheetRequests).toBe(0);
    expect(el('app-confirm-dialog')).not.toBeNull();

    host().busy.set(false);
    await settle();
    expect(button('Archive thing').querySelector('app-spinner')).toBeNull();
    expect(button('Archive thing').hasAttribute('aria-disabled')).toBe(false);
  });
});
