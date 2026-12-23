import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ItemRowData } from '../item-row-data';
import { ItemRow } from './item-row';

/*
 * The `selected` input of the shared row (Design Note 2.5-T1b and 2.5-T1c, section 4.7). Unset (My Items) the row's
 * button stays a plain button: no `role`, no `aria-checked`, so the whole-card tap area of a checkbox row never covers
 * the ⋮ button. Set (the Item picker) the button is a checkbox that tells whether it is checked.
 */

const ITEM: ItemRowData = {
  name: 'AC repair',
  unitPrice: 150,
  type: 'Service',
  taxStatus: 'Taxable',
};

@Component({
  selector: 'app-row-host',
  imports: [ItemRow],
  template: `
    @if (withSelected()) {
      <app-item-row [item]="item" [selected]="selected()" />
    } @else {
      <app-item-row [item]="item" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class RowHost {
  readonly item = ITEM;
  readonly withSelected = signal(false);
  readonly selected = signal(false);
}

describe('ItemRow', () => {
  let fixture: ComponentFixture<RowHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(RowHost);
    await settle();
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** The row's one tap target. */
  function main(): HTMLButtonElement {
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'app-item-row button.main',
    );
    if (!button) {
      throw new Error('No row button is shown');
    }
    return button;
  }

  // BUG-063: both labels take their look from the `tax-chip` mixin (styles/_tax-chip.scss); document-line.spec.ts expects the
  // same padding, so a row that stops using it fails a test. jsdom drops a `padding` with variables from the computed style, so this reads the component's own styles.
  it('has a Tax status label with the padding of the Line item label', () => {
    const css = [...document.querySelectorAll('style')]
      .map((style) => style.textContent ?? '')
      .find((text) => text.includes('.price[') && text.includes('.tax['));

    expect(css, 'the stylesheet of item-row.scss').toBeDefined();
    expect(css).toMatch(
      /\.tax\[[^\]]+\]\s*\{[^}]*padding:\s*var\(--spacing-1\) var\(--spacing-3\)/,
    );
  });

  it('is a plain button with no role and no aria-checked when selected is not set', () => {
    expect(main().hasAttribute('role')).toBe(false);
    expect(main().hasAttribute('aria-checked')).toBe(false);
  });

  it('is a checkbox whose aria-checked follows selected when selected is set', async () => {
    fixture.componentInstance.withSelected.set(true);
    await settle();

    expect(main().getAttribute('role')).toBe('checkbox');
    expect(main().getAttribute('aria-checked')).toBe('false');

    fixture.componentInstance.selected.set(true);
    await settle();

    expect(main().getAttribute('role')).toBe('checkbox');
    expect(main().getAttribute('aria-checked')).toBe('true');
  });
});
