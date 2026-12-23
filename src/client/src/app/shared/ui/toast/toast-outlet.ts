import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

/**
 * The toast of `ToastService` (Design Note 4.2-T2, section 4.3; DESIGN.md › Toast; BUG-066): a white card with the
 * text in bold and, before it, a decorative 24 px filled circle in the colour of the toast's kind with a white glyph on
 * the first line of the text: the check of `done`, the "i" of `changed` and the "!" of `no-signal` (the inner strokes of
 * the `info` and `alert` icons of `IconName`, drawn 1:1 on its 24 px grid). No button or link.
 * The host is the live region and is in the DOM before any toast, so a screen reader announces the block
 * that is added inside it; a region inserted together with its text is often not announced.
 * Place it once, in the signed-in layout, next to the banner outlet.
 */
@Component({
  selector: 'app-toast-outlet',
  template: `
    @if (toast(); as current) {
      <div class="toast">
        <span class="icon" [class]="'icon-' + current.kind" aria-hidden="true">
          @switch (current.kind) {
            @case ('done') {
              <svg viewBox="0 0 24 24" focusable="false"><path d="M6 12.5l4 4 8-9" /></svg>
            }
            @case ('changed') {
              <svg viewBox="4 4 16 16" focusable="false">
                <path d="M12 11v5.5" />
                <path d="M12 7.5h.01" />
              </svg>
            }
            @case ('no-signal') {
              <svg viewBox="4 4 16 16" focusable="false">
                <path d="M12 7.5v5.5" />
                <path d="M12 16.5h.01" />
              </svg>
            }
          }
        </span>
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
