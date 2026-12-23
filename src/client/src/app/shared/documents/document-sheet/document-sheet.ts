import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { ESTIMATE_ITEMS_MAX } from '../../../api/generated/api-limits';
import { formatCurrency, formatDate } from '../../formatting/formatting';
import { initialsOf } from '../../formatting/initials';
import { formatPhone } from '../../formatting/phone';
import { Icon } from '../../ui/icon/icon';
import { DocumentTaxSettings, documentTotals } from '../document-money';
import { DocumentLine } from '../document-line/document-line';
import { DocumentTaxLine, DocumentTotals } from '../document-totals/document-totals';
import { DocumentKind, DocumentLineItem, itemsLimitMessageOf } from '../document-views';

/** The company block: the Company profile before Save, the Estimate's live block after it. */
export interface DocumentSheetCompany {
  /** A link that works for 15 minutes; never stored. */
  readonly logoUrl?: string;
  readonly businessName?: string;
  /** 10 digits each, in the Provider's order. */
  readonly phones: readonly string[];
  readonly address?: string;
}

/** The number line of a saved Estimate; `null` on a new one ("Number and date after Save"). */
export interface DocumentSheetHeading {
  readonly number: string;
  /** `YYYY-MM-DD`. */
  readonly createdOn: string;
}

/** The For card: the Job's Customer before Save, the copied block after it. */
export interface DocumentSheetCustomer {
  readonly name: string;
  readonly address?: string;
  /** 10 digits; none when the Customer has no phone. */
  readonly phone?: string;
}

/**
 * A phone as its parts, "(555)" and "234-5678": each stays whole on the sheet, so at large text a phone that does not
 * fit its line wraps only after the area code, never at the hyphen or inside the digits.
 */
function phoneParts(phone: string): readonly string[] {
  return formatPhone(phone).split(' ');
}

/** The call link of a US phone of 10 digits: `tel:+1` and the digits. */
function telLinkOf(phone: string): string {
  return `tel:+1${phone.replace(/\D/g, '')}`;
}

/** What a form shows in place of the Document header until the Company profile is saved (BUG-065). */
const NO_COMPANY_HINT = 'Your business name and logo appear after you add them in Company profile.';

/** The two placeholder rows that stand for no Line items. */
const EMPTY_ROWS: readonly number[] = [0, 1];

/** The totals the server stored with a saved Estimate, shown as they are (Design Note 4.3-T2 build, B1). In USD. */
export interface DocumentStoredTotals {
  readonly subtotal: number;
  /** None when the Estimate has no tax. */
  readonly taxName?: string;
  /** In percent; none or 0 when the Estimate has no tax. */
  readonly taxRate?: number;
  /** None when the Estimate has no tax. */
  readonly tax?: number;
  readonly total: number;
}

/** Makes the ids of each sheet unique, so two sheets can share a page (the Customer's page of 4.5). */
let nextId = 1;

/**
 * The printed form of an Estimate or an Invoice (`kind`; Design Note 4.1-T2 build, decision 3; layouts `estimate_new_empty`,
 * `estimate_new_with_items`, `estimate_saved`): one white sheet with the company block (the logo, or, with a business
 * name, the initials on light blue when there is no logo or its link no longer opens; the business name, each phone
 * and the address; with no business name there is no block, see below), a
 * divider, the number line (`heading`: "Estimate" over "Number and date after Save" when `null`, else "Estimate E-0001" and "Created
 * MM/DD/YYYY"; no status chip: the Estimate screen shows it above the sheet, Design Note 4.6-T2 build, decision 1),
 * the Job title (none for an empty title), the For card (no
 * input look; `emptyCustomerText` in place of the Customer before a Job is chosen),
 * "Items", the Line items, and the totals (with "Approved" under Total for `approvedOn`, "Paid" or "Paid in cash"
 * for `paidOn`): worked out live from
 * `items` and `taxSettings` by `documentTotals` (the form), or the `stored` ones of a saved document as they are (the
 * Estimate screen; Design Note 4.3-T2 build, decision 2). The new Estimate and Invoice forms, the Estimate screen and
 * the Customer's page (4.7-T2, with `callablePhones`) share it.
 *
 * `items` are the Line items on the sheet (`DocumentLineItem`, each with a local id); the form binds them two-way (Design
 * Note 4.2-T3, decision B). Each row is a `DocumentLine`. When `editable`, the sheet changes the quantity of a row (by
 * 1, within the limits) and removes it (✕, no confirmation, the focus goes to the next row's ✕, else the previous
 * one's, else **Choose items**), and the page adds rows. Two grey rows stand for no items ("Item" over "$0.00 × 0",
 * hidden from screen readers; Story 4.1 AC5, BUG-016), and **Choose items**
 * shows: it emits `chooseRequested`; at 20 rows it is `aria-disabled`, with "An estimate can have up to 20 items." (or
 * "An invoice…") linked by `aria-describedby`, and a tap does nothing; while `choosing` (the page reads My Items) it
 * shows busy and a tap is ignored.
 *
 * `kind` (Design Note 5.2-T2, decision 1) sets the words: an Invoice has the heading "Invoice" over "Number and date
 * after Save · Due on receipt", and once saved "Invoice I-0001" over "Created MM/DD/YYYY · Due on receipt".
 *
 * With no business name and no logo that shows (the Provider tapped Skip for now and hasn't saved the Company profile;
 * Design Note BUG-065) there is no company block and no divider: a form (`editable`) shows the grey hint "Your business
 * name and logo appear after you add them in Company profile." on a white dashed panel in its place, and the screens
 * and the Customer's pages start with the number line.
 *
 * The end slot (`[appSheetEnd]`, Design Note 5.3-T2, decision 3) shows what the page puts there inside the sheet, after
 * the totals: Paid in cash on the Invoice screen. The Customer's page leaves it empty.
 */
@Component({
  selector: 'app-document-sheet',
  imports: [DocumentLine, DocumentTotals, Icon],
  templateUrl: './document-sheet.html',
  styleUrl: './document-sheet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentSheet {
  /**
   * The document the sheet shows (Design Note 5.2-T2, decision 1): its words in the number line and the row limit. A
   * new one has the heading "Estimate" or "Invoice" before Save; an Invoice also has "· Due on receipt" after the number line.
   */
  readonly kind = input<DocumentKind>('estimate');
  readonly company = input.required<DocumentSheetCompany>();
  readonly heading = input<DocumentSheetHeading | null>(null);
  /** The Job's description. */
  readonly title = input.required<string>();
  readonly customer = input.required<DocumentSheetCustomer>();
  /**
   * Shown in the For card in place of the Customer, on a dashed card (Design Note 4.14-T1: the form opened from the
   * Estimates list before a Job is chosen); `null` (the default) shows the Customer.
   */
  readonly emptyCustomerText = input<string | null>(null);
  /**
   * The document form (an Estimate or an Invoice): the placeholder rows, Choose items, and the Company profile hint
   * in place of a missing header (Design Note BUG-065).
   */
  readonly editable = input(false);
  readonly items = model<readonly DocumentLineItem[]>([]);
  /** The page is reading My Items for the picker: **Choose items** is busy. */
  readonly choosing = input(false);
  /** **Choose items** was tapped (never at the row limit, never while `choosing`). */
  readonly chooseRequested = output<void>();
  /** The tax settings the totals are worked out with (the profile's on the form); `null` for none. */
  readonly taxSettings = input<DocumentTaxSettings | null>(null);
  /** The totals a saved document stored: shown as they are, in place of working them out. */
  readonly stored = input<DocumentStoredTotals | null>(null);
  /**
   * `YYYY-MM-DD` of an Approved Estimate: "Approved MM/DD/YYYY" under Total (Design Note 4.6-T2 tests, decision 4;
   * layout `estimate_approved`); `null` for none.
   */
  readonly approvedOn = input<string | null>(null);
  /**
   * `YYYY-MM-DD` of a Paid Invoice: "Paid MM/DD/YYYY" under Total, as "Approved" (Design Note 5.10-T2, decision 3;
   * layout `provider_paid`); `null` for none.
   */
  readonly paidOn = input<string | null>(null);
  /** The words of the paid row: "Paid", or "Paid in cash" (`paidLabelOf`; layout `provider_paid_in_cash`). */
  readonly paidLabel = input('Paid');
  /**
   * The Customer's page (Design Note 4.7-T2, decision 2): each company phone is a call link (`tel:+1…`) with the phone
   * icon and a 48 px target. Off by default: the Provider's screens show the phones as text.
   */
  readonly callablePhones = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly emptyRows = EMPTY_ROWS;
  private readonly uid = nextId++;
  protected readonly forId = `app-document-sheet-for-${this.uid}`;
  protected readonly itemsId = `app-document-sheet-items-${this.uid}`;
  protected readonly limitId = `app-document-sheet-limit-${this.uid}`;
  protected readonly limitText = computed(() => itemsLimitMessageOf(this.kind()));
  /** The amount of the placeholder rows' "$0.00 × 0". */
  protected readonly zero = formatCurrency(0);
  /** What the document is: the whole heading before Save ("Estimate", BUG-055, or "Invoice"), then with the number after it. */
  protected readonly kindName = computed(() =>
    this.kind() === 'invoice' ? 'Invoice' : 'Estimate',
  );
  /** What follows the number line: " · Due on receipt" on an Invoice. */
  private readonly due = computed(() => (this.kind() === 'invoice' ? ' · Due on receipt' : ''));
  protected readonly newMeta = computed(() => `Number and date after Save${this.due()}`);

  /** The Line items are at the limit: **Choose items** is inactive. */
  protected readonly full = computed(() => this.items().length >= ESTIMATE_ITEMS_MAX);

  /**
   * The logo link did not open (it lasts 15 minutes): the initials show instead when there is a business name, else
   * no company block (BUG-065). A new link tries again.
   */
  protected readonly logoBroken = linkedSignal<string | undefined, boolean>({
    source: () => this.company().logoUrl,
    computation: () => false,
  });

  protected readonly logoUrl = computed(() =>
    this.logoBroken() ? undefined : this.company().logoUrl,
  );
  protected readonly initials = computed(() => initialsOf(this.company().businessName));
  /**
   * The company block shows: a business name, or a logo that opens (Design Note BUG-065, decision 2). Neither: no
   * block and no divider, so no empty initials tile.
   */
  protected readonly hasHeader = computed(() => !!this.company().businessName || !!this.logoUrl());
  protected readonly noCompanyHint = NO_COMPANY_HINT;
  /** Each company phone: its parts, and the call link `callablePhones` uses. */
  protected readonly phones = computed(() =>
    this.company().phones.map((phone) => ({ parts: phoneParts(phone), href: telLinkOf(phone) })),
  );
  protected readonly customerPhone = computed(() => {
    const phone = this.customer().phone;
    return phone ? phoneParts(phone) : null;
  });

  protected readonly number = computed(() => {
    const heading = this.heading();
    if (!heading) {
      return null;
    }
    return {
      text: `${this.kindName()} ${heading.number}`,
      created: `Created ${formatDate(heading.createdOn)}${this.due()}`,
    };
  });

  /** "MM/DD/YYYY" of `approvedOn`, or `null`. */
  protected readonly approvedDate = computed(() => {
    const approvedOn = this.approvedOn();
    return approvedOn ? formatDate(approvedOn) : null;
  });

  /** "MM/DD/YYYY" of `paidOn`, or `null`. */
  protected readonly paidDate = computed(() => {
    const paidOn = this.paidOn();
    return paidOn ? formatDate(paidOn) : null;
  });

  /** Subtotal, the tax line and Total as the totals block shows them. */
  protected readonly totals = computed(() => {
    const stored = this.stored();
    if (stored) {
      const taxLine: DocumentTaxLine | null =
        stored.tax !== undefined && stored.taxRate
          ? { name: stored.taxName || undefined, rate: stored.taxRate, amount: stored.tax }
          : null;
      return {
        subtotal: formatCurrency(stored.subtotal),
        taxLine,
        total: formatCurrency(stored.total),
      };
    }
    const settings = this.taxSettings();
    const cents = documentTotals(this.items(), settings?.rate);
    const taxLine: DocumentTaxLine | null =
      cents.tax === null || !settings
        ? null
        : { name: settings.name || undefined, rate: settings.rate, amount: cents.tax / 100 };
    return {
      subtotal: formatCurrency(cents.subtotal / 100),
      taxLine,
      total: formatCurrency(cents.total / 100),
    };
  });

  /** + or − of a row. */
  protected setQuantity(id: string, quantity: number): void {
    this.items.update((items) =>
      items.map((item) => (item.id === id ? { ...item, quantity } : item)),
    );
  }

  /** ✕ of a row: the row goes, and the focus moves on so it is not lost with the button. */
  protected remove(id: string): void {
    const items = this.items();
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) {
      return;
    }
    this.items.set(items.filter((item) => item.id !== id));
    afterNextRender(
      () => {
        const buttons = this.host.nativeElement.querySelectorAll<HTMLElement>('.rows .remove');
        const target =
          buttons[index] ??
          buttons[index - 1] ??
          this.host.nativeElement.querySelector<HTMLElement>('.choose-items');
        target?.focus();
      },
      { injector: this.injector },
    );
  }

  /** **Choose items**: nothing at the row limit or while the page is reading My Items. */
  protected choose(): void {
    if (this.full() || this.choosing()) {
      return;
    }
    this.chooseRequested.emit();
  }
}
