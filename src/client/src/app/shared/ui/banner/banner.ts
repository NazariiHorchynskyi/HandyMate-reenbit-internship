import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon, IconName } from '../icon/icon';
import { Spinner } from '../spinner/spinner';
import { BannerAnnounce, BannerVariant } from './app-banner';

const VARIANT_ICONS: Record<BannerVariant, IconName> = {
  info: 'info',
  warning: 'warning',
  danger: 'alert',
  neutral: 'info',
};

/**
 * A banner: a tint, an icon, one sentence and at most two actions (the second is optional, for a choice such as
 * "Open existing customer" or "Save anyway"). It cannot be dismissed: the page shows it
 * while its condition lasts. The sentence is the projected content; the text is always ink, so the colour is never
 * the only signal. It has no outer margin: the page places it.
 */
@Component({
  selector: 'app-banner',
  imports: [Icon, RouterLink, Spinner],
  template: `
    <app-icon class="icon" [name]="iconName()" />
    <div class="body">
      <div class="text"><ng-content /></div>
      @if (actionLabel(); as label) {
        @if (actionLink(); as link) {
          <a class="action" [routerLink]="link">{{ label }}</a>
        } @else {
          <button
            class="action"
            type="button"
            [disabled]="busy()"
            [attr.aria-busy]="busy() ? 'true' : null"
            (click)="onAction()"
          >
            @if (busy()) {
              <app-spinner />
            }
            {{ label }}
          </button>
        }
      }
      @if (secondActionLabel(); as label) {
        @if (secondActionLink(); as link) {
          <a class="action" [routerLink]="link">{{ label }}</a>
        } @else {
          <button
            class="action"
            type="button"
            [disabled]="secondBusy()"
            [attr.aria-busy]="secondBusy() ? 'true' : null"
            (click)="onSecondAction()"
          >
            @if (secondBusy()) {
              <app-spinner />
            }
            {{ label }}
          </button>
        }
      }
    </div>
  `,
  styleUrl: './banner.scss',
  host: {
    '[class]': "'banner-' + variant()",
    '[class.banner-actions-centered]': 'centerActions()',
    '[attr.role]': 'announce()',
    tabindex: '-1',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Banner {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Sets the tint, the icon and the icon colour. */
  readonly variant = input.required<BannerVariant>();
  /** Replaces the variant's icon; the colour stays the variant's. */
  readonly icon = input<IconName>();
  /** The words of the action. No label, no action. */
  readonly actionLabel = input<string>();
  /** With a label: the action is a link to this path instead of a button. */
  readonly actionLink = input<string>();
  /** The button is working: a spinner, `disabled` and `aria-busy`, and taps send nothing. */
  readonly busy = input(false);
  /**
   * `status` (default) for a banner that is there when the page opens; `alert` for one the user's last action caused;
   * `null` for no role, for a banner inside a live region of its own (one live region, read once).
   */
  readonly announce = input<BannerAnnounce | null>('status');

  /**
   * Opt in: the sentence takes the whole line and the actions are centred under it (the duplicate phone banner of
   * the Customer form). Off by default, so every other banner keeps its layout.
   */
  readonly centerActions = input(false);

  /** The words of the optional second action, shown after the first. No label, no second action. */
  readonly secondActionLabel = input<string>();
  /** With a second label: the second action is a link to this path instead of a button. */
  readonly secondActionLink = input<string>();
  /** The second button is working: a spinner, `disabled` and `aria-busy`, and taps send nothing. */
  readonly secondBusy = input(false);

  /** A tap on the button action. */
  readonly action = output<void>();
  /** A tap on the second button action. */
  readonly secondAction = output<void>();

  protected readonly iconName = computed(() => this.icon() ?? VARIANT_ICONS[this.variant()]);

  /** Moves focus to the banner, for a banner the user's last action caused. */
  focus(): void {
    this.element.nativeElement.focus();
  }

  protected onAction(): void {
    if (!this.busy()) {
      this.action.emit();
    }
  }

  protected onSecondAction(): void {
    if (!this.secondBusy()) {
      this.secondAction.emit();
    }
  }
}
