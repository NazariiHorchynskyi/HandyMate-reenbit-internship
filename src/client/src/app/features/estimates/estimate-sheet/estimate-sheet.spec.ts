import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CatalogItemType, CreateEstimateItemRequest } from '../../../api/generated/api-client';
import { ITEMS, TAX_LINE, accessibleName, text } from '../estimates.testing';
import { EstimateSheet, EstimateSheetCompany } from './estimate-sheet';

/*
 * The Estimate sheet (Design Note 4.1-T2 build, decision 3): the totals in whole cents with a quantity above 1, what
 * each Line item row shows, and the initials when the logo link no longer opens. A host binds the inputs. Found by
 * visible text, role and accessible name only.
 */

const COMPANY: EstimateSheetCompany = {
  businessName: 'Green Lawn Care',
  phones: ['5550142290'],
  address: '77 Birch Road, Springfield, IL 62704',
};

@Component({
  selector: 'app-estimate-sheet-host',
  imports: [EstimateSheet],
  template: `
    <app-estimate-sheet
      [company]="company()"
      title="Spring cleanup"
      [customer]="{ name: 'Maple Grove Townhomes' }"
      [items]="items()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly company = signal<EstimateSheetCompany>(COMPANY);
  readonly items = signal<readonly CreateEstimateItemRequest[]>([]);
}

describe('EstimateSheet', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
  });

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function show(
    items: readonly CreateEstimateItemRequest[],
    company: EstimateSheetCompany = COMPANY,
  ): Promise<void> {
    fixture.componentInstance.items.set(items);
    fixture.componentInstance.company.set(company);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  // Changed in 4.3-T2 (Design Note 4.3-T2 tests, section 4.4): the "Tax $0.00" placeholder row is gone.
  it('counts unit price × quantity in cents: 3 × $12.35 and 1 × $90.00 are $127.05, with no tax line and no tax settings', async () => {
    await show([
      {
        name: 'Edging, per bed',
        unitPrice: 12.35,
        type: CatalogItemType.Service,
        taxable: false,
        quantity: 3,
      },
      {
        name: 'Mulch, 2 cubic yards',
        unitPrice: 90,
        type: CatalogItemType.Material,
        taxable: true,
        quantity: 1,
      },
    ]);

    const whole = text(root());
    expect(whole).toMatch(/Subtotal\s*\$127\.05/);
    expect(whole).not.toMatch(TAX_LINE);
    expect(whole).toMatch(/Total\s*\$127\.05/);
  });

  it('shows each Line item with its name, unit price, the badge named Service or Material, and Taxable or Not taxable', async () => {
    await show(ITEMS);

    const rows = [...root().querySelectorAll('li')];
    expect(rows).toHaveLength(ITEMS.length);
    const expected = [
      ['Lawn mowing and edging', '$65.00', 'Service', 'Not taxable'],
      ['Hedge trimming', '$120.00', 'Service', 'Not taxable'],
      ['Mulch, 2 cubic yards', '$90.00', 'Material', 'Taxable'],
    ];
    rows.forEach((row, index) => {
      const [name, price, type, tax] = expected[index];
      const shown = text(row);
      expect(shown, name).toContain(name);
      expect(shown, name).toContain(price);
      const badge = row.querySelector('[role="img"]');
      expect(badge, name).not.toBeNull();
      expect(accessibleName(badge!), name).toBe(type);
      expect(shown.endsWith(tax), `${name}: ${shown}`).toBe(true);
    });
  });

  it('shows the initials in place of a logo whose link no longer opens', async () => {
    await show([], { ...COMPANY, logoUrl: 'https://blob.example.com/logos/p-1.png?sig=x' });
    const logo = root().querySelector('img');
    expect(logo).not.toBeNull();
    expect(text(root())).not.toContain('GL');

    logo!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root().querySelector('img')).toBeNull();
    expect(text(root())).toContain('GL');
  });
});
