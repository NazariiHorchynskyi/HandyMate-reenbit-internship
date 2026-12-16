import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatCurrency } from '../../../shared/formatting/currency';
import { formatDate } from '../../../shared/formatting/date';
import { returnStateOf } from '../../../shared/history/return-target';
import { Icon } from '../../../shared/ui/icon/icon';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';
import { DocumentKind, DocumentRow } from '../document-kinds';

/**
 * One Estimate or Invoice on its tab (layouts/estimates-list/estimates_tab_360, layouts/invoices-list/invoices_tab_360):
 * the Job title, the total, the Customer, the address, "I-0003 · 11/30/2026", the status chip of the kind and ›; a tap
 * opens the document's screen with "‹ Estimates" or "‹ Invoices" back to `returnUrl`.
 *
 * The whole card is one link to `/jobs/{jobId}/{kind.path}/{id}` (Design Note 4.13-T2, decision A; generic in Design
 * Note 5.5-T2, decision 3). `opened` fires on the tap, before the navigation, so the page can save a search text still
 * waiting for the URL.
 */
@Component({
  selector: 'app-document-card',
  imports: [Icon, RouterLink, StatusChip],
  templateUrl: './document-card.html',
  styleUrl: './document-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentCard {
  readonly document = input.required<DocumentRow>();
  /** Which list the card is on: its route segment, return label and status look. */
  readonly kind = input.required<DocumentKind>();
  /** Where the worded back returns to: the list's URL with its tab and search. */
  readonly returnUrl = input.required<string>();
  /** The card was tapped. */
  readonly opened = output<void>();

  protected readonly link = computed(() => [
    '/jobs',
    this.document().jobId,
    this.kind().path,
    this.document().id,
  ]);
  protected readonly state = computed(() =>
    returnStateOf({ label: this.kind().returnLabel, url: this.returnUrl() }),
  );
  protected readonly total = computed(() => formatCurrency(this.document().total));
  protected readonly date = computed(() => formatDate(this.document().createdOn));
  protected readonly status = computed(() => this.kind().statusLook(this.document().status));
}
