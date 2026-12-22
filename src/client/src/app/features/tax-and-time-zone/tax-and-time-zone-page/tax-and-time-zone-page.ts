import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  FormField,
  FormRoot,
  TreeValidationResult,
  ValidationError,
  apply,
  form,
  readonly,
  submit,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ProviderProfileResponse, ProvidersClient } from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { openingStateOf } from '../../../shared/history/opening-state';
import { ReturnTarget, returnTargetOf } from '../../../shared/history/return-target';
import {
  DEFAULTED_TIME_ZONE_MESSAGE,
  DefaultTimeZoneNoticeService,
} from '../../../shared/time/default-time-zone-notice.service';
import { US_TIME_ZONES, matchTimeZone } from '../../../shared/time/us-time-zones';
import { Banner } from '../../../shared/ui/banner/banner';
import { BannerVariant } from '../../../shared/ui/banner/app-banner';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { errorMessages } from '../../../shared/validation/validation-messages';
import { RateInput } from '../rate-input';
import { TaxAndTimeZoneDraft, TaxAndTimeZoneService } from '../tax-and-time-zone.service';
import {
  TAX_ERROR,
  TaxAndTimeZoneModel,
  isZeroRate,
  normalizeRate,
  rateTextOf,
  taxAndTimeZoneSchema,
} from '../tax-rules';

/** The text of the "Couldn't load" banner (Design Note 1.8-T2, 4.6: the shared text of M12 slide 7). */
export const COULD_NOT_LOAD_MESSAGE = "Couldn't load. Check your signal and try again.";

/** The toast after a successful save. */
export const SAVED_MESSAGE = 'Saved.';

/** The reason under the disabled tax name at 0% (agreed with the BAs, 2026-11-16). */
export const ZERO_RATE_HINT = 'Tax name is unavailable when the tax rate is 0%.';

/**
 * The banner a failed action leaves above the cards: one at a time, replaced by the next. `reload` loads the latest
 * values (409, or a failed Reload); `resend` sends the save again.
 */
interface ActionNotice {
  readonly variant: BannerVariant;
  readonly message: string;
  readonly action: { readonly label: string; readonly run: 'reload' | 'resend' } | null;
}

/** What the form starts from: the kept draft, or the profile as loaded. */
type FormStart = TaxAndTimeZoneDraft;

/** The values the profile gives the form: the rate without extra zeros and the matched zone. */
function startOf(profile: ProviderProfileResponse): FormStart {
  const zone = matchTimeZone(profile.timeZoneId);
  return {
    values: {
      taxName: profile.taxName ?? '',
      taxRate: rateTextOf(profile.taxRate),
      timeZoneId: zone.id,
    },
    version: profile.version,
    defaulted: zone.defaulted,
  };
}

function sameValues(a: TaxAndTimeZoneModel, b: TaxAndTimeZoneModel): boolean {
  return a.taxName === b.taxName && a.taxRate === b.taxRate && a.timeZoneId === b.timeZoneId;
}

/**
 * P-23 Tax & Time zone (Design Notes 1.8-T2 and 1.8-T3): the tax name and rate and the time zone, one Save.
 * The title and Back are in the shell's screen header (the route `title`).
 *
 * The profile is read with `GET /api/providers/{id}` in the shared screen states. The form starts from the kept draft
 * (Back keeps unsaved values) or from the profile; a successful save puts the answer in place of the profile, so the
 * form and the `version` follow it.
 *
 * Opened from another screen with a return target in the router state (the new Estimate form's Go to Settings, Design
 * Note 4.3-T2 build, decision 5), the header shows its worded back ("‹ Estimate") on a row of its own, going back
 * through the history; opened from More, a link or a reload with no target, it has the tab's "‹ More" (BUG-019).
 */
@Component({
  selector: 'app-tax-and-time-zone-page',
  imports: [
    Banner,
    FieldError,
    FormField,
    FormRoot,
    RateInput,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    Spinner,
    StickyActionBar,
  ],
  templateUrl: './tax-and-time-zone-page.html',
  styleUrl: './tax-and-time-zone-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaxAndTimeZonePage {
  private readonly currentUser = inject(CurrentUserService);
  private readonly providersClient = inject(ProvidersClient);
  private readonly service = inject(TaxAndTimeZoneService);
  private readonly toast = inject(ToastService);
  private readonly timeZoneNotice = inject(DefaultTimeZoneNoticeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly header = inject(ScreenHeaderService);
  private readonly noticeBanner = viewChild<Banner>('notice');

  protected readonly zones = US_TIME_ZONES;
  protected readonly defaultedMessage = DEFAULTED_TIME_ZONE_MESSAGE;
  protected readonly zeroRateHint = ZERO_RATE_HINT;
  protected readonly taxNameHintId = 'tax-name-hint';
  protected readonly taxNameErrorId = 'tax-name-error';
  protected readonly taxRateErrorId = 'tax-rate-error';
  protected readonly timeZoneErrorId = 'time-zone-error';

  /** The profile, read once the shell knows the Provider id (`GET /api/me`), as on the Jobs page. */
  private readonly profile = this.loadProfile();

  /** `GET /api/me` is read again after Try again (it keeps its old answer, so the page tracks the retry). */
  private readonly reloadingUser = signal(false);

  protected readonly state = computed<ScreenLoadState>(() => {
    if (this.reloadingUser() || !this.currentUser.loaded()) {
      return 'loading';
    }
    if (!this.currentUser.user()?.providerId) {
      return 'error';
    }
    return screenStateOf(this.profile);
  });

  /** The profile's own values, to tell whether the form holds unsaved changes. */
  private readonly loaded = computed(() =>
    this.profile.hasValue() ? startOf(this.profile.value()) : null,
  );

  /** Where the form starts: the kept draft (read once per profile), else the profile. */
  private readonly start = computed<FormStart | null>(() => {
    const loaded = this.loaded();
    return loaded && (untracked(() => this.service.draft()) ?? loaded);
  });

  private readonly model = linkedSignal<TaxAndTimeZoneModel>(
    () => this.start()?.values ?? { taxName: '', taxRate: '', timeZoneId: '' },
  );

  protected readonly submitting = this.service.submitting;

  /**
   * Eastern is shown only by default: sign-up stored it for a browser elsewhere, or an older account has a zone outside
   * the list. The info banner, until a save or Reload replaces it.
   */
  protected readonly defaulted = computed(
    () =>
      (this.start()?.defaulted ?? false) ||
      (this.profile.hasValue() && this.timeZoneNotice.isDefault(this.profile.value().timeZoneId)),
  );

  /** The banner of the last failed Save or Reload, or null. */
  protected readonly notice = signal<ActionNotice | null>(null);

  /** True while Reload reads the latest values. */
  protected readonly reloading = signal(false);

  /** Signal Forms: the client rules, read-only while sending, and what Save does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, taxAndTimeZoneSchema);
      readonly(path, () => this.submitting());
    },
    {
      submission: {
        action: () => this.send(),
        onInvalid: () => {
          this.prepare();
          this.focusFirstError();
        },
      },
    },
  );

  /** At 0% the name shows empty and disabled; the typed name stays in the model and comes back above 0. */
  protected readonly zeroRate = computed(() => isZeroRate(this.model().taxRate));

  /** Errors show after the first Save; from then on they follow what is typed. */
  private readonly submitted = signal(false);

  protected readonly taxNameErrors = computed(() =>
    this.submitted() && !this.zeroRate() ? errorMessages(this.form.taxName().errors()) : [],
  );
  protected readonly taxRateErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.taxRate().errors()) : [],
  );
  protected readonly timeZoneErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.timeZoneId().errors()) : [],
  );

  constructor() {
    const target = this.returnTarget();
    if (target) {
      // No bell, as on the screen it returns to (layout tax_settings_from_estimate_360).
      this.header.setBell(false);
      this.header.setBack({ label: target.label, url: target.url, stacked: true });
      this.destroyRef.onDestroy(() => this.header.clear());
    }
  }

  /**
   * The return target of the navigation that opened the page. An in-app navigation (a tap, not the first navigation)
   * carries its own state only; a Back or Forward, or a reload, reads the browser entry's state (as the Job screen's
   * `openedFromHome`).
   */
  private returnTarget(): ReturnTarget | null {
    return returnTargetOf(openingStateOf(this.router, this.location));
  }

  /** Loads again what failed: `/api/me` (then the profile follows), or the profile. */
  protected retry(): void {
    if (this.currentUser.user()?.providerId) {
      this.profile.reload();
    } else {
      void this.reloadUser();
    }
  }

  /** When the rate field loses focus: the rate without extra zeros (`8.500` → `8.5`). */
  protected tidyRate(): void {
    const rate = this.form.taxRate().value;
    const tidy = normalizeRate(rate());
    if (tidy !== rate()) {
      rate.set(tidy);
    }
  }

  /**
   * Save with valid values: sends them with the `version` the form started from. Server errors for a field are
   * returned to Signal Forms, which shows them under the field until its value changes.
   */
  private async send(): Promise<TreeValidationResult> {
    this.prepare();
    const start = this.start();
    if (start === null) {
      return undefined;
    }
    const result = await this.service.save(this.model(), start.version);
    if (this.destroyRef.destroyed) {
      return undefined;
    }
    switch (result.kind) {
      case 'success':
        this.profile.set(result.profile);
        this.toast.show(SAVED_MESSAGE);
        return undefined;
      case 'fields': {
        const fields = [
          [this.form.taxName, result.taxName],
          [this.form.taxRate, result.taxRate],
          [this.form.timeZoneId, result.timeZoneId],
        ] as const;
        const errors: ValidationError.WithFieldTree[] = fields.flatMap(([fieldTree, message]) =>
          message === undefined ? [] : [{ fieldTree, kind: TAX_ERROR.server, message }],
        );
        errors[0]?.fieldTree().focusBoundControl();
        return errors;
      }
      case 'conflict':
        this.showNotice({
          variant: 'warning',
          message: result.message,
          action: { label: 'Reload', run: 'reload' },
        });
        return undefined;
      case 'form':
        this.showNotice({
          variant: 'danger',
          message: result.message,
          action: result.canRetry ? { label: 'Try again', run: 'resend' } : null,
        });
        return undefined;
      case 'busy':
        return undefined;
    }
  }

  /** The action of the banner: Reload, or Try again (sends the save again, through the same client rules). */
  protected runNoticeAction(): void {
    switch (this.notice()?.action?.run) {
      case 'reload':
        void this.reload();
        break;
      case 'resend':
        void submit(this.form);
        break;
    }
  }

  /**
   * Reload on the 409 banner (Design Note 1.8-T2, 4.6): drops the draft and replaces the typed values with the latest
   * ones and their `version`. The banner stays busy until they are there; a failed read says so with Reload again.
   */
  private async reload(): Promise<void> {
    const providerId = this.currentUser.user()?.providerId;
    if (this.reloading() || !providerId) {
      return;
    }
    this.service.drop();
    this.reloading.set(true);
    try {
      const latest = await firstValueFrom(this.providersClient.getProvider(providerId));
      if (this.destroyRef.destroyed) {
        return;
      }
      this.profile.set(latest);
      this.submitted.set(false);
      this.notice.set(null);
    } catch {
      if (!this.destroyRef.destroyed) {
        this.showNotice({
          variant: 'danger',
          message: COULD_NOT_LOAD_MESSAGE,
          action: { label: 'Reload', run: 'reload' },
        });
      }
    } finally {
      this.reloading.set(false);
    }
  }

  /** Shows the banner of a failed action in place of the last one and moves the focus to it. */
  private showNotice(notice: ActionNotice): void {
    this.notice.set(notice);
    afterNextRender(() => this.noticeBanner()?.focus(), { injector: this.injector });
  }

  /** Each Save: the rate without extra zeros, the name without spaces at the ends, and the errors from now on. */
  private prepare(): void {
    this.notice.set(null);
    this.tidyRate();
    const name = this.form.taxName().value;
    const trimmed = name().trim();
    // Only when it changes: a new value drops an unedited server error.
    if (trimmed !== name()) {
      name.set(trimmed);
    }
    this.submitted.set(true);
  }

  private focusFirstError(): void {
    const first = [this.form.taxName, this.form.taxRate, this.form.timeZoneId].find(
      (field) => field().invalid() && !(field === this.form.taxName && this.zeroRate()),
    );
    first?.().focusBoundControl();
  }

  /**
   * Creates the profile resource, after registering what keeps the draft on leaving: destroy callbacks run in the
   * order they were added, and the resource (with the form values that follow it) must still be there then.
   */
  private loadProfile() {
    this.destroyRef.onDestroy(() => this.keepDraft());
    return rxResource({
      params: () => this.currentUser.user()?.providerId || undefined,
      stream: ({ params }) => this.providersClient.getProvider(params),
    });
  }

  private async reloadUser(): Promise<void> {
    this.reloadingUser.set(true);
    try {
      await this.currentUser.reload();
    } finally {
      this.reloadingUser.set(false);
    }
  }

  /**
   * Leaving the screen (Back, another tab): unsaved values are kept with the `version` they started from; values equal
   * to the profile drop the draft. Without a loaded profile (still loading, or "Couldn't load") a kept draft stays.
   */
  private keepDraft(): void {
    const loaded = this.loaded();
    const start = this.start();
    if (loaded === null || start === null) {
      return;
    }
    const values = this.model();
    if (sameValues(values, loaded.values)) {
      this.service.drop();
    } else {
      this.service.keep({ values, version: start.version, defaulted: start.defaulted });
    }
  }
}
