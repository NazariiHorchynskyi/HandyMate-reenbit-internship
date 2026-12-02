import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

/**
 * The toast of `ToastService` (Design Note 4.2-T2, section 4.3; layouts `layouts/estimate-line-items/`): a white card
 * with the text in bold and, unless shown with `{ icon: false }`, a decorative green check before it. No button or link.
 * The host is the live region and is in the DOM before any toast, so a screen reader announces the block
 * that is added inside it; a region inserted together with its text is often not announced.
 * Place it once, in the signed-in layout, next to the banner outlet.
 */
@Component({
  selector: 'app-toast-outlet',
  template: `
    @if (toast(); as current) {
      <div class="toast">
        @if (current.icon) {
          <span class="icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false"><path d="M6 12.5l4 4 8-9" /></svg>
          </span>
        }
        <span class="message">{{ current.message }}</span>
      </div>
    }
  `,
  styleUrl: './toast-outlet.scss',
  host: {
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastOutlet {
  protected readonly toast = inject(ToastService).toast;
}
