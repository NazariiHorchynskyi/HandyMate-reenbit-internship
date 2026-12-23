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
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { FormFooter } from '../../../shared/ui/form-footer/form-footer';
import { LockLine } from '../../../shared/ui/lock-line/lock-line';
import { PhoneList, cutPastedCountryCode } from '../../../shared/ui/phone-list/phone-list';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import {
  cleanAddress,
  cleanName,
  normalizePhone,
  phonesToSend,
} from '../../../shared/validation/contact-rules';
import { errorMessages } from '../../../shared/validation/validation-messages';
import { CustomerError, CustomerFieldError } from '../customer-errors';
import {
  ARCHIVE_CUSTOMER_LABEL,
  ARCHIVE_EXPLANATION,
  ARCHIVE_UNSAVED_WARNING,
  CUSTOMER_LOAD_ERROR_MESSAGE,
  DELETE_ARCHIVED_CUSTOMER_MESSAGE,
  DELETE_CUSTOMER_ERROR_MESSAGE,
  DELETE_CUSTOMER_EXPLANATION,
  archiveQuestion,
  deleteCustomerQuestion,
  duplicatePhoneMessage,
} from '../customer-messages';
import {
  ADDRESS_LABELS,
  AddressLabel,
  CUSTOMER_ERROR,
  CUSTOMER_MAX_ADDRESSES,
  CUSTOMER_MAX_PHONES,
  CUSTOMER_NOTES_COUNTER_FROM,
  CUSTOMER_NOTES_MAX_LENGTH,
  CustomerModel,
  addressIsEmpty,
  customerSchema,
  emptyCustomerModel,
  phoneForForm,
} from '../customer-validators';
import { CustomerService, SaveResult } from '../customer.service';
import { customerUrlOf } from '../customer-urls';
import { CustomerActions } from './customer-actions';
import {
  CreateCustomerRequest,
  CustomerAddressLabel,
  CustomerAddressRequest,
  CustomerResponse,
} from '../../../api/generated/api-client';

/** The text of the "Saved." toast. */
export const SAVED_MESSAGE = 'Saved.';

/** The banner at the top of the form: what failed, and the one action that can help. */
interface FormBanner {
  readonly variant: 'warning' | 'danger';
  readonly text: string;
  /**
   * `reload`: Reload (a conflict); `reload-again`: Try again after Reload failed; `retry`: Try again, Save once more;
   * `archive`: Try again, Archive once more; `delete`: Try again, Delete once more.
   */
  readonly action: 'reload' | 'reload-again' | 'retry' | 'archive' | 'delete' | null;
}

/** The amber banner under Phone: another Customer has one of the numbers. */
interface FoundDuplicate {
  readonly id: string;
  readonly name: string;
  /** The phones as they were when the server answered: a different list clears the banner. */
  readonly phones: string;
}

/** A form row of a list as sent to the server, and the row it came from (empty rows are not sent). */
interface SentRows {
  readonly phones: readonly number[];
  readonly addresses: readonly number[];
}

/** The values a saved Customer puts in the form: phones formatted, `null` as empty, at least one row of each list. */
export function modelOf(customer: CustomerResponse | undefined): CustomerModel {
  if (customer === undefined) {
    return emptyCustomerModel();
  }
  const empty = emptyCustomerModel();
  return {
    name: customer.name,
    email: customer.email,
    phones: customer.phones.length > 0 ? customer.phones.map(phoneForForm) : empty.phones,
    addresses:
      customer.addresses.length > 0
        ? customer.addresses.map((address) => ({
            text: address.text,
            label: ADDRESS_LABELS.includes(address.label as AddressLabel)
              ? (address.label as AddressLabel)
              : 'Home',
            otherLabel: address.otherLabel ?? '',
          }))
        : empty.addresses,
    onSiteName: customer.onSiteContactName ?? '',
    onSitePhone: phoneForForm(customer.onSiteContactPhone),
    notes: customer.privateNotes ?? '',
  };
}

/** The model without the phone rows and Address blocks that are empty: a blank row added by a tap is no change. */
function withoutEmptyRows(model: CustomerModel): CustomerModel {
  return {
    ...model,
    phones: model.phones.filter((phone) => phone.trim().length > 0),
    addresses: model.addresses.filter((address) => !addressIsEmpty(address)),
  };
}

const NUMBER_FORMAT = new Intl.NumberFormat('en-US');

/**
 * The Customer form (Design Note 2.1-T3, drawn in 2.1-T1): New, or Edit with the loaded `customer`, in a bottom
 * `<app-sheet>` with Cancel and Save in the footer.
 *
 * - Errors show after the first Save and then follow typing; the first one takes the focus. Empty phone and Address
 *   rows are ignored, and the Notes stay typeable past 1,000 (the counter shows from 900).
 * - One request at a time: Save shows a spinner and the fields are read-only. A failed save keeps everything typed.
 * - A phone another Customer of the Provider has gives the amber banner under Phone with **Open existing customer**
 *   (or **Choose {name}** with `chooseDuplicate`) and **Save anyway** (the same save with `saveAnyway: true`). A
 *   changed phone clears it.
 * - Cancel, Esc and ✕ with changes ask "Discard changes?" in the footer's confirm dialog (`FormFooter`, Design
 *   Note 2.4-T7); the scrim does nothing then. While the dialog shows, it takes Esc and its own scrim as Keep editing.
 * - `saved` carries the answer of the server after the toast (none with `savedToast` off); `closed` asks the host to
 *   take the sheet away.
 * - Edit only: **Archive customer** at the end of the body asks in a confirm dialog (Design Note 2.3-T3), then sends
 *   the archive (one request at a time, the fields read-only). `archived` carries the answer and the form stays busy:
 *   the host leaves the card. A failure closes the dialog, keeps what was typed and shows the top banner; Try again
 *   on it repeats the archive.
 * - Edit only: **Delete customer** above it, only while the Customer can be deleted (Design Note 2.3-T6), asks and sends
 *   in the same way; `deleted` follows a success and the form stays busy. When the Customer has a Job meanwhile, the
 *   button goes at once, the amber banner says why, and the Customer is read again for the host (`reread`); the form
 *   takes only `canBeDeleted` from it, so what was typed stays. When the Customer was archived meanwhile, the delete is
 *   refused the same way and the banner's text becomes that once the read says so.
 * - Edit only: a Save, Archive, Delete or Reload that finds the Customer gone (`404`) emits `gone` and the form stays
 *   busy: the host takes it away and says so on the card.
 *
 * Nothing typed (names, emails, phones, Addresses, notes) is logged.
 */
@Component({
  selector: 'app-customer-form',
  imports: [
    Banner,
    ConfirmDialog,
    CustomerActions,
    FieldError,
    FormField,
    FormFooter,
    FormRoot,
    LockLine,
    PhoneList,
    Sheet,
  ],
  providers: [CustomerService],
  templateUrl: './customer-form.html',
  styleUrl: './customer-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerForm {
  /** The loaded Customer for Edit; none is New. A new one (after Reload, or a refreshed card) rebuilds the form. */
  readonly customer = input<CustomerResponse>();
  /**
   * The "Saved." toast after Save. Choose customer turns it off: the chosen Customer on the New Job form shows that it
   * was saved (BA decision, 25 Nov 2026).
   */
  readonly savedToast = input(true);
  /**
   * Choose customer (3.2-T2c): the duplicate banner's first action is **Choose {name}**, which emits `duplicateChosen`,
   * instead of the link **Open existing customer**.
   */
  readonly chooseDuplicate = input(false);

  /** The Customer was saved (after the toast): New opens the card, Edit refreshes it. */
  readonly saved = output<CustomerResponse>();
  /** The sheet is to close: Cancel with nothing to lose, Discard, or ✕ and Esc with nothing to lose. */
  readonly closed = output<void>();
  /** Edit only: the Customer was archived; the answer of the server. Anything typed and not saved is dropped. */
  readonly archived = output<CustomerResponse>();
  /** Edit only: the Customer was deleted. Anything typed and not saved is dropped. */
  readonly deleted = output<void>();
  /** Edit only: a request found the Customer gone (`404`). Anything typed and not saved is dropped. */
  readonly gone = output<void>();
  /** Edit only: the Customer as read again after a refused delete or by Reload. The form stays open. */
  readonly reread = output<CustomerResponse>();
  /** With `chooseDuplicate`: **Choose {name}** was tapped; the Customer the server named. What was typed is dropped. */
  readonly duplicateChosen = output<{ readonly id: string; readonly name: string }>();

  private readonly service = inject(CustomerService);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly formMessage = viewChild<Banner>('formMessage');
  private readonly duplicateMessage = viewChild<Banner>('duplicateMessage');
  private readonly footer = viewChild(FormFooter);
  private readonly addAddressButton = viewChild<ElementRef<HTMLButtonElement>>('addAddressButton');
  private readonly actions = viewChild(CustomerActions);

  /** Archive is on its way (and stays so after it succeeded, until the host takes the form away). */
  protected readonly archiving = signal(false);
  /** Delete is on its way (and stays so after it succeeded, until the host takes the form away). */
  protected readonly deleting = signal(false);
  /** The Customer is gone: the form stays locked until the host takes it away. */
  private readonly leaving = signal(false);
  /** Save is on its way (Archive and Delete go through the same one-request rule, but are not a Save). */
  protected readonly saving = computed(
    () => this.service.saving() && !this.archiving() && !this.deleting(),
  );
  /** Save, Archive, Delete or Reload is on its way: nothing else can be sent. */
  protected readonly busy = computed(
    () =>
      this.service.saving() ||
      this.service.loading() ||
      this.archiving() ||
      this.deleting() ||
      this.leaving(),
  );

  protected readonly heading = computed(() => (this.customer() ? 'Edit customer' : 'New customer'));

  protected readonly archiveLabel = ARCHIVE_CUSTOMER_LABEL;
  /** The dialog's sentence; with unsaved changes it also says they will be lost. */
  protected readonly archiveText = computed(() =>
    this.dirty() ? `${ARCHIVE_EXPLANATION} ${ARCHIVE_UNSAVED_WARNING}` : ARCHIVE_EXPLANATION,
  );
  /** The dialog names the Customer as saved, not as typed. */
  protected readonly archiveHeading = computed(() => archiveQuestion(this.baseline()?.name ?? ''));
  /** The confirm dialog "Archive Linda Carter?" is open. */
  protected readonly confirmingArchive = signal(false);

  protected readonly deleteText = DELETE_CUSTOMER_EXPLANATION;
  /** The dialog names the Customer as saved, not as typed. */
  protected readonly deleteHeading = computed(() =>
    deleteCustomerQuestion(this.baseline()?.name ?? ''),
  );
  /** **Delete customer** shows: what the server last said, or no longer once it refused a delete. */
  protected readonly deletable = signal(false);
  /** The confirm dialog "Delete Linda Carter?" is open. */
  protected readonly confirmingDelete = signal(false);

  protected readonly addressLabels = ADDRESS_LABELS;
  protected readonly maxPhones = CUSTOMER_MAX_PHONES;
  protected readonly maxAddresses = CUSTOMER_MAX_ADDRESSES;
  protected readonly phoneLabels = ['Phone', 'Second phone', 'Third phone'];

  protected readonly nameErrorId = 'customer-name-error';
  protected readonly emailErrorId = 'customer-email-error';
  protected readonly onSiteNameErrorId = 'customer-on-site-name-error';
  protected readonly onSitePhoneErrorId = 'customer-on-site-phone-error';
  protected readonly notesErrorId = 'customer-notes-error';
  protected readonly notesLockId = 'customer-notes-lock';
  protected readonly notesCounterId = 'customer-notes-counter';

  /** The last Customer the server confirmed (none for a new one): what is compared with and what Save updates. */
  private readonly baseline = signal<CustomerResponse | undefined>(undefined);

  private readonly model = signal<CustomerModel>(emptyCustomerModel());

  /** Signal Forms: the client rules, read-only while sending, and what Save does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, customerSchema);
      readonly(path, () => this.busy());
    },
    {
      submission: {
        action: () => this.send(),
        onInvalid: () => {
          this.prepare();
          this.footer()?.reset();
          this.focusFirstError();
        },
      },
    },
  );

  /** Errors show after the first Save; from then on they follow what is typed. */
  private readonly submitted = signal(false);

  protected readonly nameErrors = computed(() => this.visible(this.form.name));
  protected readonly emailErrors = computed(() => this.visible(this.form.email));
  protected readonly onSiteNameErrors = computed(() => this.visible(this.form.onSiteName));
  protected readonly onSitePhoneErrors = computed(() => this.visible(this.form.onSitePhone));
  protected readonly notesErrors = computed(() => this.visible(this.form.notes));

  protected readonly phoneFields = computed(() =>
    this.model().phones.map((_, index) => this.form.phones[index]),
  );
  protected readonly phoneErrors = computed(() =>
    this.phoneFields().map((field) => this.visible(field)),
  );

  /** The notes counter: "912 / 1,000" from 900 characters. */
  protected readonly notesCounter = computed(() => {
    // `string.length` of the trimmed text, as the error and the server count, so the counter never disagrees.
    const length = this.model().notes.trim().length;
    return length >= CUSTOMER_NOTES_COUNTER_FROM
      ? `${NUMBER_FORMAT.format(length)} / ${NUMBER_FORMAT.format(CUSTOMER_NOTES_MAX_LENGTH)}`
      : null;
  });
  /** The lock line, the counter and the errors all describe the field, in that order. */
  protected readonly notesDescribedBy = computed(() =>
    [
      this.notesLockId,
      ...(this.notesCounter() !== null ? [this.notesCounterId] : []),
      ...(this.notesErrors().length > 0 ? [this.notesErrorId] : []),
    ].join(' '),
  );
  protected readonly notesOver = computed(
    () => this.model().notes.trim().length > CUSTOMER_NOTES_MAX_LENGTH,
  );

  protected readonly banner = signal<FormBanner | null>(null);
  protected readonly bannerActionLabel = computed(() => {
    switch (this.banner()?.action) {
      case 'reload':
        return 'Reload';
      case 'reload-again':
      case 'retry':
      case 'archive':
      case 'delete':
        return 'Try again';
      default:
        return undefined;
    }
  });

  private readonly foundDuplicate = signal<FoundDuplicate | null>(null);

  /** The phones as the server compares them: digits, empty rows left out, so retyping a number changes nothing. */
  private readonly phonesKey = computed(() =>
    this.model()
      .phones.map((phone) => phone.trim())
      .filter((phone) => phone.length > 0)
      .map((phone) => normalizePhone(phone) ?? phone)
      .join('|'),
  );

  /** The phones for which **Save anyway** was tapped: while they stay as they are, every save carries the flag. */
  private readonly confirmedAnyway = signal<string | null>(null);

  /** The duplicate banner: shown while the phones are the ones the server matched. */
  protected readonly duplicate = computed(() => {
    const found = this.foundDuplicate();
    return found !== null && found.phones === this.phonesKey() ? found : null;
  });
  protected readonly duplicateText = computed(() =>
    duplicatePhoneMessage(this.duplicate()?.name ?? ''),
  );
  protected readonly duplicateLink = computed(() =>
    this.chooseDuplicate() ? undefined : customerUrlOf(this.duplicate()?.id ?? ''),
  );
  protected readonly duplicateActionLabel = computed(() =>
    this.chooseDuplicate() ? `Choose ${this.duplicate()?.name ?? ''}` : 'Open existing customer',
  );

  /** Something is typed that is not saved. */
  protected readonly dirty = computed(
    () =>
      JSON.stringify(withoutEmptyRows(this.model())) !==
      JSON.stringify(withoutEmptyRows(this.startModel())),
  );

  constructor() {
    // The first run builds the form; a new Customer (a refreshed card) rebuilds it.
    effect(() => {
      const customer = this.customer();
      untracked(() => this.rebuild(customer));
    });

    // A changed phone clears the duplicate warning and the Save anyway flag for good: typing the old number back
    // needs a new Save to warn again, and never sends the flag by itself.
    effect(() => {
      const key = this.phonesKey();
      untracked(() => {
        if (this.foundDuplicate()?.phones !== key) {
          this.foundDuplicate.set(null);
        }
        const confirmed = this.confirmedAnyway();
        if (confirmed !== null && confirmed !== key) {
          this.confirmedAnyway.set(null);
        }
      });
    });
  }

  protected setLabel(index: number, label: AddressLabel): void {
    this.form.addresses[index].label().value.set(label);
    if (label === 'Other') {
      afterNextRender(() => this.form.addresses[index].otherLabel().focusBoundControl(), {
        injector: this.injector,
      });
    }
  }

  protected addPhone(): void {
    this.model.update((model) => ({ ...model, phones: [...model.phones, ''] }));
  }

  protected removePhone(index: number): void {
    this.model.update((model) => ({
      ...model,
      phones: model.phones.filter((_, row) => row !== index),
    }));
  }

  protected addAddress(): void {
    this.model.update((model) => ({
      ...model,
      addresses: [...model.addresses, { text: '', label: 'Home', otherLabel: '' }],
    }));
    const index = this.model().addresses.length - 1;
    afterNextRender(() => this.form.addresses[index].text().focusBoundControl(), {
      injector: this.injector,
    });
  }

  protected removeAddress(index: number): void {
    this.model.update((model) => ({
      ...model,
      addresses: model.addresses.filter((_, row) => row !== index),
    }));
    afterNextRender(() => this.addAddressButton()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  /** The errors under a field, once the first Save was tapped. */
  protected errorsOf(field: FieldTree<string>): string[] {
    return this.visible(field);
  }

  protected onPhonePaste(event: ClipboardEvent): void {
    cutPastedCountryCode(event);
  }

  /**
   * The action of the top banner: Reload on the conflict, Try again on a failed save (Save), a failed Reload (Reload),
   * a failed archive (Archive) or a failed delete (Delete), the last two with no second question: the Provider has
   * already confirmed it.
   */
  protected runBannerAction(): void {
    const action = this.banner()?.action;
    if (action === 'reload' || action === 'reload-again') {
      void this.reload();
    } else if (action === 'archive') {
      void this.archive();
    } else if (action === 'delete') {
      void this.delete();
    } else {
      void submit(this.form);
    }
  }

  /** **Archive customer**: asks first. */
  protected askArchive(): void {
    if (this.busy()) {
      return;
    }
    this.footer()?.reset();
    this.confirmingArchive.set(true);
  }

  /**
   * **Keep it**, Esc or the scrim: the dialog closes and nothing is lost. The focus goes back to Archive customer here,
   * not only through the dialog: a browser that does not focus a tapped button (Safari) gives the dialog no opener.
   */
  protected keepCustomer(): void {
    this.confirmingArchive.set(false);
    afterNextRender(() => this.actions()?.focusArchive(), { injector: this.injector });
  }

  /** **Archive customer** in the dialog. */
  protected confirmArchive(): void {
    this.banner.set(null);
    void this.archive();
  }

  /**
   * Sends the archive. Success hands the answer to the host and stays busy (the host leaves the card); a failure closes
   * the dialog and shows the top banner, keeping everything typed.
   */
  private async archive(): Promise<void> {
    const id = this.baseline()?.id;
    if (id === undefined || this.busy()) {
      return;
    }
    this.archiving.set(true);
    // As in `delete`.
    this.foundDuplicate.set(null);
    const result = await this.service.archive(id);
    if (this.destroyRef.destroyed) {
      return;
    }
    if (result.kind === 'saved') {
      this.archived.emit(result.customer);
      return;
    }
    this.archiving.set(false);
    if (result.kind === 'failed') {
      this.confirmingArchive.set(false);
      this.onArchiveFailed(result.error);
    }
  }

  /** A failed archive: Reload on a lost race, the gone card on a `404`, else Try again (which archives again). */
  private onArchiveFailed(error: CustomerError): void {
    switch (error.kind) {
      case 'conflict':
        this.showBanner({
          variant: 'warning',
          text: errorMessageFor(ApiProblemDetailsCode.Resource_changed_elsewhere),
          action: 'reload',
        });
        return;
      case 'notFound':
        this.leaveGone();
        return;
      case 'network':
        this.showBanner({ variant: 'danger', text: SAVE_NETWORK_ERROR_MESSAGE, action: 'archive' });
        return;
      case 'banner':
        this.showBanner({ variant: 'danger', text: error.message, action: 'archive' });
        return;
      default:
        this.showBanner({ variant: 'danger', text: errorMessageFor(undefined), action: 'archive' });
    }
  }

  /** **Delete customer**: asks first. */
  protected askDelete(): void {
    if (this.busy()) {
      return;
    }
    this.footer()?.reset();
    this.confirmingDelete.set(true);
  }

  /**
   * **Keep**, Esc or the scrim of the delete dialog: nothing is lost, and the focus goes back to Delete customer (as
   * in `keepCustomer`). The banner of a delete that failed before goes with its Try again: the Customer is kept now.
   */
  protected keepFromDelete(): void {
    this.confirmingDelete.set(false);
    if (this.banner()?.action === 'delete') {
      this.banner.set(null);
    }
    afterNextRender(() => this.actions()?.focusDelete(), { injector: this.injector });
  }

  /** **Delete** in the dialog. */
  protected confirmDelete(): void {
    this.banner.set(null);
    void this.delete();
  }

  /**
   * Sends the delete. Success tells the host and stays busy (the host leaves the card); a failure closes the dialog and
   * shows the top banner, keeping everything typed.
   */
  private async delete(): Promise<void> {
    const id = this.baseline()?.id;
    if (id === undefined || this.busy()) {
      return;
    }
    this.deleting.set(true);
    // A retry from the top banner has no dialog over the form, and the duplicate banner under Phone would stay live: its
    // link leaves the card. The next Save names the Customer again.
    this.foundDuplicate.set(null);
    const result = await this.service.delete(id);
    if (this.destroyRef.destroyed) {
      return;
    }
    if (result.kind === 'deleted') {
      this.deleted.emit();
      return;
    }
    this.deleting.set(false);
    if (result.kind === 'failed') {
      this.confirmingDelete.set(false);
      this.onDeleteFailed(id, result.error);
    }
  }

  /** A failed delete: the gone card on a `404`, no Delete any more on a refusal (a Job or archived), else Try again. */
  private onDeleteFailed(id: string, error: CustomerError): void {
    switch (error.kind) {
      case 'notFound':
        this.leaveGone();
        return;
      case 'cannotBeDeleted':
        this.deletable.set(false);
        this.showBanner({
          variant: 'warning',
          text: errorMessageFor(ApiProblemDetailsCode.Customer_cannot_be_deleted),
          action: null,
        });
        void this.readAfterRefusal(id);
        return;
      case 'network':
        this.showBanner({
          variant: 'danger',
          text: DELETE_CUSTOMER_ERROR_MESSAGE,
          action: 'delete',
        });
        return;
      case 'banner':
        this.showBanner({ variant: 'danger', text: error.message, action: 'delete' });
        return;
      default:
        this.showBanner({ variant: 'danger', text: errorMessageFor(undefined), action: 'delete' });
    }
  }

  /**
   * The Customer again after a refused delete, for the host. The form takes only `canBeDeleted` from it: when the Job is
   * gone again, Delete customer comes back, and Try again in place of the banner that says why not. For an archived
   * Customer that banner says so instead of naming a Job. A failed read changes nothing here, and the host still learns
   * that this Customer cannot be deleted.
   */
  private async readAfterRefusal(id: string): Promise<void> {
    const result = await this.service.load(id);
    if (this.destroyRef.destroyed) {
      return;
    }
    if (result.kind === 'loaded') {
      this.deletable.set(result.customer.canBeDeleted);
      this.reread.emit(result.customer);
      if (result.customer.archivedAt) {
        this.showBanner({
          variant: 'warning',
          text: DELETE_ARCHIVED_CUSTOMER_MESSAGE,
          action: null,
        });
      } else if (result.customer.canBeDeleted) {
        this.showBanner({
          variant: 'danger',
          text: DELETE_CUSTOMER_ERROR_MESSAGE,
          action: 'delete',
        });
      }
    } else if (result.kind === 'failed' && result.error.kind === 'notFound') {
      this.leaveGone();
    } else {
      const known = this.baseline();
      if (known !== undefined) {
        this.reread.emit({ ...known, canBeDeleted: false });
      }
    }
  }

  /** The Customer is gone: the host takes the form away, with what was typed, and says so on the card. */
  private leaveGone(): void {
    this.leaving.set(true);
    this.gone.emit();
  }

  /** **Choose {name}** (with `chooseDuplicate`): hands the existing Customer to the host. */
  protected chooseExisting(): void {
    const duplicate = this.duplicate();
    if (duplicate !== null && !this.busy()) {
      this.duplicateChosen.emit({ id: duplicate.id, name: duplicate.name });
    }
  }

  /**
   * With `chooseDuplicate`: the Customer the duplicate banner names is gone (the host read it and the API answered
   * `404 resource.not_found`, as when it was deleted on another device). The banner and the Save anyway flag go, so the
   * next Save is that of a new Customer; what was typed stays. The focus goes to Save, as the banner's button went with
   * it. A banner that names another Customer by now stays.
   */
  forgetDuplicate(id: string): void {
    if (this.foundDuplicate()?.id !== id) {
      return;
    }
    this.foundDuplicate.set(null);
    this.confirmedAnyway.set(null);
    afterNextRender(
      () =>
        this.host
          .querySelector<HTMLButtonElement>('app-form-footer button[type="submit"]')
          ?.focus(),
      { injector: this.injector },
    );
  }

  /** **Save anyway**: the same save, with the flag, for these phones. */
  protected saveAnyway(): void {
    this.confirmedAnyway.set(this.phonesKey());
    void submit(this.form);
  }

  /**
   * Reload on the conflict banner: reads the Customer again. Nothing typed is dropped until the answer arrives; then
   * the form is rebuilt from it. A failed read keeps what is typed and shows Try again; a `404` gives the gone card.
   */
  private async reload(): Promise<void> {
    const id = this.baseline()?.id;
    if (id === undefined) {
      return;
    }
    const result = await this.service.load(id);
    if (this.destroyRef.destroyed) {
      return;
    }
    switch (result.kind) {
      case 'loaded':
        this.rebuild(result.customer);
        // Newer than what a refused delete read before it.
        this.reread.emit(result.customer);
        return;
      case 'failed':
        if (result.error.kind === 'notFound') {
          this.leaveGone();
          return;
        }
        this.showBanner({
          variant: 'danger',
          text: CUSTOMER_LOAD_ERROR_MESSAGE,
          action: 'reload-again',
        });
        return;
      case 'busy':
        return;
    }
  }

  /** Save: sends what is typed. Server errors for a field are shown under it by Signal Forms. */
  private async send(): Promise<TreeValidationResult> {
    this.prepare();
    const { body, rows } = this.request();
    const baseline = this.baseline();
    const result: SaveResult =
      baseline === undefined
        ? await this.service.create(body)
        : await this.service.update(baseline.id, { ...body, version: baseline.version });
    if (this.destroyRef.destroyed) {
      return undefined;
    }
    switch (result.kind) {
      case 'saved':
        this.onSaved(result.customer);
        return undefined;
      case 'failed':
        return this.onFailed(result.error, rows);
      case 'busy':
        return undefined;
    }
  }

  private onSaved(customer: CustomerResponse): void {
    // From now on this is an edit of what the server confirmed, so a second Save is a `PUT` and never a second Customer.
    this.rebuild(customer);
    if (this.savedToast()) {
      this.toast.show(SAVED_MESSAGE);
    }
    this.saved.emit(customer);
  }

  private onFailed(error: CustomerError, rows: SentRows): TreeValidationResult {
    switch (error.kind) {
      case 'fields': {
        const errors = this.fieldErrors(error.errors, rows);
        if (errors.length === 0) {
          this.showBanner({
            variant: 'danger',
            text: errorMessageFor(ApiProblemDetailsCode.Validation_failed),
            action: null,
          });
          return undefined;
        }
        errors[0].fieldTree().focusBoundControl();
        return errors;
      }
      case 'duplicate':
        this.foundDuplicate.set({ id: error.id, name: error.name, phones: this.phonesKey() });
        afterNextRender(() => this.duplicateMessage()?.focus(), { injector: this.injector });
        return undefined;
      case 'conflict':
        this.showBanner({
          variant: 'warning',
          text: errorMessageFor(ApiProblemDetailsCode.Resource_changed_elsewhere),
          action: 'reload',
        });
        return undefined;
      case 'notFound':
        this.leaveGone();
        return undefined;
      case 'network':
        this.showBanner({ variant: 'danger', text: SAVE_NETWORK_ERROR_MESSAGE, action: 'retry' });
        return undefined;
      case 'banner':
        this.showBanner({ variant: 'danger', text: error.message, action: 'retry' });
        return undefined;
      case 'cannotBeDeleted':
        // An answer to a delete only, never to a save.
        this.showBanner({ variant: 'danger', text: errorMessageFor(undefined), action: 'retry' });
        return undefined;
    }
  }

  /** The texts of a `400` under their fields; an index is the row that was sent, so it is mapped back to its form row. */
  private fieldErrors(
    errors: readonly CustomerFieldError[],
    rows: SentRows,
  ): ValidationError.WithFieldTree[] {
    const resolved: ValidationError.WithFieldTree[] = [];
    for (const { target, message } of errors) {
      const tree = this.treeOf(target, rows);
      if (tree !== undefined) {
        resolved.push({ fieldTree: tree, kind: CUSTOMER_ERROR.server, message });
      }
    }
    return resolved;
  }

  private treeOf(
    target: CustomerFieldError['target'],
    rows: SentRows,
  ): FieldTree<string> | undefined {
    switch (target.field) {
      case 'name':
        return this.form.name;
      case 'email':
        return this.form.email;
      case 'onSiteName':
        return this.form.onSiteName;
      case 'onSitePhone':
        return this.form.onSitePhone;
      case 'notes':
        return this.form.notes;
      case 'phone':
        return this.form.phones[rows.phones[target.index] ?? target.index];
      case 'address':
        return this.form.addresses[rows.addresses[target.index] ?? target.index]?.text;
      case 'otherLabel':
        return this.form.addresses[rows.addresses[target.index] ?? target.index]?.otherLabel;
    }
  }

  /** Each Save: cleans the values, shows the errors from now on and clears the last banner. */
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

    clean(this.form.name, cleanName);
    clean(this.form.email, trim);
    for (const phone of this.phoneFields()) {
      clean(phone, trim);
    }
    this.model().addresses.forEach((_, index) => {
      clean(this.form.addresses[index].text, cleanAddress);
      clean(this.form.addresses[index].otherLabel, cleanAddress);
    });
    clean(this.form.onSiteName, cleanName);
    clean(this.form.onSitePhone, trim);
    clean(this.form.notes, trim);

    this.submitted.set(true);
    this.banner.set(null);
  }

  /** The cleaned values to send (empty ones left out), and which form row each phone and Address came from. */
  private request(): { body: CreateCustomerRequest; rows: SentRows } {
    const model = this.model();

    const phones: string[] = [];
    const phoneRows: number[] = [];
    model.phones.forEach((phone, row) => {
      const [digits] = phonesToSend([phone]);
      if (digits !== undefined) {
        phones.push(digits);
        phoneRows.push(row);
      }
    });

    const addresses: CustomerAddressRequest[] = [];
    const addressRows: number[] = [];
    model.addresses.forEach((address, row) => {
      if (!addressIsEmpty(address)) {
        addresses.push({
          text: cleanAddress(address.text),
          label: CustomerAddressLabel[address.label],
          otherLabel: address.label === 'Other' ? cleanAddress(address.otherLabel) : undefined,
        });
        addressRows.push(row);
      }
    });

    const onSiteName = cleanName(model.onSiteName);
    const onSitePhone = phonesToSend([model.onSitePhone])[0];
    const notes = model.notes.trim();

    return {
      body: {
        name: cleanName(model.name),
        email: model.email.trim(),
        phones,
        addresses,
        onSiteContactName: onSiteName === '' ? undefined : onSiteName,
        onSiteContactPhone: onSitePhone,
        privateNotes: notes === '' ? undefined : notes,
        saveAnyway: this.confirmedAnyway() === this.phonesKey() ? true : undefined,
      },
      rows: { phones: phoneRows, addresses: addressRows },
    };
  }

  /** Builds the form from a Customer (or an empty one): the typed values, banners and the duplicate warning are given up. */
  private rebuild(customer: CustomerResponse | undefined): void {
    this.baseline.set(customer);
    this.model.set(this.startModel());
    this.submitted.set(false);
    this.banner.set(null);
    // Also here: an answer can arrive before the footer has seen the form busy.
    this.footer()?.reset();
    this.confirmingArchive.set(false);
    this.confirmingDelete.set(false);
    this.deletable.set(customer?.canBeDeleted ?? false);
    this.foundDuplicate.set(null);
    this.confirmedAnyway.set(null);
  }

  /** What the form starts from: the saved Customer, or an empty new one. */
  private startModel(): CustomerModel {
    const customer = this.baseline();
    return customer ? modelOf(customer) : emptyCustomerModel();
  }

  private visible(field: FieldTree<string>): string[] {
    return this.submitted() ? errorMessages(field().errors()) : [];
  }

  private showBanner(banner: FormBanner): void {
    this.banner.set(banner);
    afterNextRender(() => this.formMessage()?.focus(), { injector: this.injector });
  }

  /** The first field with an error, in screen order (the model's order is the screen's). */
  private focusFirstError(): void {
    this.form().errorSummary()[0]?.fieldTree().focusBoundControl();
  }
}
