import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Checkbox } from './checkbox';

@Component({
  imports: [Checkbox],
  template: `
    <app-checkbox
      label="Save to My Items"
      [hint]="hint()"
      [(checked)]="checked"
      [disabled]="disabled()"
      [card]="card()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly hint = signal<string | undefined>('Uncheck if you need this item only once.');
  readonly checked = signal(true);
  readonly disabled = signal(false);
  readonly card = signal(false);
}

describe('Checkbox', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function box(): HTMLInputElement {
    const found = root().querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (!found) {
      throw new Error('No checkbox');
    }
    return found;
  }

  /** The text of the elements an `aria-*` id list points to. */
  function textOf(ids: string | null): string {
    return (ids ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => root().querySelector(`[id="${id}"]`)?.textContent?.trim() ?? '')
      .join(' ');
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('is named by its label and described by its hint', () => {
    expect(textOf(box().getAttribute('aria-labelledby'))).toBe('Save to My Items');
    expect(textOf(box().getAttribute('aria-describedby'))).toBe(
      'Uncheck if you need this item only once.',
    );
    expect(box().closest('label')).not.toBeNull();
  });

  it('has no description without a hint', async () => {
    fixture.componentInstance.hint.set(undefined);
    await settle();

    expect(box().hasAttribute('aria-describedby')).toBe(false);
    expect(root().textContent?.trim()).toBe('Save to My Items');
  });

  it('shows the checked value and changes it on a tap, on the box or on the label', async () => {
    expect(box().checked).toBe(true);

    box().click();
    await settle();
    expect(box().checked).toBe(false);
    expect(fixture.componentInstance.checked()).toBe(false);

    root().querySelector<HTMLElement>('label')?.click();
    await settle();
    expect(box().checked).toBe(true);
    expect(fixture.componentInstance.checked()).toBe(true);
  });

  it('follows a new value from the parent', async () => {
    fixture.componentInstance.checked.set(false);
    await settle();

    expect(box().checked).toBe(false);
  });

  it('with card, puts the box, label and hint on one card that toggles on a tap and stays when unchecked', async () => {
    fixture.componentInstance.card.set(true);
    await settle();

    // The card is a look (light blue, bold label): found by its class, the one exception (Design Note 4.2-T2 tests).
    const card = root().querySelector<HTMLElement>('.card');
    if (!card) {
      throw new Error('No card around the checkbox');
    }
    expect(card.contains(box())).toBe(true);
    expect(card.textContent).toContain('Save to My Items');
    expect(card.textContent).toContain('Uncheck if you need this item only once.');

    card.click();
    await settle();
    expect(box().checked).toBe(false);
    expect(fixture.componentInstance.checked()).toBe(false);
    expect(root().querySelector('.card')).toBe(card);

    card.click();
    await settle();
    expect(box().checked).toBe(true);
  });

  it('can not be changed while disabled', async () => {
    fixture.componentInstance.disabled.set(true);
    await settle();

    expect(box().disabled).toBe(true);
    box().click();
    await settle();
    expect(box().checked).toBe(true);
    expect(fixture.componentInstance.checked()).toBe(true);
  });
});
