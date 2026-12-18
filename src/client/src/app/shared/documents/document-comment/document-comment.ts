import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * The Customer's comment on a Rejected Estimate (Design Note 4.6-T2 build, decision 1; layout `estimate_rejected`;
 * DESIGN.md "Quoted comment"): "Dana asked:" with the first word of the Customer's name (the BA, 4 Dec; a business
 * Customer's name is still open with the BA), then the comment in straight quotes, as plain text. On the Provider's
 * screen only, between the status chip and the sheet.
 */
@Component({
  selector: 'app-document-comment',
  template: `
    <p class="asked">{{ firstName() }} asked:</p>
    <p class="comment">"{{ comment() }}"</p>
  `,
  styleUrl: './document-comment.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentComment {
  /** The Customer's name as the Estimate copied it. */
  readonly customerName = input.required<string>();
  readonly comment = input.required<string>();

  /** The first word of the trimmed name. */
  protected readonly firstName = computed(() => this.customerName().trim().split(/\s+/)[0]);
}
