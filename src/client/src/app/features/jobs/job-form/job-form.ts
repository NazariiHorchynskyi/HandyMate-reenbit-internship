import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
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
  readonly,
  submit,
} from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { SAVE_NETWORK_ERROR_MESSAGE, errorMessageFor } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  CreateJobRequest,
  CreateVisitRequest,
  JobResponse,
  UpdateJobRequest,
} from '../../../api/generated/api-client';
import { BannerVariant } from '../../../shared/ui/banner/app-banner';
import { Banner } from '../../../shared/ui/banner/banner';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { FormFooter } from '../../../shared/ui/form-footer/form-footer';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { cleanAddress } from '../../../shared/validation/contact-rules';
import { errorMessages } from '../../../shared/validation/validation-messages';
import { ChooseCustomer, ChosenCustomer } from '../choose-customer/choose-customer';
import { CustomerRow } from '../customer-row/customer-row';
import { JobService } from '../job.service';
import { cleanOneLine, oneLine } from '../one-line-text';
import { provideVisitNow } from '../../../shared/time/visit-now';
import { requestOf, visitViewOf } from '../visit-rules';
import { VisitSheet } from '../visit-sheet/visit-sheet';
import { VisitView } from '../visit-view';
import { MAX_VISITS, VisitsPart, compareVisits } from '../visits-part/visits-part';
import { JOB_FIELDS, JobError, JobField, JobFieldError, toJobError } from './job-errors';
import {
  JOB_FORM_ERROR,
  JOB_FORM_MESSAGES,
  JobFormModel,
  jobFormSchema,
} from './job-form-validators';

/**
 * What shows in place of the Job form in New job (one sheet at a time; Edit job has neither): Choose customer or the
 * Visit sheet (New visit, Edit visit or view only). The form is drawn again when it closes, with every value kept.
 */
type Child = 'chooseCustomer' | 'visit';

/**
 * The last failure of Save, shown in the banner: danger, with Try again only when sending the same request can help;
 * warning with Reload when the Job was changed on another device (Edit job).
 */
interface Failure {
  readonly message: string;
  readonly variant: Extract<BannerVariant, 'danger' | 'warning'>;
  readonly action: 'retry' | 'reload' | null;
}

/** What the two text fields start with: the Job's values in Edit job, empty in New job. */
function startOf(job: JobResponse | undefined): JobFormModel {
  return { address: job?.address ?? '', description: job?.description ?? '' };
}

/** Two sets of values are the same once cleaned as Save cleans them. */
function sameValues(a: JobFormModel, b: JobFormModel): boolean {
  return (
    cleanAddress(a.address) === cleanAddress(b.address) &&
    cleanOneLine(a.description) === cleanOneLine(b.description)
  );
}

/**
 * The New job sheet (Design Note 3.1-T2c; layouts `layouts/new-job/`; Story 3.1): a bottom sheet "New job" with the
 * parts Customer, Address, Job description and Visits, and the shared footer Cancel / Save. It opens over the live
 * screen where **Add job** was tapped, with no route: `ProviderShell` shows it (it is lazy-loaded through
 * `provider-routes.ts`) and keeps its one history entry, so this component knows nothing of the router or the layout.
 * The shell talks to it through `closed`, `navigated` and `requestClose()`.
 *
 * - **Customer** is a row: the hint "Choose customer", or the chosen Customer's name, email and phone. A tap opens
 *   `<app-choose-customer>` in place of the sheet. The page keeps every value in its signals, so the form is drawn
 *   again with them when the child closes. Each Customer chosen, the first one or a different one, replaces the Address
 *   with its first Address, or clears it when it has none, also over an Address typed by hand (BUG-008; Story 3.1, BA
 *   decision, 30 Nov 2026). Choosing the Customer that is already there keeps an Address that is there and fills an
 *   empty one (design note of BUG-008, waiting for the BA to confirm).
 * - **Address** is optional, with the Customer Address rules (`shared/validation/address-rules.ts`).
 * - **Job description** is one trimmed line (a `<textarea>` so it wraps): Enter does nothing and pasted line breaks
 *   become a space. There is no limit while typing; over 100 characters shows an error on Save.
 * - **Visits** (`VisitsPart`): at least one and at most 5, kept by date and then start time. **Add visit** opens
 *   `<app-visit-sheet>` (New visit) in place of the sheet, the same way, and a tap on a card opens it for that Visit
 *   as Edit visit (`unsaved`: nothing is saved yet, so a Visit that is over stays fixable). Its Save adds the Visit or puts it in place, its Delete removes
 *   it (only when there is more than one); nothing is sent until the Job is saved, and no toast shows. "Now" for the
 *   Visits is the Provider's time zone (`provideVisitNow()`).
 * - Save is always enabled. A bad form sends nothing, shows a message under each wrong part and focuses the first.
 *   A good one calls `JobService.create` once (a double tap sends once), then emits `navigated` with `/jobs/{id}`;
 *   no toast.
 * - A failed Save keeps every value (`toJobError` tells the answers apart): a `400` with errors of the parts shows each
 *   text under its part, with the focus on the first; `job.customer_not_found` (the Customer was deleted meanwhile,
 *   Design Note 2.3-T6) clears the Customer only and opens Choose customer, which reads the list again and says why in
 *   its banner, and closed without a choice the form asks "Choose a customer."; no connection or a server error shows "Couldn't save…" with **Try again** (the same
 *   request); any other code (`visit.*`, `429`) shows the text of its code in the banner, with no Try again. A
 *   `409` or a `404`, which only Edit job gets, shows "Something went wrong…" in the banner, with no action.
 * - Cancel, ✕, Esc and Back (`requestClose()`) close an unchanged form at once and ask "Discard changes?" on a changed
 *   one, in the footer. Back with Choose customer or the Visit sheet open closes that sheet, as its ✕ does (the Visit
 *   sheet asks "Discard changes?" first after changes).
 *
 * **Edit job** (Design Note 3.6-T2, decisions A1 and B1; `layouts/job-edit/edit_job*`; Story 3.6): with `job` set, the
 * title is "Edit job", Address and Job description start with the Job's values, and the Customer and Visits parts are
 * hidden. The Job page renders it over the Job screen and keeps its history entry. Save checks the same rules; values
 * equal to the Job's (once cleaned) send nothing and emit `closed`, changed ones send `JobService.update` once with the
 * Job's `version` and emit `saved` with the returned Job; no toast. A failure keeps what was typed: no signal or a
 * server error shows "Couldn't save…" with **Try again**; a `409` the amber banner with **Reload**, which emits
 * `reloadRequested`; a locked Job (`job.locked`, `job.completed_locked` on `id`) or a `404` emits `reloadRequested`
 * at once, with no banner; field codes show under their field. `navigated` is New job's only.
 */
@Component({
  selector: 'app-job-form',
  imports: [
    Banner,
    ChooseCustomer,
    CustomerRow,
    FieldError,
    FormField,
    FormFooter,
    FormRoot,
    Sheet,
    VisitSheet,
    VisitsPart,
  ],
  providers: [provideVisitNow()],
  templateUrl: './job-form.html',
  styleUrl: './job-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobForm {
  /** The Job to edit: the sheet is "Edit job". Left out, it is "New job". */
  readonly job = input<JobResponse>();
  /** Edit job saved the Job: the page shows the returned Job and closes the sheet. */
  readonly saved = output<JobResponse>();
  /** Edit job: the Job changed elsewhere, is locked or is gone; the page reads it again and closes the sheet. */
  readonly reloadRequested = output<void>();
  /** The sheet is to go: Cancel, ✕, Esc or Discard. */
  readonly closed = output<void>();
  /** The Job is saved: the screen at this URL opens in place of the sheet's history entry. */
  readonly navigated = output<string>();

  private readonly service = inject(JobService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly footer = viewChild(FormFooter);
  private readonly customerRow = viewChild(CustomerRow);
  private readonly visitsPart = viewChild(VisitsPart);
  private readonly visitSheet = viewChild(VisitSheet);
  private readonly banner = viewChild(Banner);

  protected readonly customerErrorId = 'job-customer-error';
  protected readonly addressErrorId = 'job-address-error';
  protected readonly descriptionErrorId = 'job-description-error';
  protected readonly visitsErrorId = 'job-visits-error';

  /** Edit job: the sheet edits `job`, with no Customer or Visits part. */
  protected readonly editing = computed(() => this.job() !== undefined);
  protected readonly heading = computed(() => (this.editing() ? 'Edit job' : 'New job'));
  protected readonly conflictText = errorMessageFor(
    ApiProblemDetailsCode.Resource_changed_elsewhere,
  );

  /** What shows in place of the sheet, if anything. */
  protected readonly child = signal<Child | null>(null);
  /** Why Choose customer opened by itself: the chosen Customer is gone. It goes when that screen closes. */
  protected readonly chooseNotice = signal<string | null>(null);

  protected readonly customer = signal<ChosenCustomer | null>(null);
  protected readonly visits = signal<readonly CreateVisitRequest[]>([]);
  /** The index in `visits` of the Visit open in the Visit sheet; `null` for New visit. */
  private readonly editedIndex = signal<number | null>(null);
  /** The Visit open in the Visit sheet; `null` for New visit. */
  protected readonly editedVisit = computed(() => {
    const index = this.editedIndex();
    const visit = index === null ? undefined : this.visits()[index];
    return visit === undefined ? null : visitViewOf(visit);
  });
  /** The form's other Visits for the overlap warning of the Visit sheet: every Visit but the one open in it. */
  protected readonly otherVisits = computed(() => {
    const index = this.editedIndex();
    return this.visits()
      .filter((_, i) => i !== index)
      .map(visitViewOf);
  });
  /** Delete visit shows: never on the only Visit. */
  protected readonly canDeleteVisit = computed(() => this.visits().length > 1);
  /**
   * Every Visit is view only (a Completed or Canceled Job, Story 3.5): never on a new Job. The Visits part hides Add
   * visit with it, and the Visit sheet shows every Visit view only.
   */
  protected readonly visitsReadOnly = false;
  /** Save is on its way (and stays so once the Job is saved: the sheet is about to go). */
  protected readonly saving = signal(false);
  /** Set at once by `send`, before the signal is rendered, so a double tap on Save sends once. */
  private sending = false;
  /** The last Save failed in a way that is not a part's error: the danger banner shows. */
  protected readonly failure = signal<Failure | null>(null);
  /** What the server said of the Customer and of the Visits (the typed fields keep theirs in Signal Forms). */
  private readonly serverCustomerErrors = signal<readonly string[]>([]);
  private readonly serverVisitsErrors = signal<readonly string[]>([]);

  /** The values the fields start with; Edit job compares with them. */
  private readonly startModel = computed(() => startOf(this.job()));
  /** What is typed; it starts again from the Job when the page gives another one. */
  private readonly model = linkedSignal<JobFormModel>(() => this.startModel());

  /** Signal Forms for the two typed fields: the client rules, read-only while sending, and what Save does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, jobFormSchema);
      readonly(path, () => this.saving());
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

  protected readonly customerErrors = computed(() => {
    if (this.serverCustomerErrors().length > 0) {
      return this.serverCustomerErrors();
    }
    return this.submitted() && this.customer() === null ? [JOB_FORM_MESSAGES.customerRequired] : [];
  });
  protected readonly addressErrors = computed(() => this.visible(this.form.address().errors()));
  protected readonly descriptionErrors = computed(() =>
    this.visible(this.form.description().errors()),
  );
  protected readonly visitsErrors = computed(() => {
    if (this.serverVisitsErrors().length > 0) {
      return this.serverVisitsErrors();
    }
    return this.submitted() && this.visits().length === 0 ? [JOB_FORM_MESSAGES.visitRequired] : [];
  });

  /** Something is typed or picked (Edit job: the values differ from the Job's): closing asks first. */
  protected readonly dirty = computed(() => {
    if (this.editing()) {
      return !sameValues(this.model(), this.startModel());
    }
    const { address, description } = this.model();
    return (
      this.customer() !== null ||
      this.visits().length > 0 ||
      address.trim() !== '' ||
      description.trim() !== ''
    );
  });

  /**
   * What Back does (the shell calls it): closes Choose customer; on the Visit sheet does what its ✕ does; else asks the
   * footer, which closes an unchanged form and asks "Discard changes?" on a changed one.
   */
  requestClose(): void {
    switch (this.child()) {
      case 'chooseCustomer':
        this.closeChild();
        break;
      case 'visit': {
        // Its ✕ (Discard first after changes); with no sheet rendered, the form simply comes back.
        const sheet = this.visitSheet();
        if (sheet) {
          sheet.requestClose();
        } else {
          this.closeChild();
        }
        break;
      }
      default:
        this.footer()?.requestClose();
    }
  }

  protected chooseCustomer(): void {
    // Not while Save is on its way: the form must stay drawn until the answer.
    if (this.saving()) {
      return;
    }
    this.child.set('chooseCustomer');
  }

  protected addVisit(): void {
    if (this.saving()) {
      return;
    }
    this.editedIndex.set(null);
    this.child.set('visit');
  }

  /** A Visit card was tapped: the Visit sheet opens for the Visit at `index` in `visits`. */
  protected openVisit(index: number): void {
    if (this.saving() || this.visits()[index] === undefined) {
      return;
    }
    this.editedIndex.set(index);
    this.child.set('visit');
  }

  /** Choose customer returned a Customer: the form comes back with it. */
  protected onChosen(customer: ChosenCustomer): void {
    // A second `chosen` (a double tap) before the child is removed is ignored.
    if (this.child() !== 'chooseCustomer') {
      return;
    }
    const changed = this.customer()?.id !== customer.id;
    this.customer.set(customer);
    // What the server said is about the Customer that was there.
    this.serverCustomerErrors.set([]);
    // A new Customer replaces the Address with its first one, or clears it; the same Customer again keeps an Address
    // that is there and fills an empty one.
    const address = this.form.address().value;
    if (changed || address().trim() === '') {
      address.set(customer.addresses[0]?.text ?? '');
    }
    this.closeChild('customer');
  }

  /**
   * The Visit sheet saved a Visit: New visit adds it, Edit visit puts it in place; the form comes back with the Visits
   * sorted, "Add at least one visit." gone, and no toast.
   */
  protected onVisitSaved(visit: VisitView): void {
    // A second `saved` before the child is removed is ignored.
    if (this.child() !== 'visit') {
      return;
    }
    const index = this.editedIndex();
    const request = requestOf(visit);
    this.visits.update((visits) => {
      if (index === null) {
        // Never past the limit.
        return visits.length >= MAX_VISITS ? visits : [...visits, request].sort(compareVisits);
      }
      return visits.map((old, i) => (i === index ? request : old)).sort(compareVisits);
    });
    this.serverVisitsErrors.set([]);
    // Edit visit: back to the saved Visit's card, at its new place in the sorted list. Add visit: back to Add visit.
    this.closeChild('visits', index === null ? null : this.visits().indexOf(request));
  }

  /** Delete in "Delete this visit?": the Visit goes from the list (never the only one), and the form comes back. */
  protected onVisitDeleted(): void {
    const index = this.editedIndex();
    if (this.child() !== 'visit' || index === null) {
      return;
    }
    this.visits.update((visits) =>
      visits.length > 1 ? visits.filter((_, i) => i !== index) : visits,
    );
    this.serverVisitsErrors.set([]);
    this.closeChild('visits', null);
  }

  /**
   * Choose customer or the Visit sheet closed: the form comes back, and the focus goes to what opened it (the card of
   * the Visit at `visitIndex` in `visits` for Edit visit; Add visit, or the first card when it is hidden, otherwise).
   */
  protected closeChild(
    focusOn: 'customer' | 'visits' | null = null,
    visitIndex: number | null = this.editedIndex(),
  ): void {
    const was = this.child();
    if (was === null) {
      return;
    }
    this.child.set(null);
    this.chooseNotice.set(null);
    this.editedIndex.set(null);
    const target = focusOn ?? (was === 'chooseCustomer' ? 'customer' : 'visits');
    afterNextRender(
      () =>
        target === 'customer'
          ? this.customerRow()?.focus()
          : this.visitsPart()?.focus(visitIndex ?? undefined),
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

  /** The action of the failure banner: Try again saves once more, Reload asks the page to read the Job. */
  protected onBannerAction(): void {
    const action = this.failure()?.action;
    if (action === 'retry') {
      void submit(this.form);
    } else if (action === 'reload' && !this.saving()) {
      this.reloadRequested.emit();
    }
  }

  /** Save with an invalid text field: the first error, in screen order, takes the focus. */
  private onInvalid(): void {
    this.prepare();
    this.footer()?.reset();
    this.focusFirstError();
  }

  /** Each Save: cleans the values, shows the errors from now on and clears the last failure. */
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
    clean(this.form.description(), cleanOneLine);
    this.submitted.set(true);
    this.failure.set(null);
  }

  /** The first part with an error: Customer, Address, Job description, Visits (Edit job has the two fields only). */
  private focusFirstError(): void {
    const editing = this.editing();
    if (!editing && this.customer() === null) {
      this.customerRow()?.focus();
    } else if (this.form.address().errors().length > 0) {
      this.form.address().focusBoundControl();
    } else if (this.form.description().errors().length > 0) {
      this.form.description().focusBoundControl();
    } else if (!editing && this.visits().length === 0) {
      this.visitsPart()?.focus();
    }
  }

  /** Save: the text fields are valid; the Customer and the Visits are checked here. */
  private async send(): Promise<TreeValidationResult> {
    if (this.sending) {
      return undefined;
    }
    this.prepare();
    const job = this.job();
    if (job !== undefined) {
      return this.sendEdit(job);
    }
    const customer = this.customer();
    if (customer === null || this.visits().length === 0) {
      this.footer()?.reset();
      this.focusFirstError();
      return undefined;
    }
    // What the server said last time is out of date only once a request goes out again.
    this.serverCustomerErrors.set([]);
    this.serverVisitsErrors.set([]);
    this.sending = true;
    this.saving.set(true);
    try {
      const job = await firstValueFrom(this.service.create(this.request(customer)));
      if (!this.destroyRef.destroyed) {
        // The sheet goes now: Save stays busy until it does, so nothing is sent twice.
        this.navigated.emit(`/jobs/${job.id}`);
      }
    } catch (error) {
      // Any failure keeps every value; what it shows depends on the answer.
      this.sending = false;
      this.saving.set(false);
      return this.destroyRef.destroyed ? undefined : this.onFailed(toJobError(error));
    }
    return undefined;
  }

  /**
   * Save of Edit job: the values the Job already has send nothing and close the sheet (the server would raise the
   * `version` for nothing); changed ones are sent once with the Job's `version`.
   */
  private async sendEdit(job: JobResponse): Promise<TreeValidationResult> {
    if (sameValues(this.model(), startOf(job))) {
      this.footer()?.reset();
      this.closed.emit();
      return undefined;
    }
    this.sending = true;
    this.saving.set(true);
    try {
      const saved = await firstValueFrom(this.service.update(job.id, this.updateRequest(job)));
      if (!this.destroyRef.destroyed) {
        // The page closes the sheet now: Save stays busy until it does, so nothing is sent twice.
        this.saved.emit(saved);
      }
    } catch (error) {
      this.sending = false;
      this.saving.set(false);
      return this.destroyRef.destroyed ? undefined : this.onFailed(toJobError(error));
    }
    return undefined;
  }

  /** Shows a failed Save where `toJobError` says: under the parts, or in the banner, or asks for a new read. */
  private onFailed(error: JobError): TreeValidationResult {
    switch (error.kind) {
      case 'fields':
        return this.showFieldErrors(error.errors);
      case 'network':
        this.showFailure({
          message: SAVE_NETWORK_ERROR_MESSAGE,
          variant: 'danger',
          action: 'retry',
        });
        return undefined;
      case 'banner':
        this.showFailure({ message: error.message, variant: 'danger', action: null });
        return undefined;
      case 'customerGone':
        // Choose customer takes the place of the form; the Customer there is gone, everything else stays.
        this.customer.set(null);
        this.chooseNotice.set(errorMessageFor(ApiProblemDetailsCode.Job_customer_not_found));
        this.child.set('chooseCustomer');
        return undefined;
      case 'conflict':
      case 'reload':
        if (this.job() === undefined) {
          // A create never gets these, and nothing listens to `reloadRequested` there: the plain banner.
          this.showFailure({
            message: errorMessageFor(undefined),
            variant: 'danger',
            action: null,
          });
        } else if (error.kind === 'conflict') {
          this.showFailure({ message: this.conflictText, variant: 'warning', action: 'reload' });
        } else {
          this.reloadRequested.emit();
        }
        return undefined;
    }
  }

  private showFailure(failure: Failure): void {
    this.failure.set(failure);
    afterNextRender(() => this.banner()?.focus(), { injector: this.injector });
  }

  /**
   * Puts each text under its part and focuses the first part on screen, whatever order the server sent them in. The
   * typed fields get theirs from Signal Forms (they go when the field is edited), the Customer and the Visits from
   * signals (the Customer's goes when a Customer is chosen).
   */
  private showFieldErrors(errors: readonly JobFieldError[]): TreeValidationResult {
    const textsOf = (field: JobField) =>
      errors.filter((error) => error.field === field).map((error) => error.message);
    this.serverCustomerErrors.set(textsOf('customerId'));
    this.serverVisitsErrors.set(textsOf('visits'));

    const first = JOB_FIELDS.find((field) => errors.some((error) => error.field === field));
    if (first !== undefined) {
      afterNextRender(() => this.focusField(first), { injector: this.injector });
    }

    const typed: ValidationError.WithFieldTree[] = [];
    for (const { field, message } of errors) {
      if (field === 'address' || field === 'description') {
        typed.push({ fieldTree: this.form[field], kind: JOB_FORM_ERROR.server, message });
      }
    }
    return typed;
  }

  private focusField(field: JobField): void {
    switch (field) {
      case 'customerId':
        this.customerRow()?.focus();
        break;
      case 'address':
        this.form.address().focusBoundControl();
        break;
      case 'description':
        this.form.description().focusBoundControl();
        break;
      case 'visits':
        this.visitsPart()?.focus();
        break;
    }
  }

  /** The values to send; the checks above have made sure none is missing. An empty Address is left out. */
  private request(customer: ChosenCustomer): CreateJobRequest {
    const { address, description } = this.model();
    return {
      customerId: customer.id,
      address: cleanAddress(address) || undefined,
      description: cleanOneLine(description),
      visits: [...this.visits()],
    };
  }

  /** The values of Edit job, cleaned as the server keeps them; an empty Address is none. */
  private updateRequest(job: JobResponse): UpdateJobRequest {
    const { address, description } = this.model();
    return {
      description: cleanOneLine(description),
      address: cleanAddress(address) || undefined,
      version: job.version,
    };
  }

  private visible(errors: readonly ValidationError[]): string[] {
    return this.submitted() ? errorMessages(errors) : [];
  }
}
