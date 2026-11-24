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
  FormField,
  FormRoot,
  TreeValidationResult,
  ValidationError,
  apply,
  form,
  readonly,
  submit,
} from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { SAVE_NETWORK_ERROR_MESSAGE, errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';
import { Banner } from '../../../shared/ui/banner/banner';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { FormFooter } from '../../../shared/ui/form-footer/form-footer';
import { MoneyField } from '../../../shared/ui/money-field/money-field';
import { Checkbox } from '../../../shared/ui/checkbox/checkbox';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { errorMessages } from '../../validation/validation-messages';
import {
  CatalogItem,
  CatalogItemType,
  CreateCatalogItemRequest,
  NewCatalogItem,
  TaxStatus,
} from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import {
  ITEM_DELETE_ERROR_MESSAGE,
  ITEM_LOAD_ERROR_MESSAGE,
  ItemError,
  ItemField,
  toItemError,
} from '../item-errors';
import { ITEM_ERROR, ItemModel, cleanItemName, itemModelOf, itemSchema } from '../item-validators';

/** The banner at the top of the form: what failed, and the one action that can help. */
interface FormBanner {
  readonly variant: 'warning' | 'danger';
  readonly text: string;
  /** `reload`: Reload (a conflict); `reload-again`: Try again after Reload failed; `retry`: Try again, Save once more. */
  readonly action: 'reload' | 'reload-again' | 'retry' | null;
}

/** The fields in screen order: the first one with an error takes the focus. */
const FIELD_ORDER: readonly ItemField[] = ['name', 'unitPrice', 'type', 'taxStatus'];

/** The text under Unit price on Edit (2.4-T5a). */
export const ITEM_EDIT_HINT =
  'Changes in My Items are not transferred to estimates and invoices already created.';

/**
 * The Add new item and Edit item form (Design Notes 2.4-T5b and 2.4-T5c; layouts of 2.4-T5a): one form in the shared
 * bottom sheet with Cancel / Save. Without `item` it is Add; with `item` it is Edit, filled with the item's values.
 *
 * - Fields in order: Item name, Unit price, Type (Service / Material), Tax status (Taxable / Not taxable). Enter in
 *   Item name, Unit price and the radios does nothing, so the keyboard's Go key never saves by accident.
 * - Save is always enabled; the name is trimmed, invalid fields show their errors in place of the helper text and the
 *   first one takes the focus. Add sends `create`, Edit sends `update` with the `version` the form last saw. No toast.
 * - One request at a time: Save shows a spinner, the fields are read-only, and nothing closes.
 * - Cancel, ✕, Esc and Back (`requestClose()`) close an unchanged form at once and ask "Discard changes?" on a changed
 *   one in the footer's confirm dialog (`FormFooter`, Design Note 2.4-T7); the scrim does nothing then. While the
 *   dialog shows, it takes Esc and its own scrim as Keep editing, and Back (`requestClose()` again) is Keep editing.
 * - No connection or a server error shows "Couldn't save…" with Try again (the same request); a `409` shows Reload,
 *   which reads the item again; a `404` on Edit emits `gone`. What was typed stays.
 * - **Delete item** (Edit only) emits `deleteRequested`; the page asks "Delete …?" and sends the delete. When it fails
 *   the page sets `deleteFailed` and the same danger banner shows at the top with **Try again** (`deleteRetried`), in
 *   place of a save banner (Design Note 2.4-T6c).
 * - **Save to My Items** (`saveChoice`, the Item picker only; Design Note 2.5-T2c): a checkbox under Tax status,
 *   checked when the form opens and read-only while saving. It is not part of what is typed, so unchecking it alone is
 *   no change. Checked, Save sends `create` as above; unchecked, Save sends nothing and emits `entered` with the item.
 */
@Component({
  selector: 'app-item-form',
  imports: [Banner, Checkbox, FieldError, FormField, FormFooter, FormRoot, MoneyField, Sheet],
  templateUrl: './item-form.html',
  styleUrl: './item-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemForm {
  /** The item to edit; none is Add. A new one rebuilds the form. */
  readonly item = input<CatalogItem>();
  /** Add only: shows **Save to My Items** (the Item picker). My Items leaves it off. */
  readonly saveChoice = input(false);

  /** The item was saved: the server's answer. The page closes the form and puts the item into the list. */
  readonly saved = output<CatalogItem>();
  /** With `saveChoice` and the box unchecked: Save sent nothing, and this is the valid item as typed (name trimmed). */
  readonly entered = output<NewCatalogItem>();
  /** The form is to close: Cancel, ✕, Esc or Back with nothing to lose, or Discard. */
  readonly closed = output<void>();
  /** Edit only: the item no longer exists (`404`). The page closes the form and loads the list again. */
  readonly gone = output<void>();
  /** Edit only: **Delete item** was tapped; the page owns the delete flow and its confirm dialog (2.4-T6c). */
  readonly deleteRequested = output<void>();
  /** The delete the page sent for this item failed: the danger banner "Couldn't save…" with Try again shows at the top. */
  readonly deleteFailed = input(false);
  /** Try again of that banner is on its way: a spinner on it, and **Delete item** waits. */
  readonly deleteRetrying = input(false);
  /** **Try again** of the delete banner: the page sends the same delete once more. */
  readonly deleteRetried = output<void>();

  private readonly service = inject(CatalogItemService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly formMessage = viewChild<Banner>('formMessage');
  private readonly deleteMessage = viewChild<Banner>('deleteMessage');
  protected readonly deleteErrorText = ITEM_DELETE_ERROR_MESSAGE;
  private readonly footer = viewChild(FormFooter);

  /** Save is on its way. */
  protected readonly saving = signal(false);
  /** Reload is on its way. */
  private readonly loading = signal(false);
  /** Save or Reload is on its way: nothing else can be sent, and nothing closes. */
  protected readonly busy = computed(() => this.saving() || this.loading());
  /** **Save to My Items** is checked (only shown with `saveChoice`). Not in the model, so it is never a change. */
  protected readonly saveToMyItems = signal(true);

  protected readonly heading = computed(() => (this.item() ? 'Edit item' : 'Add new item'));
  protected readonly editHint = ITEM_EDIT_HINT;

  protected readonly typeOptions = [
    { value: CatalogItemType.Service, label: 'Service' },
    { value: CatalogItemType.Material, label: 'Material' },
  ];
  protected readonly taxStatusOptions = [
    { value: TaxStatus.Taxable, label: 'Taxable' },
    { value: TaxStatus.NotTaxable, label: 'Not taxable' },
  ];

  /** The last item the server confirmed (none for Add): what is compared with and what Save updates. */
  private readonly baseline = signal<CatalogItem | undefined>(undefined);
  private readonly model = signal<ItemModel>(itemModelOf(undefined));

  /** Signal Forms: the client rules, read-only while sending, and what Save does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, itemSchema);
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

  protected readonly nameErrors = computed(() => this.visible(this.form.name().errors()));
  protected readonly priceErrors = computed(() => this.visible(this.form.unitPrice().errors()));
  protected readonly typeErrors = computed(() => this.visible(this.form.type().errors()));
  protected readonly taxStatusErrors = computed(() => this.visible(this.form.taxStatus().errors()));

  /** Add: the helper under Unit price, gone while an error shows. Edit: the hint, always. */
  protected readonly priceHintId = computed(() => {
    if (this.item()) {
      return 'item-price-hint';
    }
    return this.priceErrors().length > 0 ? undefined : 'item-price-helper';
  });

  protected readonly banner = signal<FormBanner | null>(null);
  protected readonly bannerActionLabel = computed(() => {
    switch (this.banner()?.action) {
      case 'reload':
        return 'Reload';
      case 'reload-again':
      case 'retry':
        return 'Try again';
      default:
        return undefined;
    }
  });

  /** Something is typed or picked that is not saved; spaces around the name are no change (Save trims them). */
  protected readonly dirty = computed(() => {
    const model = this.model();
    return (
      JSON.stringify({ ...model, name: cleanItemName(model.name) }) !==
      JSON.stringify(itemModelOf(this.baseline()))
    );
  });

  /** Try again was on its way at the last run of the effect below. */
  private wasRetrying = false;

  constructor() {
    // The first run builds the form; a new item rebuilds it.
    effect(() => {
      const item = this.item();
      untracked(() => this.rebuild(item));
    });
    // A failed delete replaces a save banner (one banner at a time) and takes the focus, as every failure banner does.
    effect(() => {
      if (this.deleteFailed()) {
        untracked(() => {
          this.banner.set(null);
          afterNextRender(() => this.deleteMessage()?.focus(), { injector: this.injector });
        });
      }
    });
    // Try again failed once more: the banner stays as it was, so it takes the focus again (the first effect does not run).
    effect(() => {
      const retrying = this.deleteRetrying();
      untracked(() => {
        if (this.wasRetrying && !retrying && this.deleteFailed()) {
          afterNextRender(() => this.deleteMessage()?.focus(), { injector: this.injector });
        }
        this.wasRetrying = retrying;
      });
    });
  }

  /** What Esc does: close, or ask first when something would be lost; nothing while a request is on its way. Back uses it. */
  requestClose(): void {
    this.footer()?.requestClose();
  }

  /** Enter in Item name, Unit price and the radios does nothing (approved in 2.4-T5b): it never saves by accident. */
  protected blockEnter(event: Event): void {
    event.preventDefault();
  }

  protected pickType(value: CatalogItemType): void {
    this.form.type().value.set(value);
  }

  protected pickTaxStatus(value: TaxStatus): void {
    this.form.taxStatus().value.set(value);
  }

  /** The action of the top banner: Reload on the conflict, Try again on a failed Reload (Reload) or a failed save (Save). */
  protected runBannerAction(): void {
    const action = this.banner()?.action;
    if (action === 'reload' || action === 'reload-again') {
      void this.reload();
    } else {
      void submit(this.form);
    }
  }

  /**
   * Reload on the conflict banner: reads the item again. Nothing typed is dropped until the answer arrives; then the
   * form is rebuilt from it, with the new `version`. A failed read keeps what is typed and shows Try again.
   */
  private async reload(): Promise<void> {
    const id = this.baseline()?.id;
    if (id === undefined || this.busy()) {
      return;
    }
    this.loading.set(true);
    try {
      const item = await firstValueFrom(this.service.get(id));
      if (!this.destroyRef.destroyed) {
        this.rebuild(item);
      }
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      if (toItemError(error).kind === 'notFound') {
        this.gone.emit();
      } else {
        this.showBanner({
          variant: 'danger',
          text: ITEM_LOAD_ERROR_MESSAGE,
          action: 'reload-again',
        });
      }
    } finally {
      this.loading.set(false);
    }
  }

  /** Save: sends what is typed. Server errors for a field are shown under it by Signal Forms. */
  private async send(): Promise<TreeValidationResult> {
    if (this.busy()) {
      return undefined;
    }
    this.prepare();
    if (this.saveChoice() && !this.saveToMyItems()) {
      // A one-time item: nothing to send, so nothing can fail.
      this.entered.emit(this.typedItem());
      return undefined;
    }
    const body = this.request();
    const baseline = this.baseline();
    this.saving.set(true);
    try {
      const item = await firstValueFrom(
        baseline === undefined
          ? this.service.create(body)
          : this.service.update(baseline.id, { ...body, version: baseline.version }),
      );
      if (this.destroyRef.destroyed) {
        return undefined;
      }
      // From now on this is an edit of what the server confirmed, so a second Save is an update, never a second item.
      this.rebuild(item);
      this.saved.emit(item);
      return undefined;
    } catch (error) {
      return this.destroyRef.destroyed ? undefined : this.onFailed(toItemError(error));
    } finally {
      this.saving.set(false);
    }
  }

  private onFailed(error: ItemError): TreeValidationResult {
    switch (error.kind) {
      case 'fields': {
        const errors: ValidationError.WithFieldTree[] = error.errors.map(({ field, message }) => ({
          fieldTree: this.form[field] as ValidationError.WithFieldTree['fieldTree'],
          kind: ITEM_ERROR.server,
          message,
        }));
        // The first on screen, whatever order the server sent them in. After the render: the radios are disabled until
        // the answer is handled.
        const sent = error.errors.map(({ field }) => field);
        const first = FIELD_ORDER.find((field) => sent.includes(field));
        if (first !== undefined) {
          afterNextRender(() => this.focusField(first), { injector: this.injector });
        }
        return errors;
      }
      case 'conflict':
        if (this.baseline() === undefined) {
          // Add has no version to reload: the server never answers a create with `409`, so this is unexpected.
          this.showBanner({ variant: 'danger', text: errorMessageFor(undefined), action: 'retry' });
          return undefined;
        }
        this.showBanner({
          variant: 'warning',
          text: errorMessageFor(ApiProblemDetailsCode.Resource_changed_elsewhere),
          action: 'reload',
        });
        return undefined;
      case 'notFound':
        if (this.baseline() !== undefined) {
          this.gone.emit();
        } else {
          this.showBanner({
            variant: 'danger',
            text: errorMessageFor(ApiProblemDetailsCode.Resource_not_found),
            action: null,
          });
        }
        return undefined;
      case 'network':
        this.showBanner({ variant: 'danger', text: SAVE_NETWORK_ERROR_MESSAGE, action: 'retry' });
        return undefined;
      case 'banner':
        this.showBanner({ variant: 'danger', text: error.message, action: 'retry' });
        return undefined;
    }
  }

  /** Each Save: trims the name, shows the errors from now on and clears the last banner. */
  private prepare(): void {
    const name = this.form.name().value;
    const cleaned = cleanItemName(name());
    // Only when it changes: a new value drops an unedited server error.
    if (cleaned !== name()) {
      name.set(cleaned);
    }
    this.submitted.set(true);
    this.banner.set(null);
  }

  /** The values to send; the schema has made sure none is missing. */
  private request(): CreateCatalogItemRequest {
    const model = this.model();
    return {
      name: cleanItemName(model.name),
      unitPrice: model.unitPrice ?? undefined,
      type: model.type ?? undefined,
      taxStatus: model.taxStatus ?? undefined,
    };
  }

  /** The valid item as typed, for `entered`; the schema has made sure none is missing. */
  private typedItem(): NewCatalogItem {
    const { name, unitPrice, type, taxStatus } = this.model();
    return {
      name: cleanItemName(name),
      unitPrice: unitPrice as number,
      type: type as CatalogItemType,
      taxStatus: taxStatus as TaxStatus,
    };
  }

  /**
   * Builds the form from an item (or an empty one): what was typed, the banner and the question are given up. The
   * question is reset here too, as an answer can arrive before the footer has seen the form busy.
   */
  private rebuild(item: CatalogItem | undefined): void {
    this.baseline.set(item);
    this.model.set(itemModelOf(item));
    this.submitted.set(false);
    this.banner.set(null);
    this.footer()?.reset();
  }

  private visible(errors: readonly ValidationError[]): string[] {
    return this.submitted() ? errorMessages(errors) : [];
  }

  private showBanner(banner: FormBanner): void {
    this.banner.set(banner);
    afterNextRender(() => this.formMessage()?.focus(), { injector: this.injector });
  }

  /** The first field with an error, in screen order. */
  private focusFirstError(): void {
    const first = FIELD_ORDER.find((field) => this.form[field]().errors().length > 0);
    if (first !== undefined) {
      this.focusField(first);
    }
  }

  /** The input of a field; for Type and Tax status the picked radio, else the first one. */
  private focusField(field: ItemField): void {
    if (field === 'name' || field === 'unitPrice') {
      this.form[field]().focusBoundControl();
      return;
    }
    const name = field === 'type' ? 'item-type' : 'item-tax-status';
    const radios = [...this.host.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];
    (radios.find((radio) => radio.checked) ?? radios[0])?.focus();
  }
}
