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
import { ERROR_MESSAGES } from '../../../api/error-messages';
import { ApiProblemDetailsCode, EstimateStatus } from '../../../api/generated/api-client';
import { estimateStatusLook } from '../../../shared/estimates/estimate-statuses';
import { formatCurrency, formatDate } from '../../../shared/formatting/formatting';
import { initialsOf } from '../../../shared/formatting/initials';
import { formatPhone } from '../../../shared/formatting/phone';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';
import { EstimateTaxSettings, estimateTotals } from '../estimate-money';
import { EstimateLine } from '../estimate-line/estimate-line';
import { EstimateTaxLine, EstimateTotals } from '../estimate-totals/estimate-totals';
import { EstimateLineItem } from '../estimate-views';

/** The company block: the Company profile before Save, the Estimate's live block after it. */
export interface EstimateSheetCompany {
  /** A link that works for 15 minutes; never stored. */
  readonly logoUrl?: string;
  readonly businessName?: string;
  /** 10 digits each, in the Provider's order. */
  readonly phones: readonly string[];
  readonly address?: string;
}

/** The number line of a saved Estimate; `null` on a new one ("Number and date after Save"). */
export interface EstimateSheetHeading {
  readonly number: string;
  /** None on the edit form: the number and the date only, no chip. */
  readonly status?: EstimateStatus;
  /** `YYYY-MM-DD`. */
  readonly createdOn: string;
}

/** The For card: the Job's Customer before Save, the copied block after it. */
export interface EstimateSheetCustomer {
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

/** The two grey rows that stand for no Line items. */
const EMPTY_ROWS: readonly number[] = [0, 1];

/** The totals the server stored with a saved Estimate, shown as they are (Design Note 4.3-T2 build, B1). In USD. */
export interface EstimateStoredTotals {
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
 * The printed form of an Estimate (Design Note 4.1-T2 build, decision 3; layouts `estimate_new_empty`,
 * `estimate_new_with_items`, `estimate_saved`): one white sheet with the company block (the logo, or the initials on
 * light blue when there is none or its link no longer opens; the business name, each phone and the address), a
 * divider, the number line (`heading`: "Number and date after Save" when `null`, else "Estimate E-0001" and "Created
 * MM/DD/YYYY"; a saved Estimate's status chip is the first thing on the sheet, above the company block, Design Note
 * 4.4-T2), the Job title with a slot at its end (`[appEstimateTitleEnd]`, for Choose job later),
 * the For card (no input look), "Items", the Line items, and the totals: worked out live from `items` and
 * `taxSettings` by `estimateTotals` (the form), or the `stored` ones of a saved Estimate as they are (the Estimate
 * screen; Design Note 4.3-T2 build, decision 2). The new Estimate form, the Estimate screen and later the Customer's page
 * (4.5) share it.
 *
 * `items` are the Line items on the sheet (`EstimateLineItem`, each with a local id); the form binds them two-way (Design
 * Note 4.2-T3, decision B). Each row is an `EstimateLine`. When `editable`, the sheet changes the quantity of a row (by
 * 1, within the limits) and removes it (✕, no confirmation, the focus goes to the next row's ✕, else the previous
 * one's, else **Choose items**), and the page adds rows. Two grey rows stand for no items, and **Choose items** shows:
 * it emits `chooseRequested`; at 20 rows it is `aria-disabled`, with "An estimate can have up to 20 items." linked by
 * `aria-describedby`, and a tap does nothing; while `choosing` (the page reads My Items) it shows busy and a tap is
 * ignored.
 */
@Component({
  selector: 'app-estimate-sheet',
  imports: [EstimateLine, EstimateTotals, StatusChip],
  templateUrl: './estimate-sheet.html',
  styleUrl: './estimate-sheet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateSheet {
  readonly company = input.required<EstimateSheetCompany>();
  readonly heading = input<EstimateSheetHeading | null>(null);
  /** The Job's description. */
  readonly title = input.required<string>();
  readonly customer = input.required<EstimateSheetCustomer>();
  /** The new Estimate form: the empty rows and Choose items. */
  readonly editable = input(false);
  readonly items = model<readonly EstimateLineItem[]>([]);
  /** The tax settings the totals are worked out with (the profile's on the form); `null` for none. */
  readonly taxSettings = input<EstimateTaxSettings | null>(null);
  /** The totals a saved Estimate stored: shown as they are, in place of working them out. */
  readonly stored = input<EstimateStoredTotals | null>(null);
  /**
   * `YYYY-MM-DD` of an Approved Estimate: "Approved on MM/DD/YYYY" under Total (Design Note 4.6-T2 tests, decision 4;
   * layout `estimate_approved`). Not shown yet (stub until the build).
   */
  readonly approvedOn = input<string | null>(null);
  /** The page is reading My Items for the picker: **Choose items** is busy. */
  readonly choosing = input(false);
  /** **Choose items** was tapped (never at the row limit, never while `choosing`). */
  readonly chooseRequested = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly emptyRows = EMPTY_ROWS;
  private readonly uid = nextId++;
  protected readonly forId = `app-estimate-sheet-for-${this.uid}`;
  protected readonly itemsId = `app-estimate-sheet-items-${this.uid}`;
  protected readonly limitId = `app-estimate-sheet-limit-${this.uid}`;
  protected readonly limitText = ERROR_MESSAGES[ApiProblemDetailsCode.Estimate_too_many_items];

  /** The Line items are at the limit: **Choose items** is inactive. */
  protected readonly full = computed(() => this.items().length >= ESTIMATE_ITEMS_MAX);

  /** The logo link did not open (it lasts 15 minutes): the initials show instead. A new link tries again. */
  protected readonly logoBroken = linkedSignal<string | undefined, boolean>({
    source: () => this.company().logoUrl,
    computation: () => false,
  });

  protected readonly logoUrl = computed(() =>
    this.logoBroken() ? undefined : this.company().logoUrl,
  );
  protected readonly initials = computed(() => initialsOf(this.company().businessName));
  protected readonly phones = computed(() => this.company().phones.map(phoneParts));
  protected readonly customerPhone = computed(() => {
    const phone = this.customer().phone;
    return phone ? phoneParts(phone) : null;
  });

  protected readonly number = computed(() => {
    const heading = this.heading();
    if (!heading) {
      return null;
    }
    const look = heading.status ? estimateStatusLook(heading.status) : null;
    return {
      text: `Estimate ${heading.number}`,
      look,
      created: `Created ${formatDate(heading.createdOn)}`,
    };
  });

  /** Subtotal, the tax line and Total as the totals block shows them. */
  protected readonly totals = computed(() => {
    const stored = this.stored();
    if (stored) {
      const taxLine: EstimateTaxLine | null =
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
    const cents = estimateTotals(this.items(), settings?.rate);
    const taxLine: EstimateTaxLine | null =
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
