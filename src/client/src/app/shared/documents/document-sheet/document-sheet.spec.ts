import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CatalogItemType } from '../../../api/generated/api-client';
import {
  LINE_ITEMS,
  NO_COMPANY,
  NO_COMPANY_HINT,
  TAX_LINE,
  accessibleName,
  controlsNamed,
  isInactive,
  sheetStart,
  text,
} from '../documents.testing';
import { DocumentKind, DocumentLineItem } from '../document-views';
import { DocumentSheet, DocumentSheetCompany, DocumentSheetHeading } from './document-sheet';

/*
 * The Estimate sheet (Design Note 4.1-T2 build, decision 3): the totals in whole cents with a quantity above 1, what
 * each Line item row shows, and the initials when the logo link no longer opens. A host binds the inputs. Found by
 * visible text, role and accessible name only.
 */

const COMPANY: DocumentSheetCompany = {
  businessName: 'Green Lawn Care',
  phones: ['5550142290'],
  address: '77 Birch Road, Springfield, IL 62704',
};

@Component({
  selector: 'app-document-sheet-host',
  imports: [DocumentSheet],
  template: `
    <app-document-sheet
      [company]="company()"
      title="Spring cleanup"
      [customer]="{ name: 'Maple Grove Townhomes' }"
      [items]="items()"
      (itemsChange)="items.set($event)"
      [editable]="editable()"
      (chooseRequested)="chosen = chosen + 1"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly company = signal<DocumentSheetCompany>(COMPANY);
  readonly items = signal<readonly DocumentLineItem[]>([]);
  readonly editable = signal(false);
  chosen = 0;
}

/** The form opened from the Estimates list (Design Note 4.14-T1): no Job yet, then a chosen one. */
@Component({
  selector: 'app-document-sheet-list-host',
  imports: [DocumentSheet],
  template: `
    <app-document-sheet
      [company]="company"
      [title]="title()"
      [customer]="customer()"
      [emptyCustomerText]="emptyText()"
      [editable]="true"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ListHost {
  readonly company = COMPANY;
  readonly title = signal('');
  readonly customer = signal<{ name: string; address?: string; phone?: string }>({ name: '' });
  readonly emptyText = signal<string | null>("Customer's data appears after Job is chosen.");
}

describe('DocumentSheet', () => {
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
    items: readonly DocumentLineItem[],
    company: DocumentSheetCompany = COMPANY,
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
        id: 'a',
        name: 'Edging, per bed',
        unitPrice: 12.35,
        type: CatalogItemType.Service,
        taxable: false,
        quantity: 3,
      },
      {
        id: 'b',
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
    await show(LINE_ITEMS);

    const rows = [...root().querySelectorAll('li')];
    expect(rows).toHaveLength(LINE_ITEMS.length);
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

  describe('editable rows', () => {
    async function edit(items: readonly DocumentLineItem[] = LINE_ITEMS): Promise<void> {
      fixture.componentInstance.editable.set(true);
      await show(items);
    }

    function control(name: string): HTMLElement {
      const found = controlsNamed(root(), name)[0];
      expect(found, name).toBeTruthy();
      return found;
    }

    async function tap(name: string): Promise<void> {
      control(name).click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    it('shows S (Service) amber and M (Material) blue on the form rows, as on a saved row', async () => {
      await edit();

      const badges = [...root().querySelectorAll('.badge')];
      expect(badges.map((badge) => badge.classList.contains('service'))).toEqual([
        true,
        true,
        false,
      ]);
    });

    it('+ and − change the quantity of that row by 1 and Subtotal follows at once', async () => {
      await edit();

      await tap('Increase quantity of Hedge trimming');
      await tap('Increase quantity of Hedge trimming');

      expect(fixture.componentInstance.items().map((item) => item.quantity)).toEqual([1, 3, 1]);
      expect(text(root())).toMatch(/Subtotal\s*\$515\.00/);

      await tap('Decrease quantity of Hedge trimming');
      expect(fixture.componentInstance.items().map((item) => item.quantity)).toEqual([1, 2, 1]);
      expect(text(root())).toMatch(/Subtotal\s*\$395\.00/);
    });

    it('− is inactive at 1 and a tap on it changes nothing', async () => {
      await edit();
      const minus = control('Decrease quantity of Lawn mowing and edging');
      expect(isInactive(minus)).toBe(true);

      await tap('Decrease quantity of Lawn mowing and edging');

      expect(fixture.componentInstance.items()[0].quantity).toBe(1);
    });

    it('+ is inactive at 999 with "You can add up to 999 of one item." under the row, until the quantity goes down', async () => {
      await edit(LINE_ITEMS.map((item, index) => ({ ...item, quantity: index === 2 ? 999 : 1 })));
      expect(isInactive(control('Increase quantity of Mulch, 2 cubic yards'))).toBe(true);
      expect(text(root())).toContain('You can add up to 999 of one item.');
      expect(text(root())).toMatch(/Subtotal\s*\$90,095\.00/);

      await tap('Increase quantity of Mulch, 2 cubic yards');
      expect(fixture.componentInstance.items()[2].quantity).toBe(999);

      await tap('Decrease quantity of Mulch, 2 cubic yards');
      expect(text(root())).not.toContain('You can add up to 999 of one item.');
      expect(isInactive(control('Increase quantity of Mulch, 2 cubic yards'))).toBe(false);
    });

    it('✕ removes the row at once, with no question, and Subtotal follows; the focus goes to the ✕ of the next row', async () => {
      await edit();

      await tap('Remove Lawn mowing and edging');

      expect(fixture.componentInstance.items().map((item) => item.name)).toEqual([
        'Hedge trimming',
        'Mulch, 2 cubic yards',
      ]);
      expect(text(root())).toMatch(/Subtotal\s*\$210\.00/);
      expect(document.activeElement).toBe(control('Remove Hedge trimming'));
    });

    it('the focus goes to the ✕ of the previous row after the last row, then to Choose items when no row is left', async () => {
      await edit(LINE_ITEMS.slice(0, 2));

      await tap('Remove Hedge trimming');
      expect(document.activeElement).toBe(control('Remove Lawn mowing and edging'));

      await tap('Remove Lawn mowing and edging');
      expect(document.activeElement).toBe(control('Choose items'));
    });

    it('with no rows the two grey rows come back', async () => {
      await edit([]);

      expect(root().querySelectorAll('.empty-row')).toHaveLength(2);
    });

    it('Choose items asks the page to open the picker', async () => {
      await edit();

      await tap('Choose items');

      expect(fixture.componentInstance.chosen).toBe(1);
    });

    it('at 20 rows Choose items is inactive, says why, and a tap does nothing', async () => {
      const rows = Array.from({ length: 20 }, (_, index) => ({
        ...LINE_ITEMS[0],
        id: `r-${index}`,
      }));
      await edit(rows);

      const choose = control('Choose items');
      expect(isInactive(choose)).toBe(true);
      expect(text(root())).toContain('An estimate can have up to 20 items.');
      const reason = root().querySelector(`#${choose.getAttribute('aria-describedby')}`);
      expect(reason && text(reason)).toBe('An estimate can have up to 20 items.');

      await tap('Choose items');
      expect(fixture.componentInstance.chosen).toBe(0);
    });

    it('the read-only sheet has no stepper, ✕ or Choose items, and each row shows its quantity', async () => {
      await show(LINE_ITEMS);

      const rows = [...root().querySelectorAll('app-document-line')].map((row) => text(row));
      expect(rows[0]).toMatch(/× \d+/);
      // BUG-017: on a saved row S (Service) is amber and M (Material) blue, as on the form.
      const badges = [...root().querySelectorAll('.badge')];
      expect(badges.map((badge) => badge.classList.contains('service'))).toEqual([
        true,
        true,
        false,
      ]);
      expect(controlsNamed(root(), 'Choose items')).toHaveLength(0);
      expect(controlsNamed(root(), 'Remove Hedge trimming')).toHaveLength(0);
      expect(controlsNamed(root(), 'Increase quantity of Hedge trimming')).toHaveLength(0);
    });
  });
});

@Component({
  selector: 'app-document-sheet-phones-host',
  imports: [DocumentSheet],
  template: `
    <app-document-sheet
      [company]="company"
      title="Spring cleanup"
      [customer]="{ name: 'Maple Grove Townhomes', phone: '5550134472' }"
      [callablePhones]="callable()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class PhonesHost {
  readonly company: DocumentSheetCompany = { ...COMPANY, phones: ['5550142290', '5550147731'] };
  readonly callable = signal(false);
}

/*
 * `callablePhones` (Design Note 4.7-T2, decision 2): off by default, so the Provider's screens keep plain phones; on
 * the Customer's page each company phone is a `tel:` link. The Customer's own phone stays text.
 */
describe('DocumentSheet callablePhones (4.7-T2)', () => {
  let fixture: ComponentFixture<PhonesHost>;

  beforeEach(() => {
    fixture = TestBed.createComponent(PhonesHost);
  });

  async function render(callable: boolean): Promise<HTMLElement> {
    fixture.componentInstance.callable.set(callable);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('draws the phones as text by default', async () => {
    const host = await render(false);

    expect(host.querySelectorAll('a')).toHaveLength(0);
    expect(text(host)).toContain('(555) 014-2290');
    expect(text(host)).toContain('(555) 014-7731');
  });

  it('draws each company phone as a tel: link with the phone as its name', async () => {
    const host = await render(true);

    const links = [...host.querySelectorAll<HTMLAnchorElement>('a')];
    expect(links.map((link) => [link.getAttribute('href'), accessibleName(link)])).toEqual([
      ['tel:+15550142290', '(555) 014-2290'],
      ['tel:+15550147731', '(555) 014-7731'],
    ]);
    // The Customer's phone in the For card is not a link.
    expect(text(host)).toContain('(555) 013-4472');
  });
});

@Component({
  selector: 'app-document-sheet-kind-host',
  imports: [DocumentSheet],
  template: `
    <app-document-sheet
      [kind]="kind()"
      [company]="company"
      [heading]="heading()"
      title="Spring cleanup, mulch beds and weekly mowing"
      [customer]="{ name: 'Maple Grove Townhomes' }"
      [items]="items()"
      [editable]="editable()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class KindHost {
  readonly company = COMPANY;
  readonly kind = signal<DocumentKind>('invoice');
  readonly heading = signal<DocumentSheetHeading | null>(null);
  readonly items = signal<readonly DocumentLineItem[]>([]);
  readonly editable = signal(true);
}

/*
 * The words of the sheet by `kind` (Design Note 5.2-T2, decision 1; layouts `layouts/invoice-form/`): an Invoice has
 * the heading "Invoice" before Save and "· Due on receipt" after the number line; an Estimate (the default) has no
 * heading before Save, as before. Both kinds draw two grey rows with no items: only "Item" over "$0.00 × 0", hidden
 * from screen readers (BUG-016).
 */
describe('DocumentSheet kind (5.2-T2)', () => {
  let fixture: ComponentFixture<KindHost>;

  beforeEach(() => {
    fixture = TestBed.createComponent(KindHost);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
  });

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function headings(): string[] {
    return [...root().querySelectorAll('h2')].map((heading) => text(heading));
  }

  it('a new Invoice has the heading "Invoice", then "Number and date after Save · Due on receipt", then the title', async () => {
    await render();

    expect(headings()).toEqual(['Invoice']);
    expect(text(root())).toMatch(
      /Invoice\s*Number and date after Save · Due on receipt\s*Spring cleanup, mulch beds and weekly mowing\s*For/,
    );
  });

  it('a saved Invoice has "Invoice I-0001" and "Created 12/10/2026 · Due on receipt"', async () => {
    fixture.componentInstance.heading.set({ number: 'I-0001', createdOn: '2026-12-10' });
    await render();

    expect(headings()).toEqual(['Invoice I-0001']);
    expect(text(root())).toContain('Created 12/10/2026 · Due on receipt');
    expect(text(root())).not.toContain('Number and date after Save');
  });

  // BUG-055: as a new Invoice.
  it('a new Estimate has the heading "Estimate" before Save, and no "Due on receipt"', async () => {
    fixture.componentInstance.kind.set('estimate');
    await render();

    expect(headings()).toEqual(['Estimate']);
    expect(text(root())).toMatch(/Estimate\s*Number and date after Save\s*Spring cleanup/);
    expect(text(root())).not.toContain('Due on receipt');
  });

  it('a saved Estimate keeps "Estimate E-0001" and "Created 12/01/2026" with no "Due on receipt"', async () => {
    fixture.componentInstance.kind.set('estimate');
    fixture.componentInstance.heading.set({ number: 'E-0001', createdOn: '2026-12-01' });
    await render();

    expect(headings()).toEqual(['Estimate E-0001']);
    expect(text(root())).toContain('Created 12/01/2026');
    expect(text(root())).not.toContain('Due on receipt');
  });

  it('at 20 rows an Invoice says "An invoice can have up to 20 items."', async () => {
    fixture.componentInstance.items.set(
      Array.from({ length: 20 }, (_, index) => ({ ...LINE_ITEMS[0], id: `r-${index}` })),
    );
    await render();

    const choose = controlsNamed(root(), 'Choose items')[0];
    expect(isInactive(choose)).toBe(true);
    const reason = root().querySelector(`#${choose.getAttribute('aria-describedby')}`);
    expect(reason && text(reason)).toBe('An invoice can have up to 20 items.');
    expect(text(root())).not.toContain('An estimate can have up to 20 items.');
  });

  it.each<DocumentKind>(['invoice', 'estimate'])(
    'with no items the %s form shows two grey rows with only "Item" and "$0.00 × 0", hidden from screen readers',
    async (kind) => {
      fixture.componentInstance.kind.set(kind);
      await render();

      const rows = [...root().querySelectorAll<HTMLElement>('.empty-row')];
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        expect(row.closest('[aria-hidden="true"]'), 'hidden from screen readers').not.toBeNull();
        // Its elements with no element inside, in order: the two texts and nothing else (no circle, no amount; BUG-016).
        const leaves = [...row.querySelectorAll('*')].filter((leaf) => leaf.children.length === 0);
        expect(leaves.map((leaf) => text(leaf))).toEqual(['Item', '$0.00 × 0']);
      }
      expect(text(root())).toMatch(/Subtotal\s*\$0\.00/);
      expect(text(root())).not.toMatch(TAX_LINE);
    },
  );

  it('the read-only sheet draws no placeholder rows', async () => {
    fixture.componentInstance.editable.set(false);
    await render();

    expect(root().querySelectorAll('.empty-row')).toHaveLength(0);
  });
});

// Design Note 4.14-T1: the For card before a Job is chosen on the form opened from the Estimates list.
describe('DocumentSheet with emptyCustomerText', () => {
  let fixture: ComponentFixture<ListHost>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ListHost);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function lines(element: HTMLElement): string[] {
    return [...element.querySelectorAll('h3, p')].map((line) => text(line));
  }

  /** The For card, found by its heading. */
  function forCard(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('section')].find(
        (section) => accessibleName(section) === 'For',
      ) ?? null
    );
  }

  it('shows the text in the For card in place of the Customer, and no title line', () => {
    expect(forCard(), 'the For card').not.toBeNull();
    expect(lines(forCard()!)).toEqual(['For', "Customer's data appears after Job is chosen."]);
    expect(getComputedStyle(forCard()!).borderTopStyle, 'a dashed card').toBe('dashed');
    expect(text(root())).toMatch(/Number and date after Save\s*For/);
  });

  it('shows the Customer and the title once there is no text', async () => {
    fixture.componentInstance.emptyText.set(null);
    fixture.componentInstance.title.set('Duct cleaning, upstairs unit');
    fixture.componentInstance.customer.set({
      name: 'Dana Pryor',
      address: '14 Oak St, Austin, TX 78701',
      phone: '5125550187',
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(lines(forCard()!)).toEqual([
      'For',
      'Dana Pryor',
      '14 Oak St, Austin, TX 78701',
      '(512) 555-0187',
    ]);
    expect(text(root())).toMatch(/Number and date after Save\s*Duct cleaning, upstairs unit\s*For/);
  });
});

@Component({
  selector: 'app-document-sheet-end-host',
  imports: [DocumentSheet],
  template: `
    <app-document-sheet
      kind="invoice"
      [company]="company"
      [heading]="{ number: 'I-0001', createdOn: '2026-12-10' }"
      title="Spring cleanup, mulch beds and weekly mowing"
      [customer]="{ name: 'Maple Grove Townhomes' }"
      [items]="items"
      [stored]="{ subtotal: 275, total: 275 }"
      [paidOn]="paidOn()"
      [paidLabel]="paidLabel()"
    >
      @if (withEnd()) {
        <button appSheetEnd type="button">Paid in cash</button>
      }
    </app-document-sheet>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class EndHost {
  readonly company = COMPANY;
  readonly items = LINE_ITEMS;
  readonly withEnd = signal(true);
  readonly paidOn = signal<string | null>(null);
  readonly paidLabel = signal('Paid');
}

/*
 * The end slot of the sheet (Design Note 5.3-T2, decision 3, option C1): what a page puts in `[appSheetEnd]` shows
 * inside the white sheet, after the totals; the Invoice screen puts Paid in cash there, the Customer's page nothing.
 *
 * Red by design until the build (5.3-T2, step 3).
 */
describe('DocumentSheet end slot (5.3-T2)', () => {
  let fixture: ComponentFixture<EndHost>;

  beforeEach(() => {
    fixture = TestBed.createComponent(EndHost);
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows what the page puts in the slot inside the sheet, after Total', async () => {
    await render();

    const paid = controlsNamed(root(), 'Paid in cash')[0];
    expect(paid, 'Paid in cash').toBeTruthy();
    expect(paid.closest('app-document-sheet article'), 'inside the sheet').not.toBeNull();
    const totals = root().querySelector('app-document-totals')!;
    expect(
      totals.compareDocumentPosition(paid) & Node.DOCUMENT_POSITION_FOLLOWING,
      'after the totals',
    ).toBeTruthy();
    expect(text(root())).toMatch(/Total\s*\$275\.00\s*Paid in cash/);
  });

  it('shows nothing after Total when the slot is empty', async () => {
    fixture.componentInstance.withEnd.set(false);
    await render();

    expect(controlsNamed(root(), 'Paid in cash')).toHaveLength(0);
    expect(text(root())).toMatch(/Total\s*\$275\.00\s*$/);
  });

  // Added in 5.10-T2 (Design Note 5.10-T2, decision 3): the day from its `YYYY-MM-DD` text, never through `Date`.
  it.each(['Paid', 'Paid in cash'])(
    'with paidOn and the label "%s" shows "%s 11/24/2026" under Total',
    async (label) => {
      fixture.componentInstance.paidOn.set('2026-11-24');
      fixture.componentInstance.paidLabel.set(label);
      fixture.componentInstance.withEnd.set(false);
      await render();

      expect(text(root())).toMatch(new RegExp(`Total\\s*\\$275\\.00\\s*${label}\\s*11/24/2026$`));
    },
  );
});

@Component({
  selector: 'app-document-sheet-no-company-host',
  imports: [DocumentSheet],
  template: `
    <app-document-sheet
      [company]="company()"
      [heading]="heading()"
      title="Spring cleanup"
      [customer]="{ name: 'Maple Grove Townhomes' }"
      [editable]="editable()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class NoCompanyHost {
  readonly company = signal<DocumentSheetCompany>(NO_COMPANY);
  readonly heading = signal<DocumentSheetHeading | null>({
    number: 'E-0001',
    createdOn: '2026-12-01',
  });
  readonly editable = signal(false);
}

/*
 * No Document header until the Company profile is saved (Design Note BUG-065): with no business name and no logo the
 * forms show the grey hint on a dashed panel in place of the company block and the divider, and the screens and the
 * Customer's pages start with the number. With a business name or a logo the header is as before.
 */
describe('DocumentSheet with no business name (BUG-065)', () => {
  let fixture: ComponentFixture<NoCompanyHost>;

  beforeEach(() => {
    fixture = TestBed.createComponent(NoCompanyHost);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
  });

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** After the company block: the divider (an empty rule), then the number line that starts with `number`. */
  function expectDividerThen(number: string): void {
    const divider = sheetStart(root())!.nextElementSibling as HTMLElement | null;
    expect(divider, 'the divider').not.toBeNull();
    expect(text(divider!), 'the divider has no text').toBe('');
    expect(text(divider!.nextElementSibling as HTMLElement)).toBe(number);
  }

  it('on a form shows the hint on a dashed panel first, with no link, then "Estimate" and the number line: no square and no divider', async () => {
    fixture.componentInstance.editable.set(true);
    fixture.componentInstance.heading.set(null);
    await render();

    const start = sheetStart(root());
    expect(start, 'the first part of the sheet').not.toBeNull();
    expect(text(start!)).toBe(NO_COMPANY_HINT);
    expect(start!.querySelector('a'), 'no link').toBeNull();
    expect(getComputedStyle(start!).borderTopStyle, 'a dashed panel').toBe('dashed');
    const heading = start!.nextElementSibling as HTMLElement;
    expect(text(heading)).toBe('Estimate');
    expect(text(heading.nextElementSibling as HTMLElement)).toBe('Number and date after Save');
  });

  it('on a saved form shows the hint, then "Estimate E-0001"', async () => {
    fixture.componentInstance.editable.set(true);
    await render();

    expect(text(sheetStart(root())!)).toBe(NO_COMPANY_HINT);
    expect(text(sheetStart(root())!.nextElementSibling as HTMLElement)).toBe('Estimate E-0001');
  });

  it('on a screen or a Customer page starts with "Estimate E-0001": no header, no square, no divider and no hint', async () => {
    await render();

    expect(text(sheetStart(root())!)).toBe('Estimate E-0001');
    expect(text(root())).not.toContain(NO_COMPANY_HINT);
  });

  it('with a logo and no name shows the logo, then the divider and the number, and no hint', async () => {
    fixture.componentInstance.editable.set(true);
    fixture.componentInstance.company.set({
      ...NO_COMPANY,
      logoUrl: 'https://blob.example.com/logos/p-1.png?sig=x',
    });
    await render();

    expect(sheetStart(root())!.querySelector('img'), 'the logo first').not.toBeNull();
    expectDividerThen('Estimate E-0001');
    expect(text(root())).not.toContain(NO_COMPANY_HINT);
  });

  it('with no name and a logo whose link no longer opens leaves no empty square: the hint on a form, nothing on a screen', async () => {
    fixture.componentInstance.editable.set(true);
    fixture.componentInstance.company.set({
      ...NO_COMPANY,
      logoUrl: 'https://blob.example.com/logos/p-1.png?sig=x',
    });
    await render();
    root().querySelector('img')!.dispatchEvent(new Event('error'));
    await render();

    expect(text(sheetStart(root())!)).toBe(NO_COMPANY_HINT);

    fixture.componentInstance.editable.set(false);
    await render();

    expect(text(sheetStart(root())!)).toBe('Estimate E-0001');
  });

  it('with a business name shows the initials, the name and the phones first, as before, and no hint', async () => {
    fixture.componentInstance.editable.set(true);
    fixture.componentInstance.company.set(COMPANY);
    await render();

    expect(text(sheetStart(root())!)).toMatch(/^GL\s*Green Lawn Care\s*\(555\) 014-2290/);
    expectDividerThen('Estimate E-0001');
    expect(text(root())).not.toContain(NO_COMPANY_HINT);
  });
});
