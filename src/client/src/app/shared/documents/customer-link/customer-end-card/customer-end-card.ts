import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { ApiProblemDetailsCode } from '../../../../api/generated/api-client';
import { errorMessageFor } from '../../../../api/error-messages';
import { Icon, IconName } from '../../../ui/icon/icon';
import { LOAD_ERROR_TEXT, LOAD_ERROR_TITLE } from '../../../ui/load-error/load-error';

/** The end states of a Customer's page: the link expired (`404`), the document was canceled (`410`), or no answer. */
export type CustomerEndKind = 'expired' | 'canceled' | 'error';

/** The document a Customer's link opens: its card says "This estimate was canceled." or "This invoice was canceled.". */
export type CustomerDocumentKind = 'estimate' | 'invoice';

/** What a card shows. */
interface EndCardLook {
  readonly icon: IconName;
  /** The icon in the danger colour, else in grey. */
  readonly danger: boolean;
  readonly title: string;
  /** The grey line under the title, if any. */
  readonly text?: string;
  /** **Try again** under the text. */
  readonly retry: boolean;
}

const CANCELED_CODES: Record<CustomerDocumentKind, ApiProblemDetailsCode> = {
  estimate: ApiProblemDetailsCode.Estimate_canceled,
  invoice: ApiProblemDetailsCode.Invoice_canceled,
};

const EXPIRED_CODES: Record<CustomerDocumentKind, ApiProblemDetailsCode> = {
  estimate: ApiProblemDetailsCode.Estimate_link_expired,
  invoice: ApiProblemDetailsCode.Invoice_link_expired,
};

/**
 * The centred card of an end state of a Customer's page (Design Note 4.7-T2; shared in 5.9-T2; layouts
 * `customer_link_expired`, `customer_*_canceled`, `customer_*_error`): "This link has expired." with the timer icon,
 * "This {document} was canceled." with the red ban icon, or "Couldn't load.", "Check your signal and try again." and
 * **Try again** (`retry`) with the red alert icon. The card is the whole page: nothing else shows.
 */
@Component({
  selector: 'app-customer-end-card',
  imports: [Icon],
  template: `
    @let card = look();
    <section class="card">
      <app-icon class="card-icon" [class.danger]="card.danger" [name]="card.icon" />
      <div class="card-words" [attr.role]="card.retry ? 'alert' : 'status'">
        <h1 #cardTitle class="card-title" tabindex="-1">{{ card.title }}</h1>
        @if (card.text) {
          <p class="card-text">{{ card.text }}</p>
        }
      </div>
      @if (card.retry) {
        <button class="retry" type="button" (click)="retry.emit()">Try again</button>
      }
    </section>
  `,
  styleUrl: './customer-end-card.scss',
  host: { class: 'end' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerEndCard {
  private readonly document = inject(DOCUMENT);

  readonly kind = input.required<CustomerEndKind>();
  /** The document of the link, for the canceled card's words. */
  readonly documentKind = input.required<CustomerDocumentKind>();

  /** **Try again** on "Couldn't load.". */
  readonly retry = output<void>();

  private readonly cardTitle = viewChild.required<ElementRef<HTMLElement>>('cardTitle');

  protected readonly look = computed<EndCardLook>(() => {
    switch (this.kind()) {
      case 'expired':
        return {
          icon: 'timer',
          danger: false,
          title: errorMessageFor(EXPIRED_CODES[this.documentKind()]),
          retry: false,
        };
      case 'canceled':
        return {
          icon: 'ban',
          danger: true,
          title: errorMessageFor(CANCELED_CODES[this.documentKind()]),
          retry: false,
        };
      default:
        return {
          icon: 'alert',
          danger: true,
          title: LOAD_ERROR_TITLE,
          text: LOAD_ERROR_TEXT,
          retry: true,
        };
    }
  });

  /**
   * The card's title takes the focus: `always` (for "Couldn't load.", as `LoadError`), else only when the focus was on
   * `page` (or inside it) or lost with what the card replaced.
   */
  focus(always: boolean, page: HTMLElement): void {
    const title = this.cardTitle().nativeElement;
    const active = this.document.activeElement;
    if (always || active === null || active === this.document.body || page.contains(active)) {
      title.focus();
    }
  }
}
