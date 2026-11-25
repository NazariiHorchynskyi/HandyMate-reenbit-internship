import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormFooter } from './form-footer';
import { discardDialog } from './form-footer.testing';

/** The footer as a form sheet holds it: in a `<form>` inside the sheet's panel (`role="dialog"`), after a field. */
@Component({
  selector: 'app-form-footer-host',
  imports: [FormFooter],
  template: `
    <div id="panel" role="dialog" tabindex="-1" aria-label="Form">
      <form>
        <input id="field" aria-label="Field" />
        <app-form-footer
          [dirty]="dirty()"
          [busy]="busy()"
          [saving]="saving()"
          (closed)="onClosed()"
        />
      </form>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class FormFooterHost {
  readonly dirty = signal(false);
  readonly busy = signal(false);
  readonly saving = signal(false);
  readonly footer = viewChild.required(FormFooter);
  closedCount = 0;
  /** At each `closed`: was the dialog still there, and was anything still inert? */
  readonly atClosed: { dialog: boolean; inert: number }[] = [];

  onClosed(): void {
    this.closedCount++;
    this.atClosed.push({
      dialog: discardDialog(document) !== null,
      inert: document.querySelectorAll('[inert]').length,
    });
  }
}

describe('FormFooter', () => {
  let fixture: ComponentFixture<FormFooterHost>;
  let host: FormFooterHost;

  beforeEach(async () => {
    fixture = TestBed.createComponent(FormFooterHost);
    // The element must be in the document for focus to work.
    document.body.appendChild(fixture.nativeElement);
    host = fixture.componentInstance;
    await settle();
  });

  afterEach(() => {
    fixture.destroy();
    (fixture.nativeElement as HTMLElement).remove();
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function button(label: string): HTMLButtonElement | undefined {
    return [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  }

  async function click(label: string): Promise<void> {
    button(label)!.click();
    await settle();
  }

  function dialog(): HTMLElement | null {
    return discardDialog(root());
  }

  function dialogButton(label: string): HTMLButtonElement | undefined {
    return [...(dialog()?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent?.trim() === label,
    );
  }

  function field(): HTMLInputElement {
    return root().querySelector<HTMLInputElement>('#field')!;
  }

  /** A changed form with the dialog open from Cancel. */
  async function openFromCancel(): Promise<void> {
    host.dirty.set(true);
    await settle();
    await click('Cancel');
  }

  it('shows Cancel and Save, Save being the submit button', () => {
    expect(button('Cancel')?.type).toBe('button');
    expect(button('Save')?.type).toBe('submit');
    expect(dialog()).toBeNull();
  });

  it('Cancel on an unchanged form emits closed at once', async () => {
    await click('Cancel');

    expect(host.closedCount).toBe(1);
    expect(dialog()).toBeNull();
  });

  it('Cancel on a changed form opens the "Discard changes?" dialog, focuses Keep editing, and does not close', async () => {
    await openFromCancel();

    expect(host.closedCount).toBe(0);
    const shown = dialog();
    expect(shown).not.toBeNull();
    expect(shown?.querySelector('h2')?.textContent?.trim()).toBe('Discard changes?');
    expect(shown?.querySelector('p')?.textContent?.trim()).toBe('Your changes will be lost.');
    // Keep editing first and filled blue; Discard after it in the danger style.
    const labels = [...shown!.querySelectorAll('button')].map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Keep editing', 'Discard']);
    expect(dialogButton('Keep editing')?.classList.contains('primary')).toBe(true);
    expect(dialogButton('Discard')?.classList.contains('danger')).toBe(true);
    // Cancel and Save stay in the footer, outside the dialog and inert behind it.
    expect(button('Cancel')?.closest('[role="alertdialog"]')).toBeNull();
    expect(button('Cancel')?.closest('[inert]')).not.toBeNull();
    expect(button('Save')?.closest('[inert]')).not.toBeNull();
    expect(document.activeElement).toBe(dialogButton('Keep editing'));
  });

  it('Keep editing closes the dialog and focuses Cancel, though the tap on Cancel did not focus it', async () => {
    field().focus();
    await openFromCancel();

    await click('Keep editing');

    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(button('Cancel'));
    expect(host.closedCount).toBe(0);
  });

  it('Discard closes the dialog first and emits closed after it, with nothing left inert', async () => {
    await openFromCancel();

    await click('Discard');

    expect(host.closedCount).toBe(1);
    expect(host.atClosed).toEqual([{ dialog: false, inert: 0 }]);
  });

  it('Esc and the scrim keep editing', async () => {
    await openFromCancel();

    dialogButton('Keep editing')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await settle();
    expect(dialog()).toBeNull();
    expect(host.closedCount).toBe(0);

    await click('Cancel');
    root().querySelector<HTMLElement>('app-confirm-dialog .scrim')!.click();
    await settle();
    expect(dialog()).toBeNull();
    expect(host.closedCount).toBe(0);
  });

  it('after Esc in a field, Keep editing gives the focus back to that field', async () => {
    host.dirty.set(true);
    await settle();
    field().focus();

    host.footer().requestClose('escape');
    await settle();
    expect(document.activeElement).toBe(dialogButton('Keep editing'));

    await click('Keep editing');

    expect(document.activeElement).toBe(field());
  });

  it.each([
    ['✕', 'close' as const],
    ['Back', undefined],
  ])(
    'after %s with the focus in a field, Keep editing focuses Cancel, not the field',
    async (_, reason) => {
      host.dirty.set(true);
      await settle();
      field().focus();

      host.footer().requestClose(reason);
      await settle();
      await click('Keep editing');

      expect(document.activeElement).toBe(button('Cancel'));
    },
  );

  it('requestClose() follows the same rules and acts as Keep editing while the dialog shows', async () => {
    host.dirty.set(true);
    await settle();

    host.footer().requestClose();
    await settle();
    expect(dialog()).not.toBeNull();

    host.footer().requestClose();
    await settle();
    expect(dialog()).toBeNull();
    expect(host.closedCount).toBe(0);

    host.dirty.set(false);
    await settle();
    host.footer().requestClose();
    await settle();
    expect(host.closedCount).toBe(1);
  });

  it('while busy, Cancel and Save are disabled and requestClose() neither closes nor asks', async () => {
    host.dirty.set(true);
    host.busy.set(true);
    await settle();

    host.footer().requestClose();
    await settle();

    expect(button('Cancel')?.disabled).toBe(true);
    expect(button('Save')?.disabled).toBe(true);
    expect(dialog()).toBeNull();
    expect(host.closedCount).toBe(0);
  });

  it('while saving, Save shows a spinner and aria-busy', async () => {
    host.busy.set(true);
    host.saving.set(true);
    await settle();

    expect(button('Save')?.getAttribute('aria-busy')).toBe('true');
    expect(button('Save')?.querySelector('app-spinner')).not.toBeNull();

    host.saving.set(false);
    await settle();
    expect(button('Save')?.hasAttribute('aria-busy')).toBe(false);
    expect(button('Save')?.querySelector('app-spinner')).toBeNull();
  });

  it('a request starting (busy) closes the dialog, frees the form and puts the focus on the sheet, as Cancel is disabled', async () => {
    await openFromCancel();
    expect(dialog()).not.toBeNull();

    host.busy.set(true);
    await settle();

    expect(dialog()).toBeNull();
    expect(root().querySelector('[inert]')).toBeNull();
    expect(button('Cancel')?.disabled).toBe(true);
    expect(document.activeElement).toBe(root().querySelector('#panel'));
    expect(host.closedCount).toBe(0);
  });

  it('reset() closes the dialog and gives the focus back to Cancel', async () => {
    await openFromCancel();

    host.footer().reset();
    await settle();

    expect(dialog()).toBeNull();
    expect(button('Save')).toBeDefined();
    expect(document.activeElement).toBe(button('Cancel'));
  });
});
