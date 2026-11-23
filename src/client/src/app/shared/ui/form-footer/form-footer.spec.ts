import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormFooter } from './form-footer';

@Component({
  selector: 'app-form-footer-host',
  imports: [FormFooter],
  template: `
    <form>
      <app-form-footer
        [dirty]="dirty()"
        [busy]="busy()"
        [saving]="saving()"
        (closed)="closedCount = closedCount + 1"
      />
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class FormFooterHost {
  readonly dirty = signal(false);
  readonly busy = signal(false);
  readonly saving = signal(false);
  readonly footer = viewChild.required(FormFooter);
  closedCount = 0;
}

describe('FormFooter', () => {
  let fixture: ComponentFixture<FormFooterHost>;
  let host: FormFooterHost;

  beforeEach(async () => {
    fixture = TestBed.createComponent(FormFooterHost);
    host = fixture.componentInstance;
    await settle();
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

  it('shows Cancel and Save, Save being the submit button', () => {
    expect(button('Cancel')?.type).toBe('button');
    expect(button('Save')?.type).toBe('submit');
    expect(root().querySelector('.discard')).toBeNull();
  });

  it('Cancel on an unchanged form emits closed at once', async () => {
    await click('Cancel');

    expect(host.closedCount).toBe(1);
    expect(root().querySelector('.discard')).toBeNull();
  });

  it('Cancel on a changed form asks "Discard changes?" as an alert, focuses Keep editing, and does not close', async () => {
    host.dirty.set(true);
    await settle();

    await click('Cancel');

    expect(host.closedCount).toBe(0);
    const question = root().querySelector('.discard');
    expect(question?.textContent?.trim()).toBe('Discard changes?');
    expect(question?.getAttribute('role')).toBe('alert');
    expect(root().querySelector('button.danger')?.textContent?.trim()).toBe('Discard');
    expect(button('Cancel')).toBeUndefined();
    expect(document.activeElement).toBe(button('Keep editing'));
  });

  it('Keep editing goes back to Cancel and Save and focuses Cancel; Discard emits closed', async () => {
    host.dirty.set(true);
    await settle();
    await click('Cancel');

    await click('Keep editing');

    expect(root().querySelector('.discard')).toBeNull();
    expect(document.activeElement).toBe(button('Cancel'));
    expect(host.closedCount).toBe(0);

    await click('Cancel');
    await click('Discard');

    expect(host.closedCount).toBe(1);
  });

  it('requestClose() follows the same rules and acts as Keep editing while the question shows', async () => {
    host.dirty.set(true);
    await settle();

    host.footer().requestClose();
    await settle();
    expect(root().querySelector('.discard')).not.toBeNull();

    host.footer().requestClose();
    await settle();
    expect(root().querySelector('.discard')).toBeNull();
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
    expect(root().querySelector('.discard')).toBeNull();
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

  it('a request starting (busy) takes the question away and brings Cancel and Save back', async () => {
    host.dirty.set(true);
    await settle();
    await click('Cancel');
    expect(root().querySelector('.discard')).not.toBeNull();

    host.busy.set(true);
    await settle();

    expect(root().querySelector('.discard')).toBeNull();
    expect(button('Cancel')).toBeDefined();
    expect(button('Save')).toBeDefined();
    expect(host.closedCount).toBe(0);
  });

  it('reset() takes the question away', async () => {
    host.dirty.set(true);
    await settle();
    await click('Cancel');

    host.footer().reset();
    await settle();

    expect(root().querySelector('.discard')).toBeNull();
    expect(button('Save')).toBeDefined();
  });
});
