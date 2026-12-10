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
      <!-- Before the first dialog in the template, as Archive customer is before the footer's Discard dialog. -->
      @if (replacing()) {
        <app-confirm-dialog
          id="second"
          heading="Archive it instead?"
          text="Another question."
          actionLabel="Archive"
          (cancelled)="replacing.set(false)"
        />
      }
      @if (open()) {
        <app-confirm-dialog
          heading="Archive this thing?"
          text="It will be hidden. You can bring it back."
          [actionLabel]="actionLabel()"
          [keepLabel]="keepLabel()"
          [actionVariant]="variant()"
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
  /** A second dialog that takes over from the first in the same render. */
  readonly replacing = signal(false);
  readonly busy = signal(false);
  readonly actionLabel = signal('Archive thing');
  readonly keepLabel = signal('Keep it');
  readonly variant = signal<'primary' | 'danger'>('primary');
  confirmed = 0;
  cancelled = 0;
  sheetRequests = 0;
}

/** A dialog with a title only, as "Delete this job?" with no drafts or expenses (Design Note 3.6-T2, decision D1). */
@Component({
  imports: [ConfirmDialog],
  template: `
    <button id="opener" type="button">Delete job</button>
    <app-confirm-dialog
      heading="Delete this job?"
      [text]="text()"
      actionLabel="Delete job"
      keepLabel="Keep job"
      actionVariant="danger"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TitleOnlyHost {
  readonly text = signal<string | undefined>(undefined);
}

/** A closable dialog, as "Set up tax rate" (Design Note 4.3-T2 build, decision 3): one main button and ✕ "Close". */
@Component({
  imports: [ConfirmDialog],
  template: `
    <input id="field" aria-label="Field" />
    <button id="opener" type="button" (click)="open.set(true)">Save</button>
    @if (open()) {
      <app-confirm-dialog
        heading="Set up tax rate"
        text="Your tax rate isn't set up yet."
        actionLabel="Go to Settings"
        [closable]="true"
        [busy]="busy()"
        (confirmed)="confirmed = confirmed + 1"
        (cancelled)="cancelled = cancelled + 1; open.set(false)"
      />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ClosableHost {
  readonly open = signal(false);
  readonly busy = signal(false);
  confirmed = 0;
  cancelled = 0;
}

@Component({
  imports: [ConfirmDialog],
  template: `
    <app-confirm-dialog heading="Approve this estimate?" actionLabel="Yes, approve">
      <p id="slot">Estimate <strong>E-0001</strong></p>
    </app-confirm-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class SlotHost {}

@Component({
  imports: [ConfirmDialog],
  template: `
    <app-confirm-dialog heading="Approve this estimate?" actionLabel="Yes, approve">
      @if (late()) {
        <p id="late">Total $282.43</p>
      }
    </app-confirm-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class LateSlotHost {
  readonly late = signal(false);
}

describe('ConfirmDialog content slot (Design Note 4.8-T2)', () => {
  it('shows projected content between the title and the buttons, and nothing when none is given', async () => {
    const fixture = TestBed.createComponent(SlotHost);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();

    const dialog = (fixture.nativeElement as HTMLElement).querySelector('[role=alertdialog]')!;
    expect([...dialog.children].map((child) => child.className)).toEqual([
      'title',
      'content',
      'buttons',
    ]);
    expect(dialog.querySelector('.content #slot')?.textContent).toBe('Estimate E-0001');
    // The projected content describes the dialog, so a screen reader reads the number and the Total.
    expect(dialog.getAttribute('aria-describedby')).toBe(dialog.querySelector('.content')!.id);
    (fixture.nativeElement as HTMLElement).remove();

    const plain = TestBed.createComponent(TitleOnlyHost);
    document.body.appendChild(plain.nativeElement);
    plain.detectChanges();
    await plain.whenStable();
    expect((plain.nativeElement as HTMLElement).querySelector('.content')?.childNodes).toHaveLength(
      0,
    );
    // With no text and nothing projected there is no description.
    expect(
      (plain.nativeElement as HTMLElement)
        .querySelector('[role=alertdialog]')!
        .hasAttribute('aria-describedby'),
    ).toBe(false);
    (plain.nativeElement as HTMLElement).remove();

    // With a sentence and nothing projected, only the sentence describes it.
    const worded = TestBed.createComponent(TitleOnlyHost);
    worded.componentInstance.text.set('It will be hidden.');
    document.body.appendChild(worded.nativeElement);
    worded.detectChanges();
    await worded.whenStable();
    const wordedDialog = (worded.nativeElement as HTMLElement).querySelector('[role=alertdialog]')!;
    expect(wordedDialog.getAttribute('aria-describedby')).toBe(
      wordedDialog.querySelector('.text')!.id,
    );
    (worded.nativeElement as HTMLElement).remove();
  });
  it('describes the dialog with content that is projected after it opened, and stops when it goes', async () => {
    const fixture = TestBed.createComponent(LateSlotHost);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('[role=alertdialog]')!;
    // An `@if` that is false leaves only an empty anchor in the slot: no description.
    expect(dialog.hasAttribute('aria-describedby')).toBe(false);

    fixture.componentInstance.late.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog.getAttribute('aria-describedby')).toBe(dialog.querySelector('.content')!.id);

    fixture.componentInstance.late.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog.hasAttribute('aria-describedby')).toBe(false);
    (fixture.nativeElement as HTMLElement).remove();
  });
});

describe('ConfirmDialog', () => {
  let fixture: ComponentFixture<Host>;

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function openDialog(configure?: (host: Host) => void): Promise<void> {
    fixture = TestBed.createComponent(Host);
    // The element must be in the document for focus to work.
    document.body.appendChild(fixture.nativeElement);
    configure?.(fixture.componentInstance);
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

  it('makes an element added beside it while open inert (a toast), and frees it when it closes', async () => {
    await openDialog();

    const toast = document.createElement('div');
    document.body.appendChild(toast);
    await new Promise((resolve) => setTimeout(resolve));
    expect(toast.hasAttribute('inert')).toBe(true);

    button('Keep it').click();
    await settle();

    expect(toast.hasAttribute('inert')).toBe(false);
    toast.remove();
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

  describe('with a danger action and its own keep label (Delete item)', () => {
    const asDelete = (host: Host): void => {
      host.actionLabel.set('Delete');
      host.keepLabel.set('Keep item');
      host.variant.set('danger');
    };

    it('puts Keep item first in the DOM, filled blue, and Delete under it as the white button with the red border, with the focus on Keep item', async () => {
      await openDialog(asDelete);

      const dialog = el('[role="alertdialog"]');
      expect([...dialog.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
        'Keep item',
        'Delete',
      ]);
      expect(button('Keep item').classList).toContain('primary');
      expect(button('Delete').classList).toContain('danger');
      expect(button('Delete').classList).not.toContain('primary');
      expect(document.activeElement).toBe(button('Keep item'));
    });

    it('emits confirmed on Delete and cancelled on Keep item and Esc', async () => {
      await openDialog(asDelete);

      button('Delete').click();
      expect(host().confirmed).toBe(1);
      expect(host().cancelled).toBe(0);

      key(button('Keep item'), 'Escape');
      await settle();
      expect(host().cancelled).toBe(1);
      expect(el('app-confirm-dialog')).toBeNull();

      el('#opener').click();
      await settle();
      button('Keep item').click();
      await settle();
      expect(host().cancelled).toBe(2);
      expect(host().confirmed).toBe(1);
    });

    it('keeps Tab inside in the order on screen: Tab on Delete wraps to Keep item, Shift+Tab on Keep item to Delete', async () => {
      await openDialog(asDelete);
      const keep = button('Keep item');
      const remove = button('Delete');

      expect(key(keep, 'Tab', true).defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(remove);
      expect(key(remove, 'Tab').defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(keep);
    });

    it('while busy shows the spinner on Delete and ignores Delete and Keep item', async () => {
      await openDialog(asDelete);
      host().busy.set(true);
      await settle();

      expect(button('Delete').querySelector('app-spinner')).not.toBeNull();
      expect(button('Delete').getAttribute('aria-busy')).toBe('true');
      expect(document.activeElement).toBe(button('Keep item'));

      button('Delete').click();
      button('Keep item').click();
      await settle();

      expect(host().confirmed).toBe(0);
      expect(host().cancelled).toBe(0);
    });
  });

  it('renames only the keep button when the keep label changes, and keeps the default look', async () => {
    await openDialog((h) => h.keepLabel.set('Keep customer'));

    expect(button('Keep customer').classList).toContain('secondary');
    expect(button('Archive thing').classList).toContain('primary');
    expect(button('Keep it')).toBeUndefined();
  });

  it("a dialog that replaces another in the same render gives the focus back to the first one's opener", async () => {
    await openDialog();

    host().open.set(false);
    host().replacing.set(true);
    await settle();
    const second = el('#second');
    expect(document.activeElement).toBe(second.querySelector('button.secondary'));

    second.querySelector<HTMLButtonElement>('button.secondary')!.click();
    await settle();

    expect(el('#second')).toBeNull();
    expect(document.activeElement).toBe(el('#opener'));
  });

  describe('with no text', () => {
    let titleOnly: ComponentFixture<TitleOnlyHost>;

    afterEach(() => {
      titleOnly.destroy();
      (titleOnly.nativeElement as HTMLElement).remove();
    });

    async function show(text: string | undefined): Promise<HTMLElement> {
      titleOnly = TestBed.createComponent(TitleOnlyHost);
      document.body.appendChild(titleOnly.nativeElement);
      titleOnly.componentInstance.text.set(text);
      titleOnly.detectChanges();
      await titleOnly.whenStable();
      titleOnly.detectChanges();
      return (titleOnly.nativeElement as HTMLElement).querySelector<HTMLElement>(
        '[role="alertdialog"]',
      )!;
    }

    it.each([
      ['left out', undefined],
      ['empty', ''],
    ])('when the text is %s, shows the title only and is not described', async (_, text) => {
      const dialog = await show(text);

      expect(dialog.hasAttribute('aria-describedby')).toBe(false);
      expect(dialog.querySelector('p')).toBeNull();
      expect(
        document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent?.trim(),
      ).toBe('Delete this job?');
      expect([...dialog.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
        'Keep job',
        'Delete job',
      ]);
      expect(document.activeElement?.textContent?.trim()).toBe('Keep job');
    });

    it('with a text, is described by it', async () => {
      const dialog = await show('Its expenses will be deleted too.');

      expect(
        document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent?.trim(),
      ).toBe('Its expenses will be deleted too.');
    });
  });

  describe('closable', () => {
    let closable: ComponentFixture<ClosableHost>;

    afterEach(() => {
      closable.destroy();
      (closable.nativeElement as HTMLElement).remove();
    });

    async function settleClosable(): Promise<void> {
      closable.detectChanges();
      await closable.whenStable();
      closable.detectChanges();
    }

    function find(selector: string): HTMLElement | null {
      return (closable.nativeElement as HTMLElement).querySelector<HTMLElement>(selector);
    }

    async function openClosable(): Promise<HTMLElement> {
      closable = TestBed.createComponent(ClosableHost);
      document.body.appendChild(closable.nativeElement);
      await settleClosable();
      find('#opener')!.focus();
      find('#opener')!.click();
      await settleClosable();
      return find('[role="alertdialog"]')!;
    }

    function closeButton(dialog: HTMLElement): HTMLButtonElement {
      return dialog.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!;
    }

    function mainButton(dialog: HTMLElement): HTMLButtonElement {
      return [...dialog.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Go to Settings',
      )!;
    }

    it('shows the main button and ✕ "Close" on the title row, no keep button, and the focus on the main button', async () => {
      const dialog = await openClosable();

      expect(
        document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent?.trim(),
      ).toBe('Set up tax rate');
      expect(closeButton(dialog)).not.toBeNull();
      expect(closeButton(dialog).closest('.title-row')).not.toBeNull();
      expect(dialog.querySelector('.buttons')!.querySelectorAll('button')).toHaveLength(1);
      expect(mainButton(dialog).classList).toContain('primary');
      expect(dialog.textContent).not.toContain('Keep it');
      expect(document.activeElement).toBe(mainButton(dialog));
    });

    it('emits confirmed on the main button, and cancelled on ✕, Esc and the scrim; the focus goes back to the opener', async () => {
      let dialog = await openClosable();
      mainButton(dialog).click();
      expect(closable.componentInstance.confirmed).toBe(1);

      closeButton(dialog).click();
      await settleClosable();
      expect(closable.componentInstance.cancelled).toBe(1);
      expect(find('app-confirm-dialog')).toBeNull();
      expect(document.activeElement).toBe(find('#opener'));

      find('#opener')!.click();
      await settleClosable();
      dialog = find('[role="alertdialog"]')!;
      mainButton(dialog).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      await settleClosable();
      expect(closable.componentInstance.cancelled).toBe(2);

      find('#opener')!.click();
      await settleClosable();
      find('app-confirm-dialog .scrim')!.click();
      await settleClosable();
      expect(closable.componentInstance.cancelled).toBe(3);
    });

    it('keeps Tab inside, between ✕ and the main button, and pulls a focus outside back to the main button', async () => {
      const dialog = await openClosable();
      const tab = (target: Element, shiftKey = false) =>
        target.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }),
        );

      tab(mainButton(dialog));
      expect(document.activeElement).toBe(closeButton(dialog));
      tab(closeButton(dialog), true);
      expect(document.activeElement).toBe(mainButton(dialog));

      find('#field')!.focus();
      expect(document.activeElement).toBe(mainButton(dialog));
    });

    it('while busy ignores ✕', async () => {
      const dialog = await openClosable();
      closable.componentInstance.busy.set(true);
      await settleClosable();

      closeButton(dialog).click();
      await settleClosable();

      expect(closable.componentInstance.cancelled).toBe(0);
      expect(find('app-confirm-dialog')).not.toBeNull();
    });
  });
});
