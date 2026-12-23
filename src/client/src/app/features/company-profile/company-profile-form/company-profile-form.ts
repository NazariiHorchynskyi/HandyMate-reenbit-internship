import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  FieldTree,
  FormField,
  FormRoot,
  TreeValidationResult,
  ValidationError,
  apply,
  form,
  readonly,
  submit,
} from '@angular/forms/signals';
import { SAVE_NETWORK_ERROR_MESSAGE, errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode, ProviderProfileResponse } from '../../../api/generated/api-client';
import { formatPhone } from '../../../shared/formatting/phone';
import { Banner } from '../../../shared/ui/banner/banner';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { PhoneList } from '../../../shared/ui/phone-list/phone-list';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { cleanAddress, phonesToSend } from '../../../shared/validation/contact-rules';
import { cleanBusinessName } from '../../onboarding/onboarding-validators';
import { errorMessages } from '../../../shared/validation/validation-messages';
import { CompanyProfileDraftService, StagedLogo } from '../company-profile-draft.service';
import { CompanyProfileField } from '../company-profile-errors';
import {
  CompanyProfileService,
  ProfileFields,
  SaveResult,
  fieldsMatch,
} from '../company-profile.service';
import {
  COMPANY_PROFILE_ERROR,
  CompanyProfileModel,
  companyProfileSchema,
} from '../company-profile-validators';
import { DocumentPreview } from '../document-preview/document-preview';
import { LOGO_ACCEPT, LOGO_HINT, initialsOf, prepareLogo } from '../logo-image';

/** The text of the "Saved." toast. */
export const SAVED_MESSAGE = 'Saved.';

/** The banner above the cards: a conflict with Reload, or a failed save with Try again. */
interface FormBanner {
  readonly conflict: boolean;
  readonly text: string;
}

const EMPTY_MODEL: CompanyProfileModel = {
  businessName: '',
  phone1: '',
  phone2: '',
  address: '',
  email: '',
};

/** The fields of the profile `PUT`, in the order of the screen: the first one with a text gets the focus. */
const FIELD_ORDER: readonly Exclude<CompanyProfileField, 'logo'>[] = [
  'businessName',
  'phone1',
  'phone2',
  'address',
  'email',
];

/** The values a saved profile puts in the form: phones formatted, `null` as empty. */
export function modelOf(profile: ProviderProfileResponse): CompanyProfileModel {
  return {
    businessName: profile.businessName ?? '',
    phone1: formatPhone(profile.phones[0] ?? ''),
    phone2: formatPhone(profile.phones[1] ?? ''),
    address: profile.address ?? '',
    email: profile.email ?? '',
  };
}

/**
 * The Company profile form (Design Note 1.7-T2): business name, phones, address, company email and logo, each in a
 * card; Save in the sticky bar (a full-width button at the end of the column from 1024 px). It is created only with
 * the loaded `profile`.
 *
 * - The logo is staged on the screen (`prepareLogo` first) and sent with Save, after the fields.
 * - Errors show after the first Save and then follow typing; the first one takes the focus.
 * - A failed save keeps everything typed and staged. A step that worked is kept: the form takes its answer as the
 *   profile it compares with, so Try again resumes at the failed step.
 * - What is typed and staged goes to the shell's draft when the form is destroyed, and comes back for the same `version`.
 * - The form ends with the room the toast needs (`--company-profile-end-space`), so no card, button or the preview
 *   can only be reached under "Saved.".
 */
@Component({
  selector: 'app-company-profile-form',
  imports: [
    Banner,
    DocumentPreview,
    FieldError,
    FormField,
    FormRoot,
    PhoneList,
    Spinner,
    StickyActionBar,
  ],
  providers: [CompanyProfileService],
  templateUrl: './company-profile-form.html',
  styleUrl: './company-profile-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyProfileForm {
  /** The loaded profile. A new one (after Reload) rebuilds the form from it. */
  readonly profile = input.required<ProviderProfileResponse>();

  /**
   * Reload was tapped on the conflict banner: the page reads the profile again. Nothing is dropped yet: the typed
   * values, the staged logo and the draft go when the new profile arrives (a new `profile` input).
   */
  readonly reloadRequested = output<void>();

  private readonly service = inject(CompanyProfileService);
  private readonly drafts = inject(CompanyProfileDraftService);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly formMessage = viewChild<Banner>('formMessage');
  private readonly logoInput = viewChild<ElementRef<HTMLInputElement>>('logoInput');
  private readonly logoButton = viewChild<ElementRef<HTMLButtonElement>>('logoButton');
  private readonly preview = viewChild(DocumentPreview, { read: ElementRef });

  protected readonly saving = this.service.saving;

  protected readonly logoAccept = LOGO_ACCEPT;
  protected readonly logoHint = LOGO_HINT;

  protected readonly businessNameErrorId = 'company-profile-business-name-error';
  protected readonly addressErrorId = 'company-profile-address-error';
  protected readonly emailErrorId = 'company-profile-email-error';
  protected readonly logoErrorId = 'company-profile-logo-error';

  /** The last profile the server confirmed: what is compared with and what the preview shows. */
  protected readonly baseline = linkedSignal(() => this.profile());

  private readonly model = signal<CompanyProfileModel>(EMPTY_MODEL);

  /** Signal Forms: the client rules, read-only while sending, and what Save does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, companyProfileSchema);
      readonly(path, () => this.saving());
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

  /** Errors show after the first Save; from then on they follow what is typed. */
  private readonly submitted = signal(false);

  protected readonly businessNameErrors = computed(() => this.visible(this.form.businessName));
  protected readonly phone1Errors = computed(() => this.visible(this.form.phone1));
  protected readonly phone2Errors = computed(() => this.visible(this.form.phone2));
  protected readonly addressErrors = computed(() => this.visible(this.form.address));
  protected readonly emailErrors = computed(() => this.visible(this.form.email));

  /** The second phone row is shown. */
  protected readonly secondPhoneShown = signal(false);

  /** The phone rows of `<app-phone-list>` (shared with the Customer form): the first, and the second when shown. */
  protected readonly phoneLabels = ['Phone', 'Second phone'];
  protected readonly phoneFields = computed(() =>
    this.secondPhoneShown() ? [this.form.phone1, this.form.phone2] : [this.form.phone1],
  );
  protected readonly phoneErrors = computed(() =>
    this.secondPhoneShown() ? [this.phone1Errors(), this.phone2Errors()] : [this.phone1Errors()],
  );

  /** The staged logo change, sent with Save. */
  protected readonly staged = signal<StagedLogo | null>(null);
  private readonly stagedUrl = signal<string | null>(null);

  /** What is wrong with the logo: a refused file, a server text, too many uploads. Shown under the logo card. */
  protected readonly logoErrors = signal<string[]>([]);

  /** The logo the card shows: the staged file, nothing after a staged removal, else the saved logo's link. */
  protected readonly logoSrc = computed<string | undefined>(() => {
    const staged = this.staged();
    if (staged?.kind === 'file') {
      return this.stagedUrl() ?? undefined;
    }
    // The API sends null, not a missing value, when there is no logo (or no link).
    return staged?.kind === 'remove' ? undefined : (this.baseline().logoUrl ?? undefined);
  });
  protected readonly hasLogo = computed(() => this.logoSrc() !== undefined);

  /** The logo link did not open (it lasts 15 minutes): the initials show instead. */
  protected readonly logoBroken = linkedSignal<string | undefined, boolean>({
    source: this.logoSrc,
    computation: () => false,
  });
  protected readonly initials = computed(() => initialsOf(this.baseline().businessName));

  protected readonly banner = signal<FormBanner | null>(null);

  /** The preview shows after the first successful save in this visit. */
  protected readonly savedOnce = signal(false);

  private firstRun = true;

  /** Something is typed or staged that is not saved. */
  private readonly dirty = computed(() => {
    const saved = modelOf(this.baseline());
    const typed = this.model();
    return this.staged() !== null || FIELD_ORDER.some((field) => typed[field] !== saved[field]);
  });

  constructor() {
    // The first run builds the form (from the draft when there is one for this version); a new profile after Reload
    // rebuilds it.
    effect(() => {
      const profile = this.profile();
      untracked(() => {
        const draft = this.firstRun ? this.drafts.restore(profile.version) : null;
        if (!this.firstRun) {
          // A new profile after Reload: only now are the typed values and the draft given up, so a failed read loses nothing.
          this.drafts.clear();
        }
        this.firstRun = false;
        this.setModel(draft?.values ?? modelOf(profile));
        this.stage(draft?.logo ?? null);
        this.submitted.set(false);
        this.banner.set(null);
        this.logoErrors.set([]);
      });
    });

    this.destroyRef.onDestroy(() => {
      if (this.dirty()) {
        this.drafts.save({
          version: this.baseline().version,
          values: this.model(),
          logo: this.staged(),
        });
      } else {
        this.drafts.clear();
      }
      this.revokeStagedUrl();
    });
  }

  /** **Add phone**: the list focuses the new row. */
  protected addSecondPhone(): void {
    this.secondPhoneShown.set(true);
  }

  /** **Remove** on the second row: the list brings the focus to **Add phone**. */
  protected removeSecondPhone(): void {
    this.form.phone2().value.set('');
    this.secondPhoneShown.set(false);
  }

  protected chooseLogo(): void {
    this.logoInput()?.nativeElement.click();
  }

  /** A file was chosen: it is prepared (type, size, shrink) and staged, or refused with its reason. */
  protected async onLogoChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // So that the same file can be chosen again.
    input.value = '';
    if (file === undefined) {
      return;
    }

    const prepared = await prepareLogo(file);
    // A pick that finishes while Save runs is dropped: Save would clear it (or send the old one) without a word.
    if (this.destroyRef.destroyed || this.saving()) {
      return;
    }
    if (!prepared.ok) {
      this.logoErrors.set([prepared.message]);
      return;
    }
    this.logoErrors.set([]);
    this.stage({ kind: 'file', file: prepared.file });
  }

  /**
   * Remove logo: with a saved logo it stages the removal (also after a staged replacement: the user asked for no
   * logo); with none saved it drops the staged file.
   */
  protected removeLogo(): void {
    this.logoErrors.set([]);
    this.stage(this.baseline().logoUrl ? { kind: 'remove' } : null);
    afterNextRender(() => this.logoButton()?.nativeElement.focus(), { injector: this.injector });
  }

  /** Try again on the failed-save banner: Save again, which resumes at the failed step. */
  protected retry(): void {
    void submit(this.form);
  }

  /** Reload on the conflict banner: asks the page to read again; the form is rebuilt from the profile that arrives. */
  protected reloadLatest(): void {
    this.reloadRequested.emit();
  }

  /** Save: sends what changed and what is staged. Server errors for a field are shown under it by Signal Forms. */
  private async send(): Promise<TreeValidationResult> {
    this.prepare();
    const profile = this.baseline();
    const result = await this.service.save({
      profile,
      fields: this.changedFields(profile),
      logo: this.staged(),
    });
    if (this.destroyRef.destroyed) {
      return undefined;
    }
    switch (result.kind) {
      case 'saved':
        this.onSaved(result.profile);
        return undefined;
      case 'failed':
        return this.onFailed(result);
      case 'busy':
        return undefined;
    }
  }

  private onSaved(profile: ProviderProfileResponse): void {
    this.baseline.set(profile);
    this.setModel(modelOf(profile));
    this.stage(null);
    this.drafts.clear();
    this.submitted.set(false);
    this.banner.set(null);
    this.logoErrors.set([]);
    this.toast.show(SAVED_MESSAGE);

    if (!this.savedOnce()) {
      this.savedOnce.set(true);
      // After the preview is rendered: it goes above the toast and the bars (its `scroll-margin-block-end`).
      afterNextRender(() => this.preview()?.nativeElement.scrollIntoView?.({ block: 'end' }), {
        injector: this.injector,
      });
    }
  }

  private onFailed(result: Extract<SaveResult, { kind: 'failed' }>): TreeValidationResult {
    // The profile step worked and the logo step failed: the saved profile is the one to compare with from now on.
    if (result.profile !== this.baseline()) {
      this.baseline.set(result.profile);
      this.setModel(modelOf(result.profile));
    }

    const error = result.error;
    switch (error.kind) {
      case 'fields': {
        const trees: Record<Exclude<CompanyProfileField, 'logo'>, FieldTree<string>> = {
          businessName: this.form.businessName,
          phone1: this.form.phone1,
          phone2: this.form.phone2,
          address: this.form.address,
          email: this.form.email,
        };
        const errors: ValidationError.WithFieldTree[] = FIELD_ORDER.flatMap((field) =>
          (error.fields[field] ?? []).map((message) => ({
            fieldTree: trees[field],
            kind: COMPANY_PROFILE_ERROR.server,
            message,
          })),
        );
        const logo = error.fields.logo;
        if (logo !== undefined) {
          this.logoErrors.set(logo);
        }
        const first = FIELD_ORDER.find((field) => error.fields[field] !== undefined);
        if (first !== undefined) {
          trees[first]().focusBoundControl();
        } else {
          this.focusLogo();
        }
        return errors;
      }
      case 'logo':
        this.logoErrors.set([error.message]);
        this.focusLogo();
        return undefined;
      case 'conflict':
        this.showBanner({
          conflict: true,
          text: errorMessageFor(ApiProblemDetailsCode.Resource_changed_elsewhere),
        });
        return undefined;
      case 'network':
        this.showBanner({ conflict: false, text: SAVE_NETWORK_ERROR_MESSAGE });
        return undefined;
      case 'banner':
        this.showBanner({ conflict: false, text: error.message });
        return undefined;
    }
  }

  /** Each Save: cleans the values, shows the errors from now on and clears the last banner and logo text. */
  private prepare(): void {
    const clean = (field: FieldTree<string>, change: (value: string) => string) => {
      const value = field().value;
      const cleaned = change(value());
      // Only when it changes: a new value drops an unedited server error.
      if (cleaned !== value()) {
        value.set(cleaned);
      }
    };
    const trim = (value: string) => value.trim();
    clean(this.form.businessName, cleanBusinessName);
    clean(this.form.phone1, trim);
    clean(this.form.phone2, trim);
    clean(this.form.address, cleanAddress);
    clean(this.form.email, trim);

    this.submitted.set(true);
    this.banner.set(null);
    this.logoErrors.set([]);
  }

  /** The cleaned values to send when one differs from the saved profile; `null` when none does. */
  private changedFields(profile: ProviderProfileResponse): ProfileFields | null {
    const values = this.model();
    const phones = phonesToSend(values);
    const fields: ProfileFields = {
      businessName: values.businessName,
      phones,
      address: values.address === '' ? undefined : values.address,
      email: values.email === '' ? undefined : values.email,
    };
    return fieldsMatch(fields, profile) ? null : fields;
  }

  private visible(field: FieldTree<string>): string[] {
    return this.submitted() ? errorMessages(field().errors()) : [];
  }

  private setModel(model: CompanyProfileModel): void {
    this.model.set(model);
    this.secondPhoneShown.set(model.phone2 !== '');
  }

  /** Stages a logo change (`null` drops it) and keeps the object URL of a staged file. */
  private stage(logo: StagedLogo | null): void {
    this.revokeStagedUrl();
    this.staged.set(logo);
    if (logo?.kind === 'file' && typeof URL.createObjectURL === 'function') {
      this.stagedUrl.set(URL.createObjectURL(logo.file));
    }
  }

  private revokeStagedUrl(): void {
    const url = this.stagedUrl();
    if (url !== null) {
      URL.revokeObjectURL(url);
      this.stagedUrl.set(null);
    }
  }

  private showBanner(banner: FormBanner): void {
    this.banner.set(banner);
    afterNextRender(() => this.formMessage()?.focus(), { injector: this.injector });
  }

  private focusLogo(): void {
    afterNextRender(() => this.logoButton()?.nativeElement.focus(), { injector: this.injector });
  }

  private focusFirstError(): void {
    const first = [
      this.form.businessName,
      this.form.phone1,
      this.form.phone2,
      this.form.address,
      this.form.email,
    ].find((field) => field().invalid());
    first?.().focusBoundControl();
  }
}
