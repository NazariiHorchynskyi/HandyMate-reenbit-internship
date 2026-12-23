import {
  ChangeDetectionStrategy,
  Component,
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
  viewChildren,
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
import { JobStatus } from '../../../api/generated/api-client';
import { formatDate, formatTime } from '../../../shared/formatting/formatting';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { DateField } from '../../../shared/ui/date-field/date-field';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { FormFooter } from '../../../shared/ui/form-footer/form-footer';
import { LockLine } from '../../../shared/ui/lock-line/lock-line';
import { Sheet, SheetCloseReason } from '../../../shared/ui/sheet/sheet';
import { TimeField } from '../../../shared/ui/time-field/time-field';
import { errorMessages } from '../../../shared/validation/validation-messages';
import { JobService } from '../job.service';
import { oneLine } from '../one-line-text';
import { VISIT_NOW } from '../../../shared/time/visit-now';
import {
  VISIT_MESSAGES,
  VisitModel,
  VisitSlot,
  firstOverlap,
  isVisitOver,
  overlapWarning,
  visitModelOf,
  visitOfModel,
  visitSchema,
  visitWindow,
} from '../visit-rules';
import { VisitField, VisitFieldError } from '../visit-errors';
import { VisitView } from '../visit-view';

/**
 * What a failed request shows in the sheet (Design Note 3.3-T3), given by the page:
 * - `fields`: each text under its field (it goes when that field is changed);
 * - `banner`: the danger or amber banner on top, with the action that can help: `retry-save` (Try again: the sheet
 *   saves again with what the fields hold now, re-checked, so `saved` is emitted again), `retry` (Try again: `retried`,
 *   the page sends the same request, for a Delete), or `reload` (Reload: `reloaded`; the page closes the sheet and
 *   reads the Job, so a failed read is the screen's load error).
 */
export type VisitSheetError =
  | { readonly kind: 'fields'; readonly errors: readonly VisitFieldError[] }
  | {
      readonly kind: 'banner';
      readonly variant: 'danger' | 'warning';
      readonly message: string;
      readonly action?: 'retry-save' | 'retry' | 'reload';
    };

/** New visit (no Visit), Edit visit, or the view-only sheet of a Visit that is over or of a Job that is not Active. */
type VisitSheetMode = 'add' | 'edit' | 'view';

/** The fields in screen order: the first one with an error takes the focus. */
const FIELD_ORDER = ['date', 'start', 'end', 'purpose'] as const;

/** The date and times a Save refused as over: the error stays under Date until one of them changes. */
interface PastAttempt {
  readonly date: string;
  readonly start: string;
  readonly end: string;
}

/**
 * The Visit sheet (Story 3.3, Design Notes 3.3-T2b and 3.3-T2c; layouts `layouts/visits/`): one sheet on the shared
 * bottom sheet for New visit (`visit` is `null`), Edit visit, and view only (a Visit that is over, as
 * `JobRules.IsVisitLocked`, or any Visit of a Job that is not Active, `jobStatus`). Nothing is sent: the parent keeps the Visits, and on the Job
 * screen sends each change (`saving`, `error`, `retried`, `reloaded`; Design Note 3.3-T3).
 *
 * - **New visit and Edit visit:** Date (our Date field, BUG-014: MM/DD/YYYY and our calendar dialog; today by default,
 *   no day before today, or before the Visit's own date when that is earlier), Start time and End time (our time
 *   fields: "6:13 PM" and our time dialog with wheels; an empty End time opens one hour after the Start time; an end
 *   earlier than the start is the next day, with no mark), and Purpose (one line that wraps: Enter does nothing, a
 *   pasted line break becomes a space; no `maxlength`). ✕, Cancel and Save; Edit visit has **Delete visit** with
 *   `canDelete`.
 * - **Save** shows the errors under their fields from then on, from `ERROR_MESSAGES`, and focuses the first. It reads
 *   "now" again: a Visit whose date and times are over is refused under Date ("Choose today or a later date."), and an
 *   edited Visit that became over since the sheet opened says so ("This visit is over and can't be changed."). A valid
 *   Visit is emitted as the request takes it (`saved`).
 * - **Delete visit** asks "Delete this visit?" (**Keep** / **Delete**); Delete emits `deleted`.
 * - **Back** (`requestClose()`) closes an open date or time dialog first, as its Cancel.
 * - **Closing** (✕, Cancel, Esc, Back through `requestClose()`): at once while every field holds the value it opened
 *   with (a value typed back is no change, decision D2), else "Discard changes?" first; Discard emits `closed`.
 * - **View only:** the title "Visit", the values as text, the line with a lock that says why, and **Close**: "This visit
 *   is over. It can't be changed." for a Visit that is over, whatever the Job's status, else "This job is completed. Its
 *   visits can't be changed." or "This job is canceled. …" (BUG-051). ✕, Close, Esc and Back close it at once. With `unsaved` (the New job form) a
 *   Visit that is over opens as Edit visit instead, and only `jobStatus` makes it view only.
 * - **Overlap warning** (Design Note 3.3-T4; layout `add_visit_overlap`): New visit and Edit visit load the Provider's
 *   Visits around the Date (`JobService.visitsOn`: the day before, the Date and the next day) once per Date value, and
 *   compare them, without the one whose id is `visitId`, and `otherVisits` with the window typed. The earliest overlap
 *   is named in an amber status banner under End time ("You have another visit 10:00 AM–12:00 PM that day."). It is not
 *   an error: no field is marked, nothing takes the focus and Save emits as before. A failed load compares only
 *   `otherVisits`.
 */
@Component({
  selector: 'app-visit-sheet',
  imports: [
    Banner,
    ConfirmDialog,
    DateField,
    FieldError,
    FormField,
    FormFooter,
    FormRoot,
    LockLine,
    Sheet,
    TimeField,
  ],
  templateUrl: './visit-sheet.html',
  styleUrl: './visit-sheet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisitSheet {
  /** The Visit to edit or view; `null` for New visit. */
  readonly visit = input<VisitView | null>(null);
  /** Delete visit shows (not on the only Visit of a Job). */
  readonly canDelete = input(false);
  /**
   * The status of the Visit's Job: every Visit of a Job that is not Active is view only, and the line under it names the
   * status. `null` for a Job that is not saved yet (the New job form): its Visits are never locked.
   */
  readonly jobStatus = input<JobStatus | null>(null);
  /**
   * The Visit is not saved yet (the New job form, developer decision of 27 Nov): a Visit that is over still opens as
   * Edit visit, so it can be fixed, and its Save is refused under Date ("Choose today or a later date.") as New visit's
   * is. Only `jobStatus` makes it view only. Off (a saved Job), a Visit that is over is view only.
   */
  readonly unsaved = input(false);
  /**
   * The page's request is on its way (Design Note 3.3-T3): Save is busy with a spinner, Cancel and ✕ do nothing, the
   * fields and **Delete visit** wait. Off on the New job form.
   */
  readonly saving = input(false);
  /** What the last request failed with, to show; `null` for none. A new one takes the focus. */
  readonly error = input<VisitSheetError | null>(null);
  /**
   * The parent's other Visits that are not on the server yet (the New job form: every unsaved Visit but the one in the
   * sheet), compared for the overlap warning.
   */
  readonly otherVisits = input<readonly VisitSlot[]>([]);
  /** The id of the saved Visit in Edit visit (the Job screen): the loaded Visit with this id is not compared. */
  readonly visitId = input<string | null>(null);

  /** A valid Visit as the request takes it (`yyyy-MM-dd`, `HH:mm:ss`, trimmed Purpose). */
  readonly saved = output<VisitView>();
  /** Delete in "Delete this visit?". */
  readonly deleted = output<void>();
  /** ✕, Cancel, Esc or Back with no changes, Discard, or Close of the view-only sheet. */
  readonly closed = output<void>();
  /** **Try again** of the banner: the page sends the same request once more. */
  readonly retried = output<void>();
  /** **Reload** of the banner: the page closes the sheet and reads the Job again. */
  readonly reloaded = output<void>();

  private readonly now = inject(VISIT_NOW);
  private readonly jobs = inject(JobService);
  private readonly injector = inject(Injector);
  private readonly footer = viewChild(FormFooter);
  private readonly dateField = viewChild(DateField);
  private readonly timeFields = viewChildren(TimeField);
  private readonly overMessage = viewChild<Banner>('overMessage');
  private readonly failureMessage = viewChild<Banner>('failureMessage');

  /** The day the sheet opened on: New visit starts on it, even after midnight passes. */
  private readonly openedOn = this.now().date;

  /**
   * "Now" is read untracked here and below: under `provideVisitNow()` it reads the Provider's time zone, and
   * `GET /api/me` answering while the sheet is open must not switch Edit visit to view only and drop what was typed.
   * The mode and `min` are fixed when the sheet opens (and when a new Visit comes in); Save reads "now" again.
   */
  protected readonly mode = computed<VisitSheetMode>(() => {
    const visit = this.visit();
    if (visit === null) {
      return 'add';
    }
    const jobStatus = this.jobStatus();
    if (jobStatus !== null && jobStatus !== JobStatus.Active) {
      return 'view';
    }
    return !this.unsaved() && isVisitOver(visit, untracked(this.now)) ? 'view' : 'edit';
  });
  protected readonly heading = computed(() => {
    switch (this.mode()) {
      case 'add':
        return 'New visit';
      case 'edit':
        return 'Edit visit';
      case 'view':
        return 'Visit';
    }
  });

  /** The values the sheet opened with: what "changed" is measured against. */
  private readonly initial = computed(() => visitModelOf(this.visit(), this.openedOn));
  /** What the fields hold; a new Visit fills them again. */
  private readonly model = linkedSignal(() => this.initial());

  /** Signal Forms: the field rules, and what Save does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, visitSchema);
      readonly(path, () => this.saving());
    },
    {
      submission: {
        action: () => this.save(),
        onInvalid: () => this.onInvalid(),
      },
    },
  );

  /**
   * The earliest day the date picker offers: today, or the Visit's own date when that is earlier and the Visit is not
   * over yet (a Visit that is over, opened with `unsaved`, must move to today or later: Save refuses past days).
   */
  protected readonly minDate = computed(() => {
    const now = untracked(this.now);
    const visit = this.visit();
    return visit !== null && visit.date < now.date && !isVisitOver(visit, now)
      ? visit.date
      : now.date;
  });

  /** The Provider's today (`VISIT_NOW`, never the phone's clock): the day the date dialog rings. */
  protected readonly today = computed(() => this.now().date);

  /** Any field differs from the value it opened with (D2): closing asks first. */
  protected readonly dirty = computed(() => {
    const model = this.model();
    const initial = this.initial();
    return FIELD_ORDER.some((field) => model[field] !== initial[field]);
  });

  /**
   * The Date whose Visits the overlap warning needs: only in New visit and Edit visit, and only for a non-empty Date.
   * A string, so a change of the times or the Purpose gives the same value and loads nothing.
   */
  private readonly overlapDate = computed(() => {
    if (this.mode() === 'view') {
      return undefined;
    }
    const date = this.model().date;
    return date === '' ? undefined : date;
  });
  /** The Provider's Visits from the day before the Date to the next day; loaded again only for a new Date. */
  private readonly dayVisits = rxResource({
    params: () => this.overlapDate(),
    stream: ({ params: date }) => this.jobs.visitsOn(date),
  });

  /** The amber warning under End time: the earliest Visit the typed window overlaps, or `null`. */
  protected readonly overlapText = computed(() => {
    const date = this.overlapDate();
    if (date === undefined) {
      return null;
    }
    const { start, end } = this.model();
    const window = visitWindow({ date, startTime: start, endTime: end }, date);
    if (window === null) {
      return null;
    }
    // A failed load (or one on its way) has no value to read (`value()` throws on an error): only `otherVisits` count.
    const visitId = this.visitId();
    const loaded = this.dayVisits.hasValue()
      ? this.dayVisits.value().filter((visit) => visit.visitId !== visitId)
      : [];
    const overlap = firstOverlap(window, [...loaded, ...this.otherVisits()], date);
    return overlap === null ? null : overlapWarning(overlap);
  });

  /** Errors show after the first Save; from then on they follow what is typed. */
  private readonly submitted = signal(false);
  /** The last Save found the typed Visit over: "Choose today or a later date." under Date. */
  private readonly pastAttempt = signal<PastAttempt | null>(null);
  /** The last Save found the edited Visit over since the sheet opened. */
  protected readonly becameOver = signal(false);
  protected readonly pastLockedText = VISIT_MESSAGES.pastLocked;

  /** The values of the last Save that went out: a server text under a field goes once that field is changed. */
  private readonly sentValues = signal<VisitModel | null>(null);

  /** The banner of the failure, if it is one. */
  protected readonly banner = computed(() => {
    const error = this.error();
    return error?.kind === 'banner' ? error : null;
  });
  protected readonly bannerActionLabel = computed(() => {
    switch (this.banner()?.action) {
      case 'reload':
        return 'Reload';
      case 'retry':
      case 'retry-save':
        return 'Try again';
      default:
        return undefined;
    }
  });

  /** The texts the server gave for each field, while the field still holds what was sent. */
  private readonly serverErrors = computed<Readonly<Record<VisitField, string[]>>>(() => {
    const result: Record<VisitField, string[]> = { date: [], start: [], end: [], purpose: [] };
    const error = this.error();
    if (error?.kind !== 'fields') {
      return result;
    }
    const model = this.model();
    const sent = this.sentValues();
    for (const { field, message } of error.errors) {
      if ((sent === null || model[field] === sent[field]) && !result[field].includes(message)) {
        result[field].push(message);
      }
    }
    return result;
  });

  protected readonly dateErrors = computed(() => {
    const errors = this.visible(this.form.date().errors());
    const past = this.pastAttempt();
    const { date, start, end } = this.model();
    if (
      errors.length === 0 &&
      past !== null &&
      past.date === date &&
      past.start === start &&
      past.end === end
    ) {
      return [VISIT_MESSAGES.dateInPast, ...this.serverErrors().date];
    }
    return [...errors, ...this.serverErrors().date];
  });
  protected readonly startErrors = computed(() => [
    ...this.visible(this.form.start().errors()),
    ...this.serverErrors().start,
  ]);
  protected readonly endErrors = computed(() => [
    ...this.visible(this.form.end().errors()),
    ...this.serverErrors().end,
  ]);
  protected readonly purposeErrors = computed(() => [
    ...this.visible(this.form.purpose().errors()),
    ...this.serverErrors().purpose,
  ]);

  /** "Delete this visit?" shows. */
  protected readonly confirmingDelete = signal(false);

  /** The view-only sheet: the values as text, and why they can't be changed. */
  protected readonly shown = computed(() => {
    const visit = this.visit();
    if (visit === null) {
      return null;
    }
    return {
      date: formatDate(visit.date),
      start: formatTime(visit.startTime),
      end: formatTime(visit.endTime),
      purpose: visit.purpose,
      lockText: this.lockTextOf(visit),
    };
  });

  constructor() {
    // A new failure takes the focus (the banner, or the first field with a server text): a DOM side effect.
    effect(() => {
      const error = this.error();
      if (error !== null) {
        afterNextRender(() => this.focusError(error), { injector: this.injector });
      }
    });
  }

  /** Why `visit` is view only: it is over, else its Job's status; `null` for a status the client does not know. */
  private lockTextOf(visit: VisitView): string | null {
    if (isVisitOver(visit, untracked(this.now))) {
      return "This visit is over. It can't be changed.";
    }
    switch (this.jobStatus()) {
      case JobStatus.Completed:
        return "This job is completed. Its visits can't be changed.";
      case JobStatus.Canceled:
        return "This job is canceled. Its visits can't be changed.";
      default:
        return null;
    }
  }

  /**
   * What Back does (the page calls it), as ✕: closes "Delete this visit?" (as Keep), closes an open date or time
   * dialog (as Cancel), closes the view-only sheet, else closes at once with no changes or asks "Discard changes?"
   * first.
   */
  requestClose(): void {
    if (this.confirmingDelete()) {
      this.confirmingDelete.set(false);
    } else if (this.closePicker()) {
      // The date or time dialog was open: Back closed it, and the sheet stays.
    } else if (this.mode() === 'view') {
      this.closed.emit();
    } else {
      this.footer()?.requestClose();
    }
  }

  /** Closes the open date or time dialog, if there is one (as Cancel); `true` when there was one. */
  private closePicker(): boolean {
    return [this.dateField(), ...this.timeFields()].some((field) => field?.cancelPicker() ?? false);
  }

  /** ✕, Esc or the scrim of the sheet. */
  protected onCloseRequested(reason: SheetCloseReason): void {
    if (this.mode() === 'view') {
      this.closed.emit();
    } else {
      this.footer()?.requestClose(reason);
    }
  }

  /**
   * The action of the banner: Try again after a Save is Save once more with the fields as they are now; Try again after
   * a Delete sends the same request; Reload reads the Job again. A banner with no action has no button.
   */
  protected onBannerAction(): void {
    const action = this.banner()?.action;
    if (this.saving() || action === undefined) {
      return;
    }
    switch (action) {
      case 'retry-save':
        void submit(this.form);
        break;
      case 'retry':
        this.retried.emit();
        break;
      case 'reload':
        this.reloaded.emit();
        break;
      default: {
        // A new action must be handled above: this fails to compile until it is.
        const unhandled: never = action;
        throw new Error(`Unhandled banner action: ${String(unhandled)}`);
      }
    }
  }

  private focusError(error: VisitSheetError): void {
    if (error.kind === 'banner') {
      this.failureMessage()?.focus();
      return;
    }
    const first = FIELD_ORDER.find((field) => error.errors.some((e) => e.field === field));
    if (first !== undefined) {
      this.form[first]().focusBoundControl();
    }
  }

  /** Enter in Purpose does nothing: one line, and it never saves by accident. */
  protected blockEnter(event: Event): void {
    event.preventDefault();
  }

  /** Pasted line breaks become a space, as typing never has them. */
  protected keepOneLine(event: Event): void {
    const field = event.target as HTMLTextAreaElement;
    const line = oneLine(field.value);
    if (line !== field.value) {
      field.value = line;
      this.form.purpose().value.set(line);
    }
  }

  protected askDelete(): void {
    this.confirmingDelete.set(true);
  }

  protected keepVisit(): void {
    this.confirmingDelete.set(false);
  }

  /**
   * Delete in "Delete this visit?": as Save, a saved Visit that became over since the sheet opened can no longer be
   * removed (the server refuses it too), so the banner says so and nothing is emitted. With `unsaved` it always goes.
   */
  protected confirmDelete(): void {
    this.confirmingDelete.set(false);
    const visit = this.visit();
    if (visit !== null && !this.unsaved() && isVisitOver(visit, this.now())) {
      this.becameOver.set(true);
      afterNextRender(() => this.overMessage()?.focus(), { injector: this.injector });
      return;
    }
    this.deleted.emit();
  }

  /** Save with valid fields: checks "now" again, then emits the Visit. */
  private async save(): Promise<TreeValidationResult> {
    this.submitted.set(true);
    this.pastAttempt.set(null);
    this.becameOver.set(false);
    const now = this.now();
    const original = this.visit();
    if (original !== null && !this.unsaved() && isVisitOver(original, now)) {
      // A saved Visit over since the sheet opened: it can no longer be changed (the server refuses it too).
      this.becameOver.set(true);
      this.footer()?.reset();
      afterNextRender(() => this.overMessage()?.focus(), { injector: this.injector });
      return undefined;
    }
    const model = this.model();
    const visit = visitOfModel(model);
    if (isVisitOver(visit, now)) {
      this.pastAttempt.set({ date: model.date, start: model.start, end: model.end });
      this.footer()?.reset();
      this.form.date().focusBoundControl();
      return undefined;
    }
    this.sentValues.set(model);
    this.saved.emit(visit);
    return undefined;
  }

  /** Save with a field error: the errors show, and the first field with one takes the focus. */
  private onInvalid(): void {
    this.submitted.set(true);
    this.pastAttempt.set(null);
    this.becameOver.set(false);
    this.footer()?.reset();
    const first = FIELD_ORDER.find((field) => this.form[field]().errors().length > 0);
    if (first !== undefined) {
      this.form[first]().focusBoundControl();
    }
  }

  private visible(errors: readonly ValidationError[]): string[] {
    return this.submitted() ? errorMessages(errors) : [];
  }
}
