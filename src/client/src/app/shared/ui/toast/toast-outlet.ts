import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

/**
 * The toast of `ToastService`: text only, no button, link or icon (UX-DR14).
 * The host is the live region and is in the DOM before any toast, so a screen reader announces the block
 * that is added inside it; a region inserted together with its text is often not announced.
 * Place it once, in the signed-in layout, next to the banner outlet.
 */
@Component({
  selector: 'app-toast-outlet',
  template: `
    @if (toast(); as current) {
      <div class="toast">{{ current.message }}</div>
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
