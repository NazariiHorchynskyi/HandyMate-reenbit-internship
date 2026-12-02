import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  model,
} from '@angular/core';
import { CreateEstimateItemRequest, EstimateStatus } from '../../../api/generated/api-client';
import { estimateStatusLook } from '../../../shared/estimates/estimate-statuses';
import { formatCurrency, formatDate } from '../../../shared/formatting/formatting';
import { initialsOf } from '../../../shared/formatting/initials';
import { formatPhone } from '../../../shared/formatting/phone';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';
import { EstimateTaxSettings } from '../estimate-money';
import { EstimateLine } from '../estimate-line/estimate-line';
import { EstimateTotals } from '../estimate-totals/estimate-totals';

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
  readonly status: EstimateStatus;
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

/** Makes the ids of each sheet unique, so two sheets can share a page (the Customer's page of 4.5). */
let nextId = 1;

/**
 * The printed form of an Estimate (Design Note 4.1-T2 build, decision 3; layouts `estimate_new_empty`,
 * `estimate_new_with_items`, `estimate_saved`): one white sheet with the company block (the logo, or the initials on
 * light blue when there is none or its link no longer opens; the business name, each phone and the address), a
 * divider, the number line (`heading`: "Number and date after Save" when `null`, else "Estimate E-0001", the status
 * chip and "Created MM/DD/YYYY"), the Job title with a slot at its end (`[appEstimateTitleEnd]`, for Choose job later),
 * the For card (no input look), "Items", the Line items, and the totals: Subtotal = Σ unit price × quantity, Tax $0.00
 * and Total = Subtotal until tax comes (4.3). The new Estimate form, the Estimate screen and later the Customer's page
 * (4.5) share it.
 *
 * `items` are the Line items on the sheet; the form binds them two-way, and the Item picker of 4.2 writes into them.
 * Each row is an `EstimateLine`: the look of the My Items row, read-only (the editable row is 4.2). When `editable`, two grey rows stand
 * for no items and **Add item** shows (it does nothing until the picker of 4.2).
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
  /** The new Estimate form: the empty rows and Add item. */
  readonly editable = input(false);
  readonly items = model<readonly CreateEstimateItemRequest[]>([]);
  /**
   * The tax settings the totals are worked out with: the profile's on the form, the stored name and rate on the
   * Estimate screen; `null` for none. Not used until the build (Design Note 4.3-T2 tests, decision 4).
   */
  readonly taxSettings = input<EstimateTaxSettings | null>(null);

  protected readonly emptyRows = EMPTY_ROWS;
  private readonly uid = nextId++;
  protected readonly forId = `app-estimate-sheet-for-${this.uid}`;
  protected readonly itemsId = `app-estimate-sheet-items-${this.uid}`;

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
    const look = estimateStatusLook(heading.status);
    return {
      text: `Estimate ${heading.number}`,
      word: look.word,
      family: look.family,
      created: `Created ${formatDate(heading.createdOn)}`,
    };
  });

  /** Σ unit price × quantity, counted in whole cents. */
  private readonly subtotalAmount = computed(
    () =>
      this.items().reduce(
        (cents, item) => cents + Math.round((item.unitPrice ?? 0) * 100) * (item.quantity ?? 1),
        0,
      ) / 100,
  );

  protected readonly subtotal = computed(() => formatCurrency(this.subtotalAmount()));
  /** No tax until 4.3. */
  protected readonly tax = formatCurrency(0);
  protected readonly total = computed(() => formatCurrency(this.subtotalAmount()));
}
