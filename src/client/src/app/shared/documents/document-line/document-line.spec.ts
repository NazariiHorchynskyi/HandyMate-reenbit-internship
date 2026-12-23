import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentLineItem } from '../document-views';
import { LINE_ITEMS, accessibleName, text } from '../documents.testing';
import { DocumentLine } from './document-line';

/*
 * The badge of a Line item row (Design Note 5.3-T2, decision 7; BUG-017, #514): S is amber and M is blue on every
 * screen, the saved, read-only rows of the Estimate and Invoice screens and the Customer's page as well as the
 * editable rows of the form. The amber look is the badge's `service` class (text `--color-warning` on
 * `--color-warning-tint`). A host binds the inputs.
 *
 * Red by design until the build (5.3-T2, step 3).
 */

const SERVICE = LINE_ITEMS[0];
const MATERIAL = LINE_ITEMS[2];

@Component({
  selector: 'app-document-line-host',
  imports: [DocumentLine],
  template: `<app-document-line [item]="item()" [editable]="editable()" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class LineHost {
  readonly item = signal<DocumentLineItem>(SERVICE);
  readonly editable = signal(false);
}

describe('DocumentLine Tax status', () => {
  // BUG-063: as tall as the label of a My Items row (`tax-chip`, styles/_tax-chip.scss). jsdom draws nothing and drops a `padding` with
  // variables from the computed style, so these read the component's own styles.
  function styles(): string {
    TestBed.createComponent(LineHost).detectChanges();
    const own = [...document.querySelectorAll('style')]
      .map((style) => style.textContent)
      .find((css) => css.includes('@container (max-width: 16rem)') && css.includes('.stepper'));
    expect(
      own,
      'the stylesheet of document-line.scss, with its 16rem container query',
    ).toBeDefined();
    return own!;
  }

  it('has the padding of the My Items label', () => {
    expect(styles()).toMatch(
      /\.tax\[[^\]]+\]\s*\{[^}]*padding:\s*var\(--spacing-1\) var\(--spacing-3\)/,
    );
  });

  it('stays a pill on one line in the large-text layout', () => {
    const css = styles();
    const narrow = css.slice(css.indexOf('@container (max-width: 16rem)'));
    expect(narrow).toMatch(
      /\.tax\[[^\]]+\]\s*\{[^}]*border-radius:\s*calc\(0?\.7em \+ var\(--spacing-1\)\)/,
    );
  });
});

describe('DocumentLine badge', () => {
  let fixture: ComponentFixture<LineHost>;

  beforeEach(() => {
    fixture = TestBed.createComponent(LineHost);
  });

  async function render(item: DocumentLineItem, editable: boolean): Promise<HTMLElement> {
    fixture.componentInstance.item.set(item);
    fixture.componentInstance.editable.set(editable);
    fixture.detectChanges();
    await fixture.whenStable();
    const badge = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="img"]');
    expect(badge, 'the badge').not.toBeNull();
    return badge!;
  }

  it.each([
    ['a read-only row', false],
    ['an editable row', true],
  ])('in %s S, named Service, is amber', async (_, editable) => {
    const badge = await render(SERVICE, editable);

    expect(text(badge)).toBe('S');
    expect(accessibleName(badge)).toBe('Service');
    expect(badge.classList).toContain('service');
  });

  it.each([
    ['a read-only row', false],
    ['an editable row', true],
  ])('in %s M, named Material, stays blue', async (_, editable) => {
    const badge = await render(MATERIAL, editable);

    expect(text(badge)).toBe('M');
    expect(accessibleName(badge)).toBe('Material');
    expect(badge.classList).not.toContain('service');
  });
});
