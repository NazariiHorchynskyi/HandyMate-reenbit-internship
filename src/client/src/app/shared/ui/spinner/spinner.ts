import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The spinner of a working button, in the current text colour and one text line tall. Decorative: the button
 * says it is busy with `disabled` and `aria-busy`. It stands still when the user asks for reduced motion.
 */
@Component({
  selector: 'app-spinner',
  template: '',
  styles: `
    :host {
      box-sizing: border-box;
      display: inline-block;
      flex: none;
      width: 1em;
      height: 1em;
      border: 2px solid currentcolor;
      border-block-start-color: transparent;
      border-radius: var(--rounded-full);
      animation: spin 0.8s linear infinite;
    }

    @media (prefers-reduced-motion: reduce) {
      :host {
        animation: none;
      }
    }

    @keyframes spin {
      to {
        transform: rotate(1turn);
      }
    }
  `,
  host: { 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Spinner {}
