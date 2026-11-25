import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormField,
  FormRoot,
  TreeValidationResult,
  ValidationError,
  apply,
  form,
} from '@angular/forms/signals';
import { CreateVisitRequest } from '../../../api/generated/api-client';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { FormFooter } from '../../../shared/ui/form-footer/form-footer';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { cleanAddress } from '../../../shared/validation/contact-rules';
import { errorMessages } from '../../../shared/validation/validation-messages';
import { AddVisitSheet } from '../add-visit-sheet/add-visit-sheet';
import { ChooseCustomer, ChosenCustomer } from '../choose-customer/choose-customer';
import { CustomerRow } from '../customer-row/customer-row';
import { MAX_VISITS, VisitsPart, compareVisits } from '../visits-part/visits-part';
import {
  NEW_JOB_MESSAGES,
  NewJobModel,
  cleanDescription,
  newJobSchema,
  oneLine,
} from './new-job-validators';

/** What shows in place of the New job sheet (one sheet at a time): the form is drawn again when it closes, with every value kept. */
type Child = 'chooseCustomer' | 'addVisit';

/**
 * The New job sheet (Design Note 3.1-T2c; layouts `layouts/new-job/`; Story 3.1): a bottom sheet "New job" with the
 * parts Customer, Address, Job description and Visits, and the shared footer Cancel / Save. It opens over the live
 * screen where **Add job** was tapped, with no route: `ProviderShell` shows it (it is lazy-loaded through
 * `provider-routes.ts`) and keeps its one history entry, so this component knows nothing of the router or the layout.
 * The shell talks to it through `closed`, `navigated` and `requestClose()`.
 *
 * - **Customer** is a row: the hint "Choose customer", or the chosen Customer's name, email and phone. A tap opens
 *   `<app-choose-customer>` in place of the sheet. The page keeps every value in its signals, so the form is drawn
 *   again with them when the child closes. The first Customer chosen fills the Address with its first Address when the
 *   field is empty; a typed Address is kept, and later Customers keep what is there (typed or not).
 * - **Address** is optional, with the Customer Address rules (`shared/validation/address-rules.ts`).
 * - **Job description** is one trimmed line (a `<textarea>` so it wraps): Enter does nothing and pasted line breaks
 *   become a space. There is no limit while typing; over 100 characters shows an error on Save.
 * - **Visits** (`VisitsPart`): at least one and at most 5, kept by date and then start time. **Add visit** opens
 *   `<app-add-visit-sheet>` in place of the sheet, the same way.
 * - Save is always enabled. A bad form sends nothing, shows a message under each wrong part and focuses the first.
 *   A good form does nothing more yet: sending it comes next.
 * - Cancel, ✕, Esc and Back (`requestClose()`) close an unchanged form at once and ask "Discard changes?" on a changed
 *   one, in the footer. Back with Choose customer or Add visit open closes that sheet, as its ✕ does.
 */
@Component({
  selector: 'app-new-job-page',
  imports: [
    AddVisitSheet,
    ChooseCustomer,
    CustomerRow,
    FieldError,
    FormField,
    FormFooter,
    FormRoot,
    Sheet,
    VisitsPart,
  ],
  templateUrl: './new-job-page.html',
  styleUrl: './new-job-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewJobPage {
  /** The sheet is to go: Cancel, ✕, Esc or Discard. */
  readonly closed = output<void>();
  /** The Job is saved: the screen at this URL opens in place of the sheet's history entry. */
  readonly navigated = output<string>();

  private readonly injector = inject(Injector);

  private readonly footer = viewChild(FormFooter);
  private readonly customerRow = viewChild(CustomerRow);
  private readonly visitsPart = viewChild(VisitsPart);

  protected readonly customerErrorId = 'job-customer-error';
  protected readonly addressErrorId = 'job-address-error';
  protected readonly descriptionErrorId = 'job-description-error';
  protected readonly visitsErrorId = 'job-visits-error';

  /** What shows in place of the sheet, if anything. */
  protected readonly child = signal<Child | null>(null);

  protected readonly customer = signal<ChosenCustomer | null>(null);
  protected readonly visits = signal<readonly CreateVisitRequest[]>([]);
  /** The Address was filled from the first Customer chosen: later Customers keep what is there. */
  private addressFilled = false;

  private readonly model = signal<NewJobModel>({ address: '', description: '' });

  /** Signal Forms for the two typed fields: the client rules, and what Save does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, newJobSchema);
    },
    {
      submission: {
        action: () => this.send(),
        onInvalid: () => this.onInvalid(),
      },
    },
  );

  /** Errors show after the first Save; from then on they follow what is typed and picked. */
  private readonly submitted = signal(false);

  protected readonly customerErrors = computed(() =>
    this.submitted() && this.customer() === null ? [NEW_JOB_MESSAGES.customerRequired] : [],
  );
  protected readonly addressErrors = computed(() => this.visible(this.form.address().errors()));
  protected readonly descriptionErrors = computed(() =>
    this.visible(this.form.description().errors()),
  );
  protected readonly visitsErrors = computed(() =>
    this.submitted() && this.visits().length === 0 ? [NEW_JOB_MESSAGES.visitRequired] : [],
  );

  /** Something is typed or picked: closing asks first. */
  protected readonly dirty = computed(() => {
    const { address, description } = this.model();
    return (
      this.customer() !== null ||
      this.visits().length > 0 ||
      address.trim() !== '' ||
      description.trim() !== ''
    );
  });

  /**
   * What Back does (the shell calls it): closes Choose customer or Add visit, else asks the footer, which closes an
   * unchanged form and asks "Discard changes?" on a changed one.
   */
  requestClose(): void {
    if (this.child() !== null) {
      this.closeChild();
    } else {
      this.footer()?.requestClose();
    }
  }

  protected chooseCustomer(): void {
    this.child.set('chooseCustomer');
  }

  protected addVisit(): void {
    this.child.set('addVisit');
  }

  /** Choose customer returned a Customer: the form comes back with it. */
  protected onChosen(customer: ChosenCustomer): void {
    // A second `chosen` (a double tap) before the child is removed is ignored.
    if (this.child() !== 'chooseCustomer') {
      return;
    }
    this.customer.set(customer);
    // The first Customer fills an empty Address (a typed one is kept); later ones keep it, even when it is empty.
    if (!this.addressFilled) {
      this.addressFilled = true;
      const address = this.form.address().value;
      if (address().trim() === '') {
        address.set(customer.addresses[0]?.text ?? '');
      }
    }
    this.closeChild('customer');
  }

  /** The Add visit sheet returned a Visit: the form comes back, the Visits sorted. */
  protected onVisitAdded(visit: CreateVisitRequest): void {
    // A second `done` before the child is removed is ignored.
    if (this.child() !== 'addVisit') {
      return;
    }
    // Never past the limit.
    this.visits.update((visits) =>
      visits.length >= MAX_VISITS ? visits : [...visits, visit].sort(compareVisits),
    );
    this.closeChild('visits');
  }

  /** Choose customer or Add visit closed: the form comes back, and the focus goes to what opened it. */
  protected closeChild(focusOn: 'customer' | 'visits' | null = null): void {
    const was = this.child();
    if (was === null) {
      return;
    }
    this.child.set(null);
    const target = focusOn ?? (was === 'chooseCustomer' ? 'customer' : 'visits');
    afterNextRender(
      () => (target === 'customer' ? this.customerRow() : this.visitsPart())?.focus(),
      { injector: this.injector },
    );
  }

  /** Enter in the Job description does nothing: one line, and it never saves by accident. */
  protected blockEnter(event: Event): void {
    event.preventDefault();
  }

  /** Pasted line breaks become a space, as typing never has them. */
  protected keepOneLine(event: Event): void {
    const field = event.target as HTMLTextAreaElement;
    const line = oneLine(field.value);
    if (line !== field.value) {
      field.value = line;
      this.form.description().value.set(line);
    }
  }

  /** Save with an invalid text field: the first error, in screen order, takes the focus. */
  private onInvalid(): void {
    this.prepare();
    this.footer()?.reset();
    this.focusFirstError();
  }

  /** Each Save: cleans the values and shows the errors from now on. */
  private prepare(): void {
    const clean = (
      field: { value: { (): string; set(value: string): void } },
      change: (v: string) => string,
    ) => {
      const cleaned = change(field.value());
      // Only when it changes: a new value drops an unedited server error.
      if (cleaned !== field.value()) {
        field.value.set(cleaned);
      }
    };
    clean(this.form.address(), cleanAddress);
    clean(this.form.description(), cleanDescription);
    this.submitted.set(true);
  }

  /** The first part with an error: Customer, Address, Job description, Visits. */
  private focusFirstError(): void {
    if (this.customer() === null) {
      this.customerRow()?.focus();
    } else if (this.form.address().errors().length > 0) {
      this.form.address().focusBoundControl();
    } else if (this.form.description().errors().length > 0) {
      this.form.description().focusBoundControl();
    } else if (this.visits().length === 0) {
      this.visitsPart()?.focus();
    }
  }

  /** Save: the text fields are valid; the Customer and the Visits are checked here. */
  private send(): Promise<TreeValidationResult> {
    this.prepare();
    if (this.customer() === null || this.visits().length === 0) {
      this.footer()?.reset();
      this.focusFirstError();
    }
    // Everything is valid. Sending the Job (and opening it) is the next part: Save does nothing more here yet.
    return Promise.resolve(undefined);
  }

  private visible(errors: readonly ValidationError[]): string[] {
    return this.submitted() ? errorMessages(errors) : [];
  }
}
