import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PendingTasks,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  ActivatedRouteSnapshot,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
} from '@angular/router';
import {
  Observable,
  catchError,
  filter,
  finalize,
  firstValueFrom,
  forkJoin,
  of,
  take,
  throwError,
} from 'rxjs';
import { isNotFound, problemOf } from '../../../api/api-errors';
import {
  ERROR_MESSAGES,
  SAVE_NETWORK_ERROR_MESSAGE,
  errorMessageFor,
} from '../../../api/error-messages';
import {
  ApiFieldErrorCode,
  ApiProblemDetails,
  ApiProblemDetailsCode,
  EstimateResponse,
  EstimateStatus,
  InvoiceResponse,
  InvoiceStatus,
  JobResponse,
  JobStatus,
  LineItemRequest,
  ProviderProfileResponse,
} from '../../../api/generated/api-client';
import { ESTIMATE_ITEMS_MAX } from '../../../api/generated/api-limits';
import { CurrentUserService } from '../../../auth/current-user.service';
import { canAddEstimate } from '../../estimates/estimate-rules';
import { canAddInvoice } from '../../invoices/invoice-rules';
import { APP_HISTORY } from '../../history/app-history';
import { openingStateOf } from '../../history/opening-state';
import { OverlayHistory } from '../../history/overlay-history';
import { ReturnTarget, returnStateOf, originOf } from '../../history/return-target';
import { routeParam } from '../../history/route-param';
import { liveRefresh } from '../../realtime/live-refresh';
import { DocumentChangedEvent } from '../../realtime/realtime-contract';
import { RealtimeService } from '../../realtime/realtime.service';
import { JOB_NOT_FOUND_MESSAGE } from '../../jobs/job-messages';
import { jobUrlOf } from '../../jobs/job-url';
import { CatalogItemService } from '../../items/catalog-item.service';
import { ItemPicker } from '../../items/item-picker/item-picker';
import { ItemPickerResult, PickerItem } from '../../items/item-picker/item-picker-result';
import { SCREEN_HEADER } from '../../screen-header/screen-header';
import { Banner } from '../../ui/banner/banner';
import { ConfirmDialog } from '../../ui/confirm-dialog/confirm-dialog';
import { FormFooter } from '../../ui/form-footer/form-footer';
import { Icon } from '../../ui/icon/icon';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../ui/screen-state/screen-state';
import { Skeleton } from '../../ui/skeleton/skeleton';
import { StickyActionBar } from '../../ui/sticky-action-bar/sticky-action-bar';
import { ToastService } from '../../ui/toast/toast.service';
import { ChooseJob } from '../choose-job/choose-job';
import { DocumentFormService } from '../document-form.service';
import { DocumentComment } from '../document-comment/document-comment';
import { DRAFT_KEYS, DocumentDraftService } from '../document-draft.service';
import { DocumentTaxSettings } from '../document-money';
import {
  DocumentSheet,
  DocumentSheetCompany,
  DocumentSheetCustomer,
  DocumentSheetHeading,
} from '../document-sheet/document-sheet';
import {
  CUSTOMER_AFTER_JOB_TEXT,
  DOCUMENT_LOAD_ERROR_MESSAGE,
  DocumentKind,
  ESTIMATE_DELETE_ERROR_MESSAGE,
  DocumentLineItem,
  JOB_TAKEN_MESSAGE,
  estimateUrlOf,
  invoiceUrlOf,
  isRowOf,
  itemsLimitMessageOf,
  kindOf,
  lineItemOf,
  listOriginOf,
  newRowId,
  REVISE_DATA_KEY,
  requestItemsOf,
  sameItems,
  taxChanged,
} from '../document-views';
import { JobChoice, jobChoiceFromJob } from '../job-choice';

/**
 * The key the page adds to `history.state` on its Back entry, held while the form has Line items or the picker is
 * open over it.
 */
const OVERLAY_ENTRY_KEY = 'estimateFormChanges';

/**
 * The `400` codes on `jobId` that mean the Job takes no Estimate now (Canceled, Completed, or it has an Invoice,
 * Design Note 4.5-T1): the form closes and the Job reads itself.
 */
const LOCKED_CODES: readonly ApiFieldErrorCode[] = [
  ApiFieldErrorCode.Job_locked,
  ApiFieldErrorCode.Job_completed_locked,
  ApiFieldErrorCode.Job_invoiced,
];

/** Tax & Time zone, where Go to Settings of "Set up tax rate" goes. */
const TAX_SETTINGS_URL = '/more/tax-and-time-zone';

/** The words of the pop-up "Set up tax rate" (layout `estimate_tax_not_set`), its text by the document. */
const TAX_PROMPTS: Readonly<
  Record<DocumentKind, { readonly heading: string; readonly text: string; readonly action: string }>
> = {
  estimate: {
    heading: 'Set up tax rate',
    text: "This estimate has taxable items, but your tax rate isn't set up yet.",
    action: 'Go to Settings',
  },
  invoice: {
    heading: 'Set up tax rate',
    text: "This invoice has taxable items, but your tax rate isn't set up yet.",
    action: 'Go to Settings',
  },
};

/** The return target of Tax & Time zone opened by Go to Settings: "‹ Estimate" or "‹ Invoice". */
const DOCUMENT_LABELS: Readonly<Record<DocumentKind, string>> = {
  estimate: 'Estimate',
  invoice: 'Invoice',
};

/**
 * A failed Save (or, `delete`, a failed Delete) that shows a banner: "Couldn't save…" with Try again, the conflict with Reload, or a refusal of the
 * rows (`400` with an `estimate.*` code) with its text and no action (Design Note 4.2-T3, decision F); `delete` is
 * "Couldn't delete…" with Try again (Design Note 4.4-T2).
 */
type SaveFailure = 'save' | 'conflict' | 'refused' | 'delete';

/** The saved document of an edit or revise form: an Estimate, or an Invoice (Edit invoice). */
type SavedDocument = EstimateResponse | InvoiceResponse;

/**
 * What the form reads when it opens: the Job (a new document) or the saved document (an edit or a revise), and the
 * Company profile.
 */
interface FormData {
  readonly job?: JobResponse;
  readonly saved?: SavedDocument;
  readonly profile: ProviderProfileResponse;
}

/** The words of the Delete dialog by the document (Design Note 5.7/5.8-T2, decision 7). */
const DELETE_DIALOGS: Readonly<
  Record<DocumentKind, { readonly heading: string; readonly keep: string }>
> = {
  estimate: { heading: 'Delete this estimate?', keep: 'Keep estimate' },
  invoice: { heading: 'Delete this invoice?', keep: 'Keep invoice' },
};

/**
 * Where the form goes instead of showing: back to the Job when the Job it was opened on takes no new document or was
 * deleted (`toast` says why when an Active Job got an Estimate or an Invoice meanwhile, #634, decision A1), or the
 * saved document's screen when it is not in the status the form needs.
 */
type AwayTarget = { readonly kind: 'job'; readonly toast?: string } | { readonly kind: 'saved' };

/**
 * What the form is, derived once from the route (`formModeOf`): a new Estimate from a Job (`new`), the edit and revise
 * forms of a saved Estimate, a new Estimate from the Estimates list (`fromList`), a new Invoice from a Job
 * (`newInvoice`, Design Note 5.2-T2), a new Invoice from the Invoices list (`invoiceFromList`, Design Note 5.6-T1,
 * decision A1), the edit form of a saved Invoice (`editInvoice`, Design Note 5.7/5.8-T2), or the revise form of a
 * Rejected Invoice (`reviseInvoice`, Design Note 5.11-T2).
 */
export type FormMode =
  | 'new'
  | 'edit'
  | 'revise'
  | 'fromList'
  | 'newInvoice'
  | 'invoiceFromList'
  | 'editInvoice'
  | 'reviseInvoice';

/**
 * What a mode of the form is, in one place: a new mode must give every field, so no branch silently falls into an
 * Estimate one. The failure handling (`modeRefusalOf`) and the request (`saveRequest`) are `switch`es that must
 * cover every mode.
 */
interface ModeSpec {
  /** The document of the form. */
  readonly kind: DocumentKind;
  /**
   * What the form reads with the profile when it opens: the Job of the URL (a new document from a Job), the saved
   * document of the URL (its edit or revise form), or nothing more (the Job is chosen on the form).
   */
  readonly reads: 'job' | 'saved' | 'profile';
  /** The status the saved document must have for the form; any other opens its screen in place of the form. */
  readonly requiredStatus: EstimateStatus | InvoiceStatus | null;
  /** Where the origin (the return target in the router state) defaults to: the Job of the URL, or the list. */
  readonly originDefault: 'job' | 'list';
  /** What "‹ back" of the header says and opens: "‹ Job", "‹ Estimate" or "‹ Invoice" (`saved`), or the origin. */
  readonly back: 'job' | 'saved' | 'origin';
  /** Where Cancel, "‹ back" and Discard go: back to the Job, to the saved document's screen, or to the origin. */
  readonly closesTo: 'job' | 'saved' | 'origin';
  /** Where Save goes: back to the saved document's screen, back to the origin, or the new document in its place. */
  readonly savesTo: 'saved' | 'origin' | 'opensNew';
  /** **Delete** shows above the footer. */
  readonly canDelete: boolean;
  /** The Customer's comment is pinned above the sheet. */
  readonly pinsComment: boolean;
  /** The **Job \*** field and Choose job: the Job is chosen on the form, not given by the URL. */
  readonly choosesJob: boolean;
  /** Save is active with no changes. */
  readonly savesUnchanged: boolean;
  /**
   * The toast once the form has left for the saved document's screen because the document left the status the form
   * needs meanwhile (a refused Save or Delete, or Reload; #634, decision D1); `null` for the forms of a new document.
   */
  readonly leftStatusToast: string | null;
  /**
   * A Taxable row meeting a tax rate or name in Settings that is not the saved one counts as a change (BUG-021; #634,
   * decision D1): the edit forms, as the server copies the tax again on each edit. The revise forms save with no
   * changes anyway.
   */
  readonly countsTaxChange: boolean;
}

/** Every mode of the form (Design Note 5.7/5.8-T2, decision 3). */
const MODES: Readonly<Record<FormMode, ModeSpec>> = {
  new: {
    kind: 'estimate',
    reads: 'job',
    requiredStatus: null,
    originDefault: 'job',
    back: 'job',
    closesTo: 'job',
    savesTo: 'opensNew',
    canDelete: false,
    pinsComment: false,
    choosesJob: false,
    savesUnchanged: false,
    leftStatusToast: null,
    countsTaxChange: false,
  },
  edit: {
    kind: 'estimate',
    reads: 'saved',
    requiredStatus: EstimateStatus.Draft,
    originDefault: 'job',
    back: 'saved',
    closesTo: 'saved',
    savesTo: 'saved',
    canDelete: true,
    pinsComment: false,
    choosesJob: false,
    savesUnchanged: false,
    leftStatusToast: ERROR_MESSAGES[ApiProblemDetailsCode.Estimate_not_draft],
    countsTaxChange: true,
  },
  revise: {
    kind: 'estimate',
    reads: 'saved',
    requiredStatus: EstimateStatus.NotApproved,
    originDefault: 'job',
    back: 'saved',
    closesTo: 'saved',
    savesTo: 'saved',
    canDelete: false,
    pinsComment: true,
    choosesJob: false,
    savesUnchanged: true,
    leftStatusToast: ERROR_MESSAGES[ApiProblemDetailsCode.Estimate_not_revisable],
    countsTaxChange: false,
  },
  fromList: {
    kind: 'estimate',
    reads: 'profile',
    requiredStatus: null,
    originDefault: 'list',
    back: 'origin',
    closesTo: 'origin',
    savesTo: 'origin',
    canDelete: false,
    pinsComment: false,
    choosesJob: true,
    savesUnchanged: false,
    leftStatusToast: null,
    countsTaxChange: false,
  },
  newInvoice: {
    kind: 'invoice',
    reads: 'job',
    requiredStatus: null,
    originDefault: 'job',
    back: 'job',
    closesTo: 'job',
    savesTo: 'opensNew',
    canDelete: false,
    pinsComment: false,
    choosesJob: false,
    savesUnchanged: false,
    leftStatusToast: null,
    countsTaxChange: false,
  },
  invoiceFromList: {
    kind: 'invoice',
    reads: 'profile',
    requiredStatus: null,
    originDefault: 'list',
    back: 'origin',
    closesTo: 'origin',
    savesTo: 'origin',
    canDelete: false,
    pinsComment: false,
    choosesJob: true,
    savesUnchanged: false,
    leftStatusToast: null,
    countsTaxChange: false,
  },
  editInvoice: {
    kind: 'invoice',
    reads: 'saved',
    requiredStatus: InvoiceStatus.Pending,
    originDefault: 'job',
    back: 'saved',
    closesTo: 'saved',
    savesTo: 'saved',
    canDelete: true,
    pinsComment: false,
    choosesJob: false,
    savesUnchanged: false,
    leftStatusToast: ERROR_MESSAGES[ApiProblemDetailsCode.Invoice_not_pending],
    countsTaxChange: true,
  },
  reviseInvoice: {
    kind: 'invoice',
    reads: 'saved',
    requiredStatus: InvoiceStatus.Rejected,
    originDefault: 'job',
    back: 'saved',
    closesTo: 'saved',
    savesTo: 'saved',
    canDelete: false,
    pinsComment: true,
    choosesJob: false,
    savesUnchanged: true,
    leftStatusToast: ERROR_MESSAGES[ApiProblemDetailsCode.Invoice_not_revisable],
    countsTaxChange: false,
  },
};

/** The mode of the route the form is opened on. */
function formModeOf(route: ActivatedRouteSnapshot): FormMode {
  // `fromList` first: the route of the Invoices list has `kind` 'invoice' too, and is no Job's Invoice form.
  if (route.data['fromList'] === true) {
    return kindOf(route.data) === 'invoice' ? 'invoiceFromList' : 'fromList';
  }
  const hasId = (route.paramMap.get('id') ?? '') !== '';
  if (kindOf(route.data) === 'invoice') {
    if (!hasId) {
      return 'newInvoice';
    }
    return route.data[REVISE_DATA_KEY] === true ? 'reviseInvoice' : 'editInvoice';
  }
  if (hasId) {
    return route.data[REVISE_DATA_KEY] === true ? 'revise' : 'edit';
  }
  return 'new';
}

/** A mode the `switch` did not handle: a compile error when `FormMode` grows. */
function unhandledMode(mode: never): never {
  throw new Error(`Unhandled form mode: ${String(mode)}`);
}

/**
 * The new Estimate form at `/jobs/:jobId/estimates/new` (Design Note 4.1-T2 build; layouts `estimate_new_empty`,
 * `estimate_new_with_items`, `estimate_discard`, `estimate_save_error`): a full screen over the Job (route
 * `data.fullScreen`, no tab bar), "‹ Job" and "New estimate" centred, no bell, the Estimate sheet filled from the Job
 * and the Company profile (both read when the form opens), and Cancel and Save fixed at the bottom.
 *
 * "Changed" means the form has Line items (they come through the sheet's `items`; the picker of 4.2 writes them). Save
 * is inactive with none and while a request is on its way. While changed, the page holds one `OverlayHistory` entry,
 * so Back asks "Discard changes?" (Keep editing first) and the URL stays; Cancel and "‹ Job" (`HeaderBack.run`) ask
 * the same through `FormFooter.requestClose`. Every way out first gives that entry back (`exit()`), then goes back to
 * the Job (`AppHistoryService.back`, or the Job in place of the form when it was opened directly), or opens the
 * Estimate in place of the form (`replaceUrl`), so the history ends as Job → Estimate.
 *
 * Save sends `POST /api/jobs/{jobId}/estimates` once (`sending` stops a double tap); the answer opens the read-only
 * Estimate. Failures (Design Note 4.1-T2 build, decision 4; #634, decision B1: the new Estimate and Invoice forms leave
 * the same way, and only their toasts differ):
 * - `400` with `job.locked`, `job.completed_locked` or `job.invoiced` (Design Note 4.5-T1) on `jobId`: no banner,
 *   back to the Job, which reads itself; on `job.invoiced` the toast "This job already has an invoice." shows too;
 * - `409 estimate.already_exists` (the Job got an Estimate meanwhile): no banner, back to the Job with no second read,
 *   and the toast "This job already has an estimate."; `404 resource.not_found` (by its code: the Job was deleted):
 *   back to the Job with no banner and no toast, where the Job says it no longer exists;
 * - `409 resource.changed_elsewhere` (the Provider's version: the profile, the tax or another new Estimate changed
 *   elsewhere): the amber banner with **Reload**, which reads the Job and the profile again: a Job that takes no new
 *   Estimate now goes back to itself as on open, a Job read that answers `404 resource.not_found` (by its code, as
 *   Save) goes back to the Job with no toast, else the sheet shows both as read, the banner closes and the items stay,
 *   so Save can be tapped again; any other failed read, a bare `404` with no body included, keeps it;
 * - anything else (no signal, a `500`, a bare `404` with no body, another `400`, such as an `estimate.item_*` code):
 *   "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**, which sends the
 *   same items.
 *
 * Every toast of the form shows with no icon. The toasts of the forms from a Job and of the edit and revise forms show
 * only once the form has left: when the navigation away does not happen, there is no toast and the form works again.
 * The forms from the Estimates and Invoices lists show "That job can't take … any more." over the form, which stays
 * open with Choose job.
 *
 * Tax (Design Note 4.3-T2 build): the sheet works the totals out live with the profile's tax name and rate. Save with a
 * Taxable item and the rate 0 sends nothing and opens "Set up tax rate" (`ConfirmDialog` with `closable`; the focus on
 * **Go to Settings**); a `400` with `estimate.tax_rate_required` on `items` opens the same pop-up, with no banner.
 * ✕, Esc and the scrim close it. **Go to Settings** gives the Back entry back, keeps the Line items in
 * `DocumentDraftService`, marks the form's own history entry with the draft's id and opens Tax & Time zone with the
 * return target "‹ Estimate". Back on that entry, the form takes the draft (only when the mark and the Job match; any
 * other open drops it), and the Job and the profile are read again, so the new rate shows.
 *
 * Edit mode (Design Note 4.4-T2): the route `:id/edit` has an `id`. The sheet is filled from `GET /api/estimates/{id}`
 * and the profile (read together), with the saved number and Created date and the saved items (new local row ids).
 * "Changed" means the rows differ from the saved ones, or (the edit forms, `countsTaxChange`) a Taxable row meets a tax
 * rate or name in Settings that is not the saved one (BUG-021, `taxChanged`: Save is active, so the new rate can be
 * saved). Save sends `PUT` once with the `version` as read. Save,
 * Cancel, Discard and `estimate.not_draft` leave with `AppHistoryService.backTo(estimateUrl)`, so the history stays
 * Job → Estimate; the Reload of the conflict banner reads both again and drops what was typed. **Delete** (above the
 * footer) asks "Delete this estimate?" in the shared danger dialog, sends `DELETE ?version=N` and, on `204` or
 * `404`, goes to the origin (the return target in the router state, else the Job): two entries back when the
 * recorded history shows it there, else in place of the form. An Estimate that left the Draft status while the form
 * was open (Save or Delete refused with `estimate.not_draft` or `estimate.invoiced`, or Reload reads another status)
 * goes back to its screen with the mode's toast (`leftStatusToast`, #634) "This estimate can't be changed any more.";
 * a Delete refused with a plain `409` reads the Estimate again first, as Save does below. Every answer of the Customer, Paid in cash and a cancel
 * change the version, so the server refuses such a Save with `409 resource.changed_elsewhere` before it checks the
 * status: the edit and revise forms read the document again first, and leave with the toast when it left the status,
 * go to the origin as after a Delete when that read answers `404`, else show the conflict banner (also when that read
 * fails another way, or the way back does not happen). An Estimate that is not
 * a Draft when the form opens (a stale or direct URL) opens its screen in place of the form, with no toast.
 *
 * Revise mode (Design Note 4.11-T2): the route `:id/revise` is this edit form on a Rejected (Not approved) Estimate,
 * with the Customer's comment pinned above the sheet (`DocumentComment`), no Delete, and Save always active once the
 * form is read and has a Line item, even with no changes (`dirty` still decides "Discard changes?"). Save sends
 * `POST /api/estimates/{id}/revise` with the version as read and leaves like the edit's Save. `estimate.not_revisable`
 * closes the form like `estimate.not_draft`, and so does `estimate.invoiced` (the Job has an Invoice, Design Note
 * 5.1-T1) for the edit, its Delete and the revise; the revise's toast is "This estimate can't be revised any more.",
 * on Save and on a Reload that reads another status. An Estimate that is not Not approved when the form opens opens
 * its screen in place of the form, with no toast.
 *
 * From the Estimates list (Design Note 4.14-T1; route `/more/estimates-and-invoices/new-estimate` with
 * `data.fromList`): no Job in the URL, so only the profile is read. "‹ Estimates" (the return target, else the list),
 * the **Job \*** field above the sheet ("Choose job ›", then the chosen title) opens `ChooseJob` with its Back entry, as
 * the Item picker; the For card says "Customer's data appears after Job is chosen." until a Job is chosen, then shows
 * the name, address and first phone from the Jobs list item. Choosing again replaces the Job and keeps the Line items.
 * A chosen Job counts as a change ("Discard changes?"), and Save needs a Job and a Line item. Save sends
 * `POST /api/jobs/{chosenJobId}/estimates` and goes back to the list (`backTo` the return target; when that does not
 * happen, the form starts again empty, as the Estimate is saved). A
 * `409 estimate.already_exists`, a `400` with `job.locked`, `job.completed_locked` or `job.invoiced` on `jobId`, or a
 * `404 resource.not_found` (by its code, not the status) means the Job was taken, changed or deleted meanwhile: the Job is cleared, Choose job opens again (a fresh read) and the toast
 * "That job can't take an estimate any more. Choose another job." shows; the Line items stay. The trip to Tax & Time
 * zone keeps the chosen Job with the Line items, and the Job is read again on return (`GET /api/jobs/{id}`), so the
 * title and the For card are current. Every other failure works as from the Job.
 *
 * Invoice mode (Design Note 5.2-T2; route `/jobs/:jobId/invoices/new` with `data.kind` 'invoice'; layouts
 * `layouts/invoice-form/`): the new form from a Job, with the sheet's Invoice words ("Invoice", "Number and date after
 * Save · Due on receipt", "An invoice can have up to 20 items."). `canAddInvoice` is its only gate: a Job it refuses
 * goes back to itself before the sheet shows. Save sends `POST /api/jobs/{jobId}/invoices` once and opens the Invoice
 * in place of the form. `job.locked`, `job.completed_locked` and a `404 resource.not_found` go back to the Job with no
 * banner and no toast; `invoice.estimate_exists` and `invoice.already_exists` do too, with the toast "This job already
 * has an estimate." or "This job already has an invoice." and no icon, the same toasts as when the form opens or
 * reloads on such a Job (#634). The server never answers it with `job.invoiced`. A Reload or a load that answers `404 resource.not_found` goes back to
 * the Job, as for an Estimate. The tax pop-up says "This invoice has…", Go to Settings
 * opens Tax & Time zone with "‹ Invoice", and the draft is kept under its own key, so an Estimate draft never reaches
 * an Invoice form. Every other failure works as for a new Estimate.
 *
 * Invoice from the list (Design Note 5.6-T1; route `/more/estimates-and-invoices/new-invoice` with `data.fromList` and
 * `data.kind` 'invoice'; mode `invoiceFromList`): the Invoice twin of the form from the Estimates list, with the
 * Invoice words and `kind` 'invoice'. "‹ Invoices" (the return target, else the Invoices tab), the Job field and Choose
 * job (which lists the Jobs that take an Invoice), and Save sends `POST /api/jobs/{chosenJobId}/invoices` and goes
 * back to the list. A Job taken meanwhile (`409 invoice.already_exists`, `400` `invoice.estimate_exists`, `job.locked`,
 * `job.completed_locked` or `job.invoiced` on `jobId`, `404 resource.not_found`) clears the Job and opens Choose job
 * again with "That job can't take an invoice any more. Choose another job.". The draft kept over the trip to Tax & Time
 * zone is an Invoice draft. Every place that tests "no Job in the URL" uses `spec.choosesJob`.
 *
 * Edit invoice mode (Design Note 5.7/5.8-T2; route `/jobs/:jobId/invoices/:id/edit` with `data.kind` 'invoice';
 * layouts `layouts/invoice-edit/`): the edit form of a Pending Invoice, as the Estimate's edit form with the Invoice's
 * words. It reads `GET /api/invoices/{id}`, its title is "Invoice I-0001", Save sends `PUT /api/invoices/{id}` with the
 * version as read and goes back to the Invoice screen, which reads again. **Delete** asks "Delete this invoice?" with
 * **Keep invoice** first and sends `DELETE ?version=N`, then goes to the origin (the Job, or the return target the
 * Invoice screen passed on). An Invoice that is not Pending opens its screen in place of the form, with no toast;
 * `invoice.not_pending` on Save or Delete, and a Reload that reads another status, go back to the Invoice screen with
 * no banner and the toast "This invoice can't be changed any more."; a `409` on Delete goes back with no toast. A tax
 * rate or name changed in Settings counts as a change, as in the Estimate's edit form (#634 case 5): Save is active
 * and Cancel asks "Discard changes?".
 *
 * Revise invoice mode (Design Note 5.11-T2; route `/jobs/:jobId/invoices/:id/revise` with `data.kind` 'invoice' and
 * `REVISE_DATA_KEY`; layouts `layouts/invoice-revise/`): the Invoice twin of the Estimate's revise form, on a Rejected
 * Invoice. The Customer's comment is pinned above the sheet (`DocumentComment`), no Delete, no chip, and Save is active
 * once the form is read and has a Line item, even with no changes. Save sends `POST /api/invoices/{id}/revise` with
 * the version as read and goes back to the Invoice screen, which reads again. `invoice.not_revisable` on `id`, and a
 * Reload that reads another status, close the form to the Invoice screen with no banner and the toast "This invoice
 * can't be revised any more."; an Invoice that is not Rejected when the form opens opens its screen in place of the
 * form, with no toast.
 *
 * A failed read of the Job or the profile shows "Couldn't load. Check your signal and try again." with Try again,
 * which reads both again; Save stays inactive. A Job read of the new forms from a Job that answers
 * `404 resource.not_found` (the Job was deleted, for example on return from Tax & Time zone; #634, decision C2) goes
 * back to the Job with no toast instead; when that way back does not happen, the failed load says "This job no longer
 * exists." and Try again reads again and tries the way back again. A bare `404` with no body, or any failed profile
 * read, is a failed load.
 *
 * A Job that takes no new document (a stale or direct URL) is sent away as soon as it is read, before the sheet
 * shows, the way Save leaves for the same cases (mentor's review of PR #369). `canAddEstimate` (or `canAddInvoice`) is
 * the only gate: a Job it refuses goes back to the Job with no banner; an Active one that has an Estimate or an
 * Invoice says why with the toast "This job already has an estimate." or "This job already has an invoice." (#634,
 * decision A1), a Canceled or Completed one does not. When that navigation does not happen, "Couldn't load…" shows
 * with no toast, and Try again reads both again.
 *
 * Live updates (Story 6.7, live updates T3, decision 8; `followLiveChanges`): with the shell's connection, a change of
 * the saved document elsewhere (a version above the one read, or a delete) or a new document of either kind for the
 * Job of a new form runs #634's flow at once when nothing is typed (the Reload of the conflict banner, so the form
 * leaves with the mode's toast, leaves because it is gone, goes back to the Job with its toast, or shows the document as
 * read now), and shows the amber conflict banner over typed changes, which are kept; an event never takes away a form
 * with typed changes. After each (re)connect the form reads once: with nothing typed the same flow, with typed changes
 * one quiet read that only shows the banner when it finds such a change. It waits while the form's own request is on its way or something is open over the form.
 */
/** Why the form reads again by itself (live updates T3): an event of a change (`heard`), or a (re)connect (`away`). */
type LiveReread = 'heard' | 'away';

@Component({
  selector: 'app-document-form-page',
  imports: [
    Banner,
    ChooseJob,
    ConfirmDialog,
    DocumentComment,
    DocumentSheet,
    FormFooter,
    Icon,
    ItemPicker,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    StickyActionBar,
  ],
  templateUrl: './document-form-page.html',
  styleUrl: './document-form-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentFormPage {
  private readonly documents = inject(DocumentFormService);
  private readonly currentUser = inject(CurrentUserService);
  private readonly header = inject(SCREEN_HEADER);
  private readonly appHistory = inject(APP_HISTORY);
  private readonly drafts = inject(DocumentDraftService);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly destroyRef = inject(DestroyRef);
  private readonly footer = viewChild(FormFooter);
  private readonly picker = viewChild(ItemPicker);
  private readonly jobPicker = viewChild(ChooseJob);
  private readonly catalogItems = inject(CatalogItemService);
  /** The shell's live updates connection (Story 6.7, live updates T3); none outside the shell, and the form works as before. */
  private readonly realtime = inject(RealtimeService, { optional: true });

  protected readonly loadErrorText = DOCUMENT_LOAD_ERROR_MESSAGE;
  /**
   * The failed load's words: "This job no longer exists." when the Job was deleted and the way back to it did not
   * happen (#634; Try again tries it again), else "Couldn't load…".
   */
  protected readonly screenErrorText = computed(() =>
    this.jobGone() && this.awayFailed() ? JOB_NOT_FOUND_MESSAGE : DOCUMENT_LOAD_ERROR_MESSAGE,
  );
  protected readonly saveErrorText = SAVE_NETWORK_ERROR_MESSAGE;
  protected readonly conflictText =
    ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere];

  private readonly route = inject(ActivatedRoute);
  /**
   * What the form is, read once from the route. `fromList` (route `data.fromList`, Design Note 4.14-T1): no Job in
   * the URL, the Job field and Choose job, "‹ Estimates", and back to the list after Save. `edit` (`:id/edit`) and
   * `revise` (`:id/revise`, 4.11-T2) have an Estimate in the URL. `newInvoice` (`data.kind` 'invoice', Design Note
   * 5.2-T2, decision 2) differs from `new` only in the words, the open rule (`canAddInvoice`), the create call, the
   * toasts of its refusals, where Save goes, the tax pop-up's text and the draft key. `invoiceFromList` (Design Note
   * 5.6-T1) is `fromList` for an Invoice.
   */
  protected readonly mode: FormMode = formModeOf(this.route.snapshot);
  /** What the mode is: what it reads, where it goes, what it shows. */
  protected readonly spec: ModeSpec = MODES[this.mode];
  /** The document of the form: an Invoice in `newInvoice`, `invoiceFromList`, `editInvoice` and `reviseInvoice`, else an Estimate. */
  protected readonly kind: DocumentKind = this.spec.kind;
  protected readonly taxPromptText = TAX_PROMPTS[this.kind];
  /** The Job of the URL; empty when opened from the Estimates list. The page is not reused for another Job. */
  private readonly routeJobId = routeParam(this.route.snapshot, 'jobId');
  /** The Job chosen with Choose job (from the Estimates or the Invoices list only); `null` before one is chosen. */
  protected readonly chosenJob = signal<JobChoice | null>(null);
  /** Choose job is open over the form. */
  protected readonly choosingJob = signal(false);
  /** The Job the new document is for: the URL's, or the chosen one from the Estimates or the Invoices list. */
  private readonly jobId = computed(() =>
    this.spec.choosesJob ? (this.chosenJob()?.id ?? '') : this.routeJobId,
  );
  /** The saved document of the URL (`edit`, `revise`, `editInvoice`, `reviseInvoice`); empty on a new document's form. */
  private readonly savedId = this.route.snapshot.paramMap.get('id') ?? '';
  /**
   * Where Delete returns to: the return target in the router state, else the Job of the URL. From the Estimates list:
   * where "‹ Estimates" or "‹ Invoices", Cancel and Save return to, the list of its tab by default.
   */
  private readonly origin =
    this.spec.originDefault === 'list'
      ? listOriginOf(openingStateOf(inject(Router), inject(Location)), this.kind)
      : originOf(openingStateOf(inject(Router), inject(Location)), this.routeJobId);

  protected readonly deleteErrorText = ESTIMATE_DELETE_ERROR_MESSAGE;
  protected readonly deleteDialog = DELETE_DIALOGS[this.kind];
  protected readonly jobFieldLabelId = 'document-job-field-label';
  protected readonly jobFieldValueId = 'document-job-field-value';

  /** The saved Estimate or Invoice as read (edit and revise modes). */
  private readonly saved = computed(() =>
    this.data.hasValue() ? this.data.value().saved : undefined,
  );

  /**
   * The Line items on the form. In edit mode they start as the saved ones (each with a new local id) and start again
   * whenever the Estimate is read again, so a Reload drops what was typed.
   */
  protected readonly items = linkedSignal<SavedDocument | undefined, readonly DocumentLineItem[]>({
    source: () => this.saved(),
    computation: (saved) => {
      // Back from Settings with a kept draft: the first read of the saved document starts with the typed rows instead.
      const restored = saved ? this.restoredItems : null;
      if (restored) {
        this.restoredItems = null;
        return restored;
      }
      return (saved?.items ?? []).map(({ name, unitPrice, type, taxable, quantity }) => ({
        id: newRowId(),
        name,
        unitPrice,
        type,
        taxable,
        quantity,
      }));
    },
  });
  /** The rows kept over the trip to Settings (edit mode), used once when the Estimate is read. */
  private restoredItems: readonly DocumentLineItem[] | null = null;
  /** The saved Line items (edit mode), what "changed" is measured against. */
  private readonly savedItems = computed<readonly DocumentLineItem[]>(
    () => this.saved()?.items ?? [],
  );
  /** My Items for the open picker; `null` while it is closed. Read again on each tap of Choose items. */
  protected readonly pickerItems = signal<readonly PickerItem[] | null>(null);
  /** My Items is being read for the picker: Choose items is busy and a second tap is ignored. */
  protected readonly choosing = signal(false);
  /** The read of My Items failed: the banner above Choose items, with Try again. */
  protected readonly chooseFailed = signal(false);
  /** The text of a refused Save (`failure() === 'refused'`). */
  protected readonly refusedText = signal('');
  /** The ids of My Items already on the form: the picker shows them grey and does not take them again. */
  protected readonly addedIds = computed(() => {
    const rows = this.items();
    return (this.pickerItems() ?? [])
      .filter((item) => rows.some((row) => isRowOf(row, item)))
      .map((item) => item.id);
  });
  /**
   * The row limit in this document's words (BUG-022): the picker shows it after a refused tap, as the sheet does under
   * an inactive Choose items.
   */
  protected readonly itemsLimitText = itemsLimitMessageOf(this.kind);
  /** How many more rows the form takes: the picker's `roomLeft`. */
  protected readonly roomLeft = computed(() => ESTIMATE_ITEMS_MAX - this.items().length);
  /** Save is on its way (with the reads that follow a failure). */
  protected readonly saving = signal(false);
  /** Reload of the conflict banner reads the Job and the profile. */
  protected readonly reloading = signal(false);
  /** The last Save failed and shows a banner. */
  protected readonly failure = signal<SaveFailure | null>(null);
  /** "Set up tax rate" is open: a Taxable item and no tax rate. */
  protected readonly taxPrompt = signal(false);
  /** "Delete this estimate?" is open. */
  protected readonly deleteOpen = signal(false);
  /** The DELETE is on its way (the dialog is busy). */
  protected readonly deleting = signal(false);
  /** Set at once by `save`, so a double tap sends once. */
  private sending = false;
  /** `leaving` as a signal, so a live update held while the form leaves goes once a way back did not happen. */
  private readonly leavingNow = signal(false);

  /** The page is leaving by a navigation of its own: nothing else starts. Read untracked, as the plain flag it was. */
  private get leaving(): boolean {
    return untracked(this.leavingNow);
  }

  private set leaving(value: boolean) {
    this.leavingNow.set(value);
  }

  /**
   * The navigation away on open did not happen: from a Job that takes no new document, from a Job that was deleted
   * (`404`), or from a saved document that is gone or in another status. The failed load shows.
   */
  private readonly awayFailed = signal(false);

  private readonly providerId = computed(() => this.currentUser.user()?.providerId);

  /**
   * What the form reads with the Company profile, together, when the Provider id is known: the Job (a new Estimate or
   * Invoice from a Job), the saved Estimate or Invoice (an edit or revise form), or nothing more (from a list).
   */
  protected readonly data = rxResource({
    params: () => {
      const providerId = this.providerId();
      return providerId ? { jobId: this.routeJobId, providerId } : undefined;
    },
    stream: ({ params }): Observable<FormData> =>
      this.editsSaved()
        ? forkJoin({
            saved: this.readSaved(),
            profile: this.documents.profile(params.providerId),
          })
        : this.spec.reads === 'profile'
          ? forkJoin({ profile: this.documents.profile(params.providerId) })
          : forkJoin({
              // Marked, so `jobGone` knows the Job read failed, not the profile read (#634).
              job: this.documents
                .job(params.jobId)
                .pipe(
                  catchError((cause: unknown) =>
                    throwError(() => new JobReadFailure('The Job read failed.', { cause })),
                  ),
                ),
              profile: this.documents.profile(params.providerId),
            }),
  });

  /** The status the saved document must have for this form: a Draft or Not approved Estimate, a Pending Invoice. */
  private readonly requiredStatus = this.spec.requiredStatus;

  /**
   * Where the form goes instead of showing: back to the Job when the Job as read takes no new Estimate or Invoice (the
   * mode's gate), or the saved document's screen, in place of the form, when the Estimate or Invoice as read is not in
   * the status the form needs.
   */
  private readonly awayTarget = computed<AwayTarget | null>(() => {
    if (!this.data.hasValue()) {
      return null;
    }
    const { job, saved } = this.data.value();
    if (saved) {
      return saved.status === this.requiredStatus ? null : { kind: 'saved' };
    }
    return job ? awayTargetOf(job, this.kind) : null;
  });

  /**
   * `/api/me` answered with no Provider id (or failed): nothing can be read, so it is a failed load. A Job that takes
   * no new document, a deleted Job or a deleted saved document keeps the skeleton while the form leaves, or the failed
   * load when it could not.
   */
  protected readonly state = computed<ScreenLoadState>(() => {
    if ((this.currentUser.loaded() && !this.providerId()) || this.awayFailed()) {
      return 'error';
    }
    return this.awayTarget() || this.gone() || this.jobGone()
      ? 'loading'
      : screenStateOf(this.data);
  });

  /** Edit mode: the read answered `404`, the Estimate was deleted elsewhere, so the form leaves (as after a Delete). */
  private readonly gone = computed(
    () => this.editsSaved() && this.data.status() === 'error' && isNotFound(this.data.error()),
  );

  /**
   * A new document from a Job: the Job read when the form opens answered `404 resource.not_found` (by its code, #634,
   * decision C2), the Job was deleted meanwhile (for example on return from Tax & Time zone), so the form goes back to
   * the Job with no toast, which says itself that it no longer exists. A failed profile read, or a bare `404` with no
   * body, stays a failed load with Try again.
   */
  private readonly jobGone = computed(() => {
    if (this.spec.reads !== 'job' || this.data.status() !== 'error') {
      return false;
    }
    const error = this.data.error();
    return error instanceof JobReadFailure && isResourceNotFound(error.cause);
  });

  /** What the sheet shows, from the Job and the profile. */
  protected readonly view = computed(() => {
    const data = this.data.hasValue() ? this.data.value() : undefined;
    if (!data) {
      return null;
    }
    const { job, saved: estimate, profile } = data;
    const chosen = this.chosenJob();
    const company: DocumentSheetCompany = {
      logoUrl: profile.logoUrl ?? undefined,
      businessName: profile.businessName ?? undefined,
      phones: profile.phones ?? [],
      address: profile.address ?? undefined,
    };
    const customer: DocumentSheetCustomer = estimate
      ? {
          name: estimate.customerName,
          address: estimate.address ?? undefined,
          phone: estimate.customerPhone ?? undefined,
        }
      : this.spec.choosesJob
        ? {
            name: chosen?.customerName ?? '',
            address: chosen?.address,
            phone: chosen?.firstPhone,
          }
        : {
            name: job?.customer.name ?? '',
            address: job?.address ?? undefined,
            phone: job?.customer.phone ?? undefined,
          };
    // The saved number and Created date, no chip (layout `estimate_edit_form`).
    const heading: DocumentSheetHeading | null = estimate
      ? { number: estimate.number, createdOn: estimate.createdOn }
      : null;
    const taxSettings: DocumentTaxSettings = {
      name: profile.taxName ?? undefined,
      rate: profile.taxRate ?? 0,
    };
    return {
      company,
      customer,
      comment: this.spec.pinsComment ? estimate?.customerComment?.trim() || undefined : undefined,
      heading,
      title:
        estimate?.jobDescription ??
        (this.spec.choosesJob ? chosen?.description : job?.description) ??
        '',
      // From the Estimates or the Invoices list before a Job is chosen, the For card says where the Customer comes from.
      emptyCustomerText: this.spec.choosesJob && !chosen ? CUSTOMER_AFTER_JOB_TEXT : null,
      taxSettings,
    };
  });

  /**
   * New: the form has Line items (or, from the Estimates or the Invoices list, a chosen Job). Edit and revise: the rows
   * differ from the saved ones; in the edit forms of an Estimate and an Invoice (`countsTaxChange`, #634 case 5) also
   * when the tax rate or name in Settings differs from the saved one (the server copies them again at each edit).
   */
  protected readonly dirty = computed(() =>
    this.editsSaved()
      ? !sameItems(this.items(), this.savedItems()) ||
        // Revise is always saveable and starts from its own rows, so only the edit forms count a Settings change.
        (this.spec.countsTaxChange &&
          taxChanged(this.items(), this.saved(), this.view()?.taxSettings))
      : this.items().length > 0 || this.chosenJob() !== null,
  );
  protected readonly busy = computed(() => this.saving() || this.reloading() || this.deleting());
  /** **Delete** shows on the edit form once the Estimate is read. */
  protected readonly canDelete = computed(() => this.spec.canDelete && this.state() === 'content');
  /**
   * Save is inactive with no rows, as on the new form (an edit that removed every row is for Delete), and from the
   * Estimates list with no Job chosen. Revise ignores `dirty`: it can be saved with no changes, and `dirty` still
   * decides "Discard changes?".
   */
  protected readonly canSave = computed(
    () =>
      this.state() === 'content' &&
      (this.spec.savesUnchanged || this.dirty()) &&
      this.items().length > 0 &&
      (!this.spec.choosesJob || this.chosenJob() !== null),
  );

  /**
   * The Back entry, held while the form has Line items or the picker is open over it (the helper is shared with My
   * Items and the Job screen; Design Note 4.2-T3, decision D).
   */
  private readonly history = new OverlayHistory({
    key: OVERLAY_ENTRY_KEY,
    isOpen: () =>
      this.dirty() || this.pickerItems() !== null || this.deleteOpen() || this.choosingJob(),
    // Back over "Delete this estimate?" or "Set up tax rate" closes it, as Esc does; else it asks "Discard changes?".
    onBack: () => {
      if (this.deleteOpen()) {
        this.closeDelete();
      } else if (this.taxPrompt()) {
        this.closeTaxPrompt();
      } else {
        this.requestClose();
      }
    },
  });

  constructor() {
    this.header.setBell(false);
    this.header.setBack(
      this.spec.back === 'origin'
        ? { label: this.origin.label, url: this.origin.url, run: () => this.requestClose() }
        : this.spec.back === 'saved'
          ? {
              label: DOCUMENT_LABELS[this.kind],
              url: this.savedUrl(),
              run: () => this.requestClose(),
            }
          : { label: 'Job', url: jobUrlOf(this.routeJobId), run: () => this.requestClose() },
    );
    this.destroyRef.onDestroy(() => this.header.clear());
    // The edit form's title is the saved number (layout `estimate_edit_form`); until it is read the route's shows.
    effect(() => {
      const saved = this.saved();
      if (this.editsSaved() && saved) {
        this.header.set(`${DOCUMENT_LABELS[this.kind]} ${saved.number}`, null);
      }
    });
    if (this.editsSaved()) {
      this.restoreEditDraft();
    } else {
      this.restoreDraft();
    }
    // A Job that takes no new document: the form leaves as soon as the Job is read (a navigation, out of the signals).
    effect(() => {
      const target = this.awayTarget();
      if (target) {
        void this.goAway(target);
      }
    });
    // `awayFailed` is read too: `gone` stays `true` across the re-read of Try again, so only the reset of `awayFailed`
    // makes the way back run again (#634).
    effect(() => {
      if (this.gone() && !this.awayFailed()) {
        void this.goGone();
      }
    });
    // The Job was deleted: back to the Job, which says it no longer exists. `awayFailed` is read too: `jobGone` stays
    // `true` across the re-read of Try again, so only the reset of `awayFailed` makes the way back run again.
    effect(() => {
      if (this.jobGone() && !this.awayFailed()) {
        void this.goAway({ kind: 'job' });
      }
    });
    this.followLiveChanges();
  }

  /**
   * Live updates (Story 6.7, live updates T3, decision 8): an edit or revise form follows its saved document (any change
   * of a version above the one it holds, or `Deleted`; `LinkGenerated` keeps the version, so it never counts), a new
   * document's form the `Created` of either kind for its Job (the URL's or the chosen one). With nothing typed it runs
   * #634's re-read at once (`followLiveChange`); with typed changes it shows the amber banner. After each (re)connect,
   * when nothing is replayed, it does the same once it knows of a change: with nothing typed #634's re-read, with typed
   * changes one quiet read that only decides the banner (`changedWhileAway`). It waits while the form's own request is on
   * its way (so its own Save is never taken for a change elsewhere) or something is open over it.
   */
  private followLiveChanges(): void {
    const realtime = this.realtime;
    if (!realtime) {
      return;
    }
    liveRefresh<DocumentChangedEvent>({
      events: this.editsSaved()
        ? realtime.documentChanges(this.kind, this.savedId)
        : this.spec.choosesJob
          ? realtime.documentChanges$
          : realtime.jobChanges(this.routeJobId),
      held: () =>
        this.leavingNow() ||
        this.busy() ||
        this.data.isLoading() ||
        this.choosing() ||
        this.pickerItems() !== null ||
        this.choosingJob() ||
        this.deleteOpen() ||
        this.taxPrompt(),
      catchUp: realtime.catchUp$,
      counts: (event) => this.liveChangeCounts(event),
      run: ({ events }) => this.followLiveChange(events.length > 0),
    });
  }

  /**
   * Whether a live event, decided once the hold has ended, is a change the form does not show: a version above the saved
   * document's as read, or its delete; on a new document's form, a new document of its kind for its Job. Nothing counts
   * while the form shows no content (loading, a failed load, or on its way away).
   */
  private liveChangeCounts(event: DocumentChangedEvent): boolean {
    if (this.state() !== 'content') {
      return false;
    }
    if (this.editsSaved()) {
      const saved = this.saved();
      return (
        !!saved &&
        (event.change === 'Deleted' || (event.version !== null && event.version > saved.version))
      );
    }
    // A new document of either kind: a Job with an Invoice takes no new Estimate, and one with an Estimate no new Invoice
    // from this form, so #634's re-read (`awayTargetOf`) decides, as it does for the form's own kind (manual check, T3).
    const jobId = this.jobId();
    return event.change === 'Created' && jobId !== '' && event.jobId === jobId;
  }

  /**
   * A change elsewhere (live updates T3, decision 8, option E2). Typed changes are never lost and the form never leaves
   * under them: the amber banner, whose Reload and Save work as after a refused Save (#634). With nothing typed, #634's
   * re-read at once (`reload` keeping typed changes): an edit or revise form leaves for the document's screen with the
   * mode's toast when it left the status the form needs, leaves as after a Delete when it is gone, else shows it as read
   * now (Save then sends the new version); a new document's form goes back to its Job with the toast when the Job takes
   * no new document now. After a (re)connect with no event (`heard` false) a change is not known: with nothing typed the
   * same re-read finds it; with typed changes only the banner may show (`changedWhileAway`).
   */
  private async followLiveChange(heard: boolean): Promise<void> {
    if (this.leaving || this.destroyRef.destroyed || (!heard && this.state() !== 'content')) {
      return;
    }
    if (!this.dirty()) {
      await this.reload(heard ? 'heard' : 'away');
      return;
    }
    if (heard || (await this.changedWhileAway())) {
      this.failure.set('conflict');
    }
  }

  /**
   * After a (re)connect over typed changes (live updates T3): one quiet read that is never shown, so nothing typed is
   * dropped and the form never leaves. True when the change it finds is one the banner tells of: the saved document is
   * gone or above the version the form holds, or the Job of a new form takes no new document of its kind now (or is
   * gone). Any other failed read, or a read overtaken by the form's own Save or a way back, is false.
   */
  private async changedWhileAway(): Promise<boolean> {
    let changed: boolean;
    try {
      if (this.editsSaved()) {
        const saved = this.saved();
        changed = !!saved && (await firstValueFrom(this.readSaved())).version > saved.version;
      } else {
        const jobId = this.jobId();
        changed =
          jobId !== '' &&
          awayTargetOf(await firstValueFrom(this.documents.job(jobId)), this.kind) !== null;
      }
    } catch (failure: unknown) {
      changed = isResourceNotFound(failure);
    }
    return changed && !this.sending && !this.leaving && !this.destroyRef.destroyed;
  }

  /**
   * After a read of a live re-read (`live`): something was typed meanwhile, so the form neither leaves nor drops it
   * and shows the amber banner instead; `true` when it did.
   */
  private keptTyped(live: LiveReread | null, changed: boolean): boolean {
    if (live === null || !this.dirty()) {
      return false;
    }
    // After an event the change is known; after a (re)connect only the read can tell, so with nothing found the typed
    // text is kept with no banner (review of PR #699).
    if (live === 'heard' || changed) {
      this.failure.set('conflict');
    }
    return true;
  }

  /**
   * The kept draft comes back when the form opens on its own history entry with the draft mark, for this Job (back from
   * Tax & Time zone); any other open drops it. Its Line items go through `onItemsChange` once the navigation that opens
   * the form has ended, so the Back entry is added after the router has written its own.
   */
  private restoreDraft(): void {
    let items: readonly DocumentLineItem[] | null;
    if (this.spec.choosesJob) {
      // From the Estimates or the Invoices list the draft is found by the mark alone, and brings the chosen Job back too.
      const draft = this.drafts.takeChosen(this.draftMark(), this.kind);
      this.chosenJob.set(draft?.job ?? null);
      if (draft?.job) {
        void this.refreshChosenJob(draft.job.id);
      }
      items = draft?.items ?? null;
    } else {
      items = this.drafts.take(this.routeJobId, this.draftMark(), this.kind);
    }
    if ((!items || items.length === 0) && !this.chosenJob()) {
      return;
    }
    items ??= [];
    this.items.set(items);
    const hold = () => {
      if (!this.destroyRef.destroyed && !this.leaving && this.items() === items) {
        this.onItemsChange(items);
      }
    };
    if (!this.router.currentNavigation()) {
      hold();
      return;
    }
    const done = this.pendingTasks.add();
    this.router.events
      .pipe(
        filter(
          (event) =>
            event instanceof NavigationEnd ||
            event instanceof NavigationCancel ||
            event instanceof NavigationError ||
            event instanceof NavigationSkipped,
        ),
        take(1),
        takeUntilDestroyed(this.destroyRef),
        finalize(done),
      )
      .subscribe(hold);
  }

  /**
   * Edit mode: the kept draft (the typed rows, kept on Go to Settings) comes back when the form opens on its own history
   * entry with the draft mark, for this Job; any other open drops it. It is used once the Estimate is read, and the Back
   * entry is added when the restored rows differ from the saved ones.
   */
  private restoreEditDraft(): void {
    const items = this.drafts.take(this.routeJobId, this.draftMark(), this.kind);
    this.restoredItems = items && items.length > 0 ? items : null;
    effect(() => {
      if (this.saved() && this.dirty()) {
        untracked(() => this.syncHistory());
      }
    });
  }

  /**
   * The draft mark of the history entry the form opens on. An in-app navigation (a tap, not the first navigation) is a
   * new entry and carries its own state only; a Back or Forward (and a reload) reads the browser entry's state, as the
   * Job screen's `openedFromHome` does.
   */
  private draftMark(): unknown {
    const state = openingStateOf(this.router, this.location);
    return isObject(state) ? state[DRAFT_KEYS[this.kind]] : undefined;
  }

  /**
   * The sheet changed a quantity or removed a row: the Back entry is held while there are rows or the picker is open,
   * and a refused Save's banner closes (the rows are no longer the ones that were refused).
   */
  protected onItemsChange(items: readonly DocumentLineItem[]): void {
    this.items.set(items);
    this.closeRefusal();
    this.chooseFailed.set(false);
    this.syncHistory();
  }

  private closeRefusal(): void {
    if (this.failure() === 'refused') {
      this.failure.set(null);
    }
  }

  private syncHistory(): void {
    if (this.dirty() || this.pickerItems() !== null || this.deleteOpen() || this.choosingJob()) {
      this.history.enter();
    } else {
      this.history.leave();
    }
  }

  /**
   * **Choose items**: My Items is read on each tap (an item saved in the picker shows next time), then the picker opens
   * with the room left. A failed read shows its banner with Try again, which taps again. A second tap while a read is
   * on the way is ignored, and an answer that comes after the page has left opens nothing.
   */
  protected async chooseItems(): Promise<void> {
    if (
      this.choosing() ||
      this.pickerItems() !== null ||
      this.choosingJob() ||
      this.leaving ||
      this.sending ||
      this.roomLeft() <= 0
    ) {
      return;
    }
    this.choosing.set(true);
    this.chooseFailed.set(false);
    let list: readonly PickerItem[];
    try {
      list = await firstValueFrom(this.catalogItems.list());
    } catch {
      if (!this.destroyRef.destroyed) {
        this.chooseFailed.set(true);
        this.choosing.set(false);
      }
      return;
    }
    if (this.destroyRef.destroyed) {
      return;
    }
    this.choosing.set(false);
    if (this.leaving || this.sending || this.roomLeft() <= 0) {
      return;
    }
    this.pickerItems.set(list);
    this.history.enter();
  }

  /** The picker's answer: Save adds a row for each item at the end; Cancel, ✕, Esc and the scrim add nothing. */
  protected onPicked(result: ItemPickerResult): void {
    this.pickerItems.set(null);
    if (result.kind === 'added' && result.items.length > 0) {
      const rows = result.items.map((item) => lineItemOf(item, newRowId()));
      this.items.update((items) => [...items, ...rows]);
      this.closeRefusal();
    }
    // The entry of the open picker stays for the rows; with none it is given back. Never `enter()` here: on Back the
    // helper adds the entry again itself while the form has rows.
    this.history.leave();
  }

  /** Try again of a failed load: `/api/me` again when it gave no Provider id, else the Job and the profile. */
  protected retryLoad(): void {
    if (!this.providerId()) {
      void this.currentUser.reload();
    } else {
      this.awayFailed.set(false);
      this.data.reload();
    }
  }

  /**
   * "‹ back" of the header and Back: with the picker open, close it as its ✕ does (or ask "Discard changes?" in its
   * Add new item form); else close the form, or ask "Discard changes?" first when there are Line items.
   */
  private requestClose(): void {
    // `choosingJob` is the truth, not the view child, as for the picker below.
    if (this.choosingJob()) {
      const sheet = this.jobPicker();
      if (sheet) {
        sheet.requestClose();
      } else {
        this.closeChooseJob();
      }
      return;
    }
    // `pickerItems` is the truth, not the view child: that one updates with the next change detection.
    if (this.pickerItems() !== null) {
      const picker = this.picker();
      if (picker) {
        picker.requestClose();
      } else {
        this.onPicked({ kind: 'closed' });
      }
      return;
    }
    this.footer()?.requestClose();
  }

  /** Cancel or "‹ back" with no changes, and Discard: to where the mode closes to (`closesTo`). */
  protected close(): void {
    if (this.leaving) {
      return;
    }
    this.leaving = true;
    this.drafts.drop();
    void this.leave(() => {
      switch (this.spec.closesTo) {
        case 'saved':
          return this.backToSaved();
        case 'origin':
          return this.backToOrigin();
        case 'job':
          return this.backToJob();
      }
    });
  }

  /**
   * The Job field (from the Estimates or the Invoices list): Choose job opens over the form with its Back entry; it
   * reads the Jobs itself. Nothing while the form is leaving or saving, or while something else is open over it.
   */
  protected openChooseJob(): void {
    if (
      !this.spec.choosesJob ||
      this.choosingJob() ||
      this.pickerItems() !== null ||
      this.choosing() ||
      this.leaving ||
      this.sending
    ) {
      return;
    }
    this.showChooseJob();
  }

  private showChooseJob(): void {
    this.choosingJob.set(true);
    this.history.enter();
  }

  /**
   * Back from Tax & Time zone with a chosen Job: the Job is read again, so the title and the For card show what Save
   * will copy, as the form from a Job reads its Job when it opens (Choose job's list item may be old by now). A failed
   * read keeps what was shown: Save checks the Job anyway.
   */
  private async refreshChosenJob(id: string): Promise<void> {
    try {
      const job = await firstValueFrom(this.documents.job(id));
      if (!this.destroyRef.destroyed && this.chosenJob()?.id === id) {
        this.chosenJob.set(jobChoiceFromJob(job));
      }
    } catch {
      // Kept as it was.
    }
  }

  /** A Job was chosen: it replaces any Job chosen before; the Line items stay. */
  protected onJobChosen(job: JobChoice): void {
    this.choosingJob.set(false);
    this.chosenJob.set(job);
    // The entry stays: a chosen Job counts as a change.
    this.history.leave();
  }

  /** ✕, Esc, the scrim or Back of Choose job: the form stays as it was. */
  protected closeChooseJob(): void {
    this.choosingJob.set(false);
    this.history.leave();
  }

  /** ✕, Esc or the scrim of "Set up tax rate": the form stays as it was. */
  protected closeTaxPrompt(): void {
    this.taxPrompt.set(false);
  }

  /**
   * **Go to Settings** of "Set up tax rate": with no "Discard changes?", the Back entry is given back, the Line items are
   * kept with the draft mark on the form's own history entry, and Tax & Time zone opens with "‹ Estimate". When that
   * navigation does not happen, the draft and the mark are dropped, the form works again and the pop-up shows again.
   */
  protected goToSettings(): void {
    if (this.leaving || this.sending || this.reloading()) {
      return;
    }
    this.leaving = true;
    this.taxPrompt.set(false);
    void this.leave(async () => {
      const path = this.location.path(true);
      const id = this.spec.choosesJob
        ? this.drafts.keepChosen(this.chosenJob(), this.items(), this.kind)
        : this.drafts.keep(this.routeJobId, this.items(), this.kind);
      const state = this.location.getState();
      this.location.replaceState(path, '', {
        ...(isObject(state) ? state : {}),
        [DRAFT_KEYS[this.kind]]: id,
      });
      const target: ReturnTarget = { label: DOCUMENT_LABELS[this.kind], url: path };
      const went = await this.router
        .navigateByUrl(TAX_SETTINGS_URL, { state: returnStateOf(target) })
        .catch(() => false);
      if (!went) {
        this.drafts.drop();
        if (!this.destroyRef.destroyed) {
          this.location.replaceState(path, '', state);
          this.taxPrompt.set(true);
        }
      }
      return went;
    });
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void this.save();
  }

  /** Save, and Try again of the save banner: sends the Line items as they are now. */
  protected async save(): Promise<void> {
    if (this.sending || this.leaving || this.reloading() || !this.canSave()) {
      return;
    }
    // A Taxable item and no tax rate: the server would refuse it, so nothing is sent.
    if (this.items().some((item) => item.taxable) && !(this.view()?.taxSettings.rate ?? 0)) {
      this.failure.set(null);
      this.taxPrompt.set(true);
      return;
    }
    // Edit mode sends the version as read: with no Estimate read there is nothing to save.
    const saved = this.saved();
    if (this.editsSaved() && !saved) {
      return;
    }
    this.sending = true;
    this.saving.set(true);
    this.closeRefusal();
    // Only the request is in the try: a navigation that fails after the Estimate is saved is no failed Save.
    let savedId: string;
    try {
      const rows = requestItemsOf(this.items());
      savedId = (await firstValueFrom(this.saveRequest(rows, saved))).id;
    } catch (failure: unknown) {
      if (!this.destroyRef.destroyed) {
        await this.onSaveFailed(failure);
      }
      this.endSave();
      return;
    }
    if (!this.destroyRef.destroyed) {
      this.drafts.drop();
      if (this.spec.savesTo === 'saved') {
        this.leaving = true;
        await this.leave(() => this.backToSaved());
      } else if (this.spec.savesTo === 'origin') {
        // Back to the list, which reads its documents again, so the new one is on top. When that does not happen, the
        // form starts again empty: the document is saved, so a second Save for the same Job could only be refused.
        this.leaving = true;
        await this.leave(async () => {
          const went = await this.backToOrigin();
          if (!went && !this.destroyRef.destroyed) {
            this.chosenJob.set(null);
            this.items.set([]);
          }
          return went;
        });
      } else if (this.kind === 'invoice') {
        await this.openInvoice(savedId);
      } else {
        await this.openEstimate(savedId);
      }
    }
    this.endSave();
  }

  /**
   * The request of a Save, chosen by the mode: `PUT` of the edit, `POST …/revise` of the revise, `POST` of a new
   * Estimate (from a Job or the Estimates list) or of a new Invoice. Only the saved document's id is used. The edit
   * and the revise are only called with the Estimate as read.
   */
  private saveRequest(
    rows: readonly LineItemRequest[],
    saved: SavedDocument | undefined,
  ): Observable<{ readonly id: string }> {
    switch (this.mode) {
      case 'edit':
        return this.documents.update(this.savedId, saved?.version ?? 0, rows);
      case 'revise':
        return this.documents.revise(this.savedId, saved?.version ?? 0, rows);
      case 'editInvoice':
        return this.documents.updateInvoice(this.savedId, saved?.version ?? 0, rows);
      case 'reviseInvoice':
        return this.documents.reviseInvoice(this.savedId, saved?.version ?? 0, rows);
      case 'new':
      case 'fromList':
        return this.documents.create(this.jobId(), rows);
      case 'newInvoice':
        return this.documents.createInvoice(this.routeJobId, rows);
      case 'invoiceFromList':
        return this.documents.createInvoice(this.jobId(), rows);
      default:
        return unhandledMode(this.mode);
    }
  }

  /** The edit or the revise form of a saved document (an `id` in the URL). */
  private editsSaved(): boolean {
    return this.spec.reads === 'saved';
  }

  private endSave(): void {
    if (!this.destroyRef.destroyed) {
      this.sending = false;
      this.saving.set(false);
    }
  }

  /**
   * **Reload** of the conflict banner: the Job and the profile are read again, as when the form opens (the conflict may
   * come from either). A Job that takes no new document now is left as on open (back to the Job with no banner, as Save
   * does; an Active Job that got an Estimate or an Invoice says why in a toast), even when the profile could not be
   * read; a Job read that answers `404 resource.not_found` (the Job was deleted, #634 decision C2) goes back to the Job
   * with no toast; else the sheet shows both and the banner closes. Any other failed read, a bare `404` with no body
   * included, keeps the banner and the items. `live` (a live update, `followLiveChange`): when something was typed
   * during the read, the form neither leaves nor drops it; it shows the banner after an event (`heard`), and after a
   * (re)connect (`away`) only when the read found a change.
   */
  protected async reload(live: LiveReread | null = null): Promise<void> {
    const providerId = this.providerId();
    if (this.sending || this.leaving || this.reloading() || !providerId) {
      return;
    }
    this.reloading.set(true);
    try {
      if (this.spec.reads === 'saved') {
        await this.reloadSaved(providerId, live);
        return;
      }
      if (this.spec.reads === 'profile') {
        // No Job of the URL to read: the profile alone; the chosen Job is checked by Save.
        const profile = await firstValueFrom(this.documents.profile(providerId));
        if (!this.destroyRef.destroyed) {
          this.data.set({ profile });
          this.failure.set(null);
        }
        return;
      }
      const fresh = await firstValueFrom(
        forkJoin({
          job: this.documents.job(this.routeJobId),
          // The Job alone decides whether the form is left: a failed profile read does not block that.
          profile: this.documents.profile(providerId).pipe(catchError(() => of(null))),
        }),
      );
      const target = awayTargetOf(fresh.job, this.kind);
      if (this.destroyRef.destroyed || this.keptTyped(live, target !== null)) {
        return;
      }
      if (target) {
        await this.leaveFor(target);
        return;
      }
      if (!fresh.profile) {
        return;
      }
      this.data.set({ job: fresh.job, profile: fresh.profile });
      this.failure.set(null);
    } catch (failure: unknown) {
      // The Job was deleted (`404 resource.not_found` by its code; a bare `404` with no body keeps the banner and the
      // items): Reload could never work, so back to the Job, which says it no longer exists. The `reads === 'job'`
      // guard limits this to the Job read of the forms from a Job (their failed profile read is `null` above); the
      // profile-only read of the forms from a list goes through this catch too and keeps the banner. When that
      // navigation does not happen, the banner stays.
      if (
        this.spec.reads === 'job' &&
        isResourceNotFound(failure) &&
        !this.destroyRef.destroyed &&
        !this.keptTyped(live, true)
      ) {
        await this.leaveFor({ kind: 'job' });
      }
      // Any other failed read: the banner stays, and Reload can be tapped again.
    } finally {
      if (!this.destroyRef.destroyed) {
        this.reloading.set(false);
      }
    }
  }

  /** The saved document is gone (`404`): back to where it was opened from, as after a Delete, with no banner and no toast. */
  private async leaveGone(): Promise<void> {
    this.leaving = true;
    this.drafts.drop();
    await this.leave(() => this.appHistory.backTo(this.origin.url, 2));
  }

  /** `leaveGone` for a read that answered `404`; when the navigation does not happen, the failed load shows. */
  private async goGone(): Promise<void> {
    if (this.leaving) {
      return;
    }
    await this.leaveGone();
    if (!this.leaving && !this.destroyRef.destroyed) {
      this.awayFailed.set(true);
    }
  }

  /**
   * **Reload** in edit mode: the saved document and the profile are read again and the sheet shows the saved values
   * (what was typed is dropped). One no longer in the status the form needs leaves for its screen with the mode's toast
   * (`leftStatusToast`, #634), as for `estimate.not_draft` or `invoice.not_pending`; a deleted one (`404`) leaves as
   * after a Delete, with no toast; a failed read of either keeps the banner. `live`: as `reload`'s.
   */
  private async reloadSaved(providerId: string, live: LiveReread | null): Promise<void> {
    let fresh: { saved: SavedDocument; profile: ProviderProfileResponse | null };
    try {
      fresh = await firstValueFrom(
        forkJoin({
          saved: this.readSaved(),
          profile: this.documents.profile(providerId).pipe(catchError(() => of(null))),
        }),
      );
    } catch (failure: unknown) {
      if (isNotFound(failure) && !this.destroyRef.destroyed) {
        if (!this.keptTyped(live, true)) {
          await this.leaveGone();
        }
        return;
      }
      throw failure;
    }
    const held = this.saved();
    const changed =
      fresh.saved.status !== this.requiredStatus || !held || fresh.saved.version > held.version;
    if (this.destroyRef.destroyed || this.keptTyped(live, changed)) {
      return;
    }
    if (fresh.saved.status !== this.requiredStatus) {
      await this.leaveLeftStatus();
      return;
    }
    if (!fresh.profile) {
      return;
    }
    this.data.set({ saved: fresh.saved, profile: fresh.profile });
    this.failure.set(null);
    this.syncHistory();
  }

  private async onSaveFailed(failure: unknown): Promise<void> {
    const problem = failure as Partial<ApiProblemDetails> | undefined;
    const answer = this.modeRefusalOf(failure, problem);
    if (answer) {
      await answer();
      return;
    }
    if (isTaxRateRequired(problem)) {
      this.failure.set(null);
      this.taxPrompt.set(true);
      return;
    }
    const refusal = refusalOf(problem);
    if (refusal) {
      // The row limit in the Invoice's words; every other refusal of the rows reads the same on both documents.
      this.refusedText.set(
        refusal === ApiProblemDetailsCode.Estimate_too_many_items
          ? this.itemsLimitText
          : errorMessageFor(refusal),
      );
      this.failure.set('refused');
      return;
    }
    if (problem?.code === ApiProblemDetailsCode.Resource_changed_elsewhere && this.editsSaved()) {
      // The app stays unstable until the banner or the way back, as `leave` keeps it: nothing settles in between.
      const done = this.pendingTasks.add();
      try {
        const meanwhile = await this.savedMeanwhile();
        if (this.destroyRef.destroyed) {
          return;
        }
        if (meanwhile !== 'unchanged') {
          // The document left the status the form needs (the server checks the version first, and each such change
          // raises it): its screen with the mode's toast, as for `estimate.not_draft`. It was deleted: where it was
          // opened from, as a `404` on Save does. When the way back does not happen, the conflict banner shows, so
          // Reload can be tapped.
          this.failure.set(null);
          await (meanwhile === 'leftStatus' ? this.leaveLeftStatus() : this.leaveGone());
          if (!this.leaving && !this.destroyRef.destroyed) {
            this.failure.set('conflict');
          }
        } else {
          this.failure.set('conflict');
        }
      } finally {
        done();
      }
      return;
    }
    this.failure.set(
      problem?.code === ApiProblemDetailsCode.Resource_changed_elsewhere ? 'conflict' : 'save',
    );
  }

  /**
   * After a Save or a Delete refused with a plain `409` in the edit and revise forms, the saved document is read again
   * (#634): `leftStatus` when it is no longer in the status the form needs, `gone` when the read answers
   * `404 resource.not_found` (deleted meanwhile), else `unchanged`. Any other failed read, a bare `404` with no body
   * included, is `unchanged`: the conflict banner's Reload reads it again.
   */
  private async savedMeanwhile(): Promise<'leftStatus' | 'gone' | 'unchanged'> {
    try {
      const fresh = await firstValueFrom(this.readSaved());
      return fresh.status !== this.requiredStatus ? 'leftStatus' : 'unchanged';
    } catch (failure: unknown) {
      return isResourceNotFound(failure) ? 'gone' : 'unchanged';
    }
  }

  /**
   * The refusals of a Save that each mode answers in its own way (the form leaves, or Choose job opens again): the
   * answer to run, or `null` for a failure every mode shows the same. The new forms from a Job share one answer
   * (#634, decision B1): a locked, taken or deleted Job sends them back to the Job, and only the toast differs by
   * document. The edit and revise forms leave for the saved document's screen with the mode's toast when it left the
   * status they need.
   */
  private modeRefusalOf(
    failure: unknown,
    problem: Partial<ApiProblemDetails> | undefined,
  ): (() => Promise<void>) | null {
    switch (this.mode) {
      case 'new':
      case 'newInvoice': {
        // The Job takes no new document now (Design Notes 4.5-T1 and 5.2-T2; #634): Canceled, Completed, deleted (`404`
        // by its code; a bare `404` with no body is a failed Save with Try again, as from the lists), or it got an
        // Estimate or an Invoice meanwhile. The form closes with no banner and the Job reads itself; a Job taken
        // meanwhile says why in a toast, once the form has left.
        const toastText = jobTakenToastOf(this.kind, problem);
        if (
          !isLocked(problem) &&
          problem?.code !== ApiProblemDetailsCode.Resource_not_found &&
          !toastText
        ) {
          return null;
        }
        return async () => {
          this.failure.set(null);
          this.leaving = true;
          await this.leave(() => this.backToJob());
          // Only once the form has left (`leave` resets `leaving` when it stays): the toast lives in the shell, which
          // outlives this page, so it shows on the Job, never over a form that is still open.
          if (this.leaving && toastText) {
            this.toast.show(toastText, { icon: false });
          }
        };
      }
      case 'edit':
      case 'revise':
        if (isNotDraft(problem) || isNotRevisable(problem) || isInvoiced(problem)) {
          return async () => {
            this.failure.set(null);
            await this.leaveLeftStatus();
          };
        }
        if (isNotFound(failure)) {
          // Deleted elsewhere: "Try again" could never work.
          return async () => {
            this.failure.set(null);
            await this.leaveGone();
          };
        }
        return null;
      case 'editInvoice':
        if (isInvoiceNotPending(problem)) {
          // Not Pending any more: the Invoice screen reads it again, with no banner and the mode's toast.
          return async () => {
            this.failure.set(null);
            await this.leaveLeftStatus();
          };
        }
        if (isNotFound(failure)) {
          // Deleted elsewhere: "Try again" could never work.
          return async () => {
            this.failure.set(null);
            await this.leaveGone();
          };
        }
        return null;
      case 'reviseInvoice':
        if (isInvoiceNotRevisable(problem)) {
          // Not Rejected any more: the Invoice screen reads it again, with no banner and the mode's toast.
          return async () => {
            this.failure.set(null);
            await this.leaveLeftStatus();
          };
        }
        if (isNotFound(failure)) {
          // Deleted elsewhere: "Try again" could never work.
          return async () => {
            this.failure.set(null);
            await this.leaveGone();
          };
        }
        return null;
      case 'fromList':
      case 'invoiceFromList':
        if (
          !isLocked(problem) &&
          !(this.kind === 'invoice'
            ? invoiceTakenOf(problem) !== null
            : problem?.code === ApiProblemDetailsCode.Estimate_already_exists) &&
          problem?.code !== ApiProblemDetailsCode.Resource_not_found
        ) {
          return null;
        }
        // The chosen Job was taken, changed or deleted meanwhile: it is cleared and Choose job opens again with a fresh
        // read, so it is gone; the Line items stay. (A deleted Job's 404 would make "Try again" fail for ever.) Only the
        // code counts: on this request `resource.not_found` comes from the Job check alone, while a bare 404 with no
        // body (routing or a proxy, not the Job) is a failed Save with Try again, and the Job stays. For an Invoice the
        // taken codes are `invoice.already_exists` and `invoice.estimate_exists` (Design Note 5.6-T1, data flow 6).
        return () => {
          this.failure.set(null);
          this.chosenJob.set(null);
          this.toast.show(JOB_TAKEN_MESSAGE[this.kind], { icon: false });
          this.showChooseJob();
          return Promise.resolve();
        };
      default:
        return unhandledMode(this.mode);
    }
  }

  /** **Delete** above the footer: "Delete this estimate?" or "Delete this invoice?" opens, with its Back entry. */
  protected askDelete(): void {
    if (!this.spec.canDelete || this.deleteOpen() || this.busy() || this.sending || this.leaving) {
      return;
    }
    this.deleteOpen.set(true);
    this.history.enter();
  }

  /** **Keep estimate** or **Keep invoice**, Esc, the scrim or Back: nothing is sent (the dialog ignores them while busy). */
  protected closeDelete(): void {
    if (!this.deleteOpen() || this.deleting()) {
      return;
    }
    this.deleteOpen.set(false);
    this.history.leave();
  }

  /**
   * **Delete** of the dialog, and Try again of the delete banner: `DELETE ?version=N` once. `204` and `404` (already
   * gone) go to the origin, with no toast; `estimate.not_draft`, `estimate.invoiced` and `invoice.not_pending` go back
   * to the document's screen, which reads again, with the mode's toast (#634); a plain `409` goes back the same way
   * with no toast; anything else shows "Couldn't delete…" with Try again.
   */
  protected async confirmDelete(): Promise<void> {
    const saved = this.saved();
    if (!saved || this.sending || this.leaving || this.reloading()) {
      return;
    }
    this.sending = true;
    this.deleting.set(true);
    this.failure.set(null);
    let gone = false;
    try {
      await firstValueFrom(this.deleteRequest(saved), {
        defaultValue: undefined,
      });
      gone = true;
    } catch (failure: unknown) {
      if (isNotFound(failure)) {
        gone = true;
      } else if (!this.destroyRef.destroyed) {
        await this.onDeleteFailed(failure);
      }
    }
    if (gone && !this.destroyRef.destroyed) {
      this.drafts.drop();
      this.leaving = true;
      // The history is Job → Estimate → form: the origin is two entries back when the recorded entries show it.
      await this.leave(() => this.appHistory.backTo(this.origin.url, 2));
      if (!this.leaving && !this.destroyRef.destroyed) {
        this.deleteOpen.set(false);
        this.history.leave();
      }
    }
    if (!this.destroyRef.destroyed) {
      this.sending = false;
      this.deleting.set(false);
    }
  }

  /**
   * A refused Delete. The document left the status the form needs (`estimate.not_draft`, `estimate.invoiced`,
   * `invoice.not_pending`): its screen reads it again and the mode's toast says why. A plain `409` (the server checks
   * the version first) reads the document again: another status, the same with the toast; deleted
   * (`404 resource.not_found`), where the form was opened from, as after a Delete; else only changed elsewhere, its
   * screen reads it again, with no toast. When the way back does not happen, the dialog closes and
   * the form works again. Anything else: "Couldn't delete…" with Try again.
   */
  private async onDeleteFailed(failure: unknown): Promise<void> {
    const problem = failure as
      (Partial<ApiProblemDetails> & { status?: unknown; code?: unknown }) | undefined;
    const leftStatus = isNotDraft(problem) || isInvoiced(problem) || isInvoiceNotPending(problem);
    if (
      leftStatus ||
      problem?.code === ApiProblemDetailsCode.Resource_changed_elsewhere ||
      problem?.status === 409
    ) {
      // The app stays unstable until the way back, as `leave` keeps it: nothing settles in between.
      const done = this.pendingTasks.add();
      try {
        // A plain `409`: the server checks the version before the status, and every answer of the Customer raises it,
        // so the document is read again to tell a status change or a delete from an edit elsewhere (#634).
        const meanwhile = leftStatus ? 'leftStatus' : await this.savedMeanwhile();
        if (this.destroyRef.destroyed) {
          return;
        }
        if (meanwhile === 'leftStatus') {
          await this.leaveLeftStatus();
        } else if (meanwhile === 'gone') {
          await this.leaveGone();
        } else {
          // Only changed elsewhere: its screen reads it again, with no toast.
          this.leaving = true;
          await this.leave(() => this.backToSaved());
        }
        if (!this.leaving && !this.destroyRef.destroyed) {
          this.deleteOpen.set(false);
          this.history.leave();
        }
      } finally {
        done();
      }
      return;
    }
    this.deleteOpen.set(false);
    this.history.leave();
    this.failure.set('delete');
  }

  /**
   * The Job as read takes no new document, or was deleted: back to the Job; or the saved document is not in the status
   * the form needs: its screen. When the navigation does not happen, the failed load shows.
   */
  private async goAway(target: AwayTarget): Promise<void> {
    if (this.leaving) {
      return;
    }
    await this.leaveFor(target);
    if (!this.leaving && !this.destroyRef.destroyed) {
      this.awayFailed.set(true);
    }
  }

  /**
   * Back to the Job, or the saved document's screen; `leaving` is reset when the navigation does not happen. A target's
   * toast shows once the form has left, never over a form that is still open.
   */
  private async leaveFor(target: AwayTarget): Promise<void> {
    if (target.kind === 'saved') {
      await this.openSaved();
    } else {
      this.leaving = true;
      await this.leave(() => this.backToJob());
      if (this.leaving && target.toast) {
        this.toast.show(target.toast, { icon: false });
      }
    }
  }

  /**
   * Opens the Invoice `id` in place of the form, after the Back entry is given back, so the history ends as Job →
   * Invoice (Design Note 5.2-T2, data flow 5). When that navigation does not happen, the rows are cleared.
   */
  private async openInvoice(id: string): Promise<void> {
    this.leaving = true;
    await this.leave(async () => {
      const went = await this.router
        .navigateByUrl(invoiceUrlOf(this.routeJobId, id), { replaceUrl: true })
        .catch(() => false);
      if (!went && !this.destroyRef.destroyed) {
        // The Invoice is saved, so the form starts again empty and clean: a second Save of the same rows could only
        // be refused (`invoice.already_exists`), as the form from the Estimates list does after its Save.
        this.items.set([]);
      }
      return went;
    });
  }

  /** Opens the new Estimate `id` in place of the form after Save, after the Back entry is given back. */
  private async openEstimate(id: string): Promise<void> {
    this.leaving = true;
    await this.leave(() =>
      this.router.navigateByUrl(estimateUrlOf(this.routeJobId, id), { replaceUrl: true }),
    );
  }

  /**
   * Gives the Back entry back, then runs `go` (a navigation), with the app kept unstable until it has ended: the router
   * answers a history step in a task of its own. When the navigation does not happen (it fails, or resolves `false`),
   * the form works again: `leaving` is reset and the Back entry is held again while there are Line items.
   */
  private async leave(go: () => Promise<boolean>): Promise<void> {
    const done = this.pendingTasks.add();
    try {
      await this.history.exit();
      const went = await go().catch(() => false);
      if (!went && !this.destroyRef.destroyed) {
        this.leaving = false;
        if (this.dirty()) {
          this.history.enter();
        }
      }
    } finally {
      done();
    }
  }

  /**
   * Back to the Job's own entry, or the Job in place of the form when it was opened directly; resolves with the router,
   * `true` when the navigation ended.
   */
  private async backToJob(): Promise<boolean> {
    const ended = firstValueFrom(
      this.router.events.pipe(
        filter(
          (event) =>
            event instanceof NavigationEnd ||
            event instanceof NavigationCancel ||
            event instanceof NavigationError ||
            event instanceof NavigationSkipped,
        ),
      ),
    );
    this.appHistory.back(jobUrlOf(this.routeJobId));
    return (await ended) instanceof NavigationEnd;
  }

  /** From the Estimates list: back to the origin's entry (the list), or the origin in place of the form. */
  private backToOrigin(): Promise<boolean> {
    return this.appHistory.backTo(this.origin.url);
  }

  /**
   * Back to the saved document's own entry (the history stays Job → Estimate or Invoice), or its screen in place of the
   * form when it was opened directly; the screen reads again. Resolves `true` when the navigation ended.
   */
  private backToSaved(): Promise<boolean> {
    return this.appHistory.backTo(this.savedUrl());
  }

  /** The saved document's screen: the Estimate or the Invoice of the URL. */
  private savedUrl(): string {
    return this.kind === 'invoice'
      ? invoiceUrlOf(this.routeJobId, this.savedId)
      : estimateUrlOf(this.routeJobId, this.savedId);
  }

  /**
   * The saved document is not in the status the form needs: back to its screen's own entry, which keeps its return
   * target (such as "‹ Invoices") and leaves no second entry of it, or its screen in place of the form when the form was
   * opened directly; as Reload and `invoice.not_pending` do. With no toast: here it opens on a stale or direct URL.
   */
  private async openSaved(): Promise<void> {
    this.leaving = true;
    await this.leave(() => this.backToSaved());
  }

  /**
   * The saved document left the status the form needs while the form was open (a refused Save or Delete, or Reload;
   * #634 case 4): back to its screen as `openSaved` does, then the mode's toast.
   */
  private async leaveLeftStatus(): Promise<void> {
    await this.openSaved();
    this.showLeftStatusToast();
  }

  /**
   * The mode's `leftStatusToast`, with no icon, only once the form has left (`leave` resets `leaving` when it stays):
   * the toast lives in the shell, so it shows on the document's screen, never over a form that is still open.
   */
  private showLeftStatusToast(): void {
    if (this.leaving && this.spec.leftStatusToast) {
      this.toast.show(this.spec.leftStatusToast, { icon: false });
    }
  }

  /** The read of the saved document of the URL: the Estimate, or the Invoice (Edit invoice). */
  private readSaved(): Observable<SavedDocument> {
    return this.kind === 'invoice'
      ? this.documents.getInvoice(this.savedId)
      : this.documents.get(this.savedId);
  }

  /** The `DELETE` of the saved document as read, with its version. */
  private deleteRequest(saved: SavedDocument): Observable<void> {
    return this.kind === 'invoice'
      ? this.documents.deleteInvoice(saved.id, saved.version)
      : this.documents.delete(saved.id, saved.version);
  }
}

/**
 * `canAddEstimate` is the only gate of the Estimate form (Design Note 4.5-T1), `canAddInvoice` the Invoice form's
 * (Design Note 5.2-T2): a Job it allows takes the form. A Job it refuses always goes back to itself (#634, decision A1:
 * one rule for opening, Reload and a stale screen, for both documents); an Active one that got a document says why
 * with the toast "This job already has an estimate." or "This job already has an invoice.", a Canceled or Completed one
 * does not.
 */
function awayTargetOf(job: JobResponse, kind: DocumentKind): AwayTarget | null {
  if (kind === 'invoice') {
    if (canAddInvoice(job.status, !!job.estimate, !!job.invoice)) {
      return null;
    }
    // An Active Job that got a document meanwhile says why, as Save's refusals do; a Canceled or Completed one does not.
    const toast =
      job.status !== JobStatus.Active
        ? undefined
        : job.estimate
          ? ERROR_MESSAGES[ApiProblemDetailsCode.Invoice_estimate_exists]
          : job.invoice
            ? ERROR_MESSAGES[ApiProblemDetailsCode.Invoice_already_exists]
            : undefined;
    return { kind: 'job', toast };
  }
  if (canAddEstimate(job.status, !!job.estimate, !!job.invoice)) {
    return null;
  }
  // An Active Job with an Estimate or an Invoice says why, as the Save refusals (`estimate.already_exists`,
  // `job.invoiced`) and the Invoice form's open do; a Canceled or Completed one does not.
  const toast =
    job.status !== JobStatus.Active
      ? undefined
      : job.estimate
        ? ERROR_MESSAGES[ApiProblemDetailsCode.Estimate_already_exists]
        : job.invoice
          ? ERROR_MESSAGES[ApiProblemDetailsCode.Job_invoiced]
          : undefined;
  return { kind: 'job', toast };
}

/**
 * The first Line item code of a refused Save (`400 validation.failed`): `estimate.too_many_items` or
 * `estimate.items_required` on `items`, or an `estimate.item_*` code on `items[i]`; `undefined` for any other failure,
 * so a code of another story (such as the tax rate) is not shown as a Line item problem.
 */
function refusalOf(problem: Partial<ApiProblemDetails> | undefined): string | undefined {
  if (problem?.code !== ApiProblemDetailsCode.Validation_failed) {
    return undefined;
  }
  const errors = Array.isArray(problem.errors) ? problem.errors : [];
  return errors
    .map((fieldError) => fieldError?.code as unknown)
    .find(
      (code): code is string =>
        typeof code === 'string' &&
        (code === ApiProblemDetailsCode.Estimate_items_required ||
          code === ApiProblemDetailsCode.Estimate_too_many_items ||
          code.startsWith('estimate.item_')),
    );
}

/**
 * The toast of a new Invoice refused because the Job got a document meanwhile (Design Note 5.2-T2, data flow 6):
 * "This job already has an estimate." for `invoice.estimate_exists` on `jobId`, "This job already has an invoice."
 * for `409 invoice.already_exists`; `null` for any other failure.
 */
function invoiceTakenOf(problem: Partial<ApiProblemDetails> | undefined): string | null {
  if (hasJobIdCode(problem, ApiFieldErrorCode.Invoice_estimate_exists)) {
    return ERROR_MESSAGES[ApiProblemDetailsCode.Invoice_estimate_exists];
  }
  if (problem?.code === ApiProblemDetailsCode.Invoice_already_exists) {
    return ERROR_MESSAGES[ApiProblemDetailsCode.Invoice_already_exists];
  }
  return null;
}

/**
 * The toast of a new document from a Job refused because the Job got a document meanwhile (#634, decision B1), the
 * same toast as when the form opens or reloads on such a Job: for an Estimate "This job already has an estimate." on
 * `409 estimate.already_exists` and "This job already has an invoice." on `job.invoiced` on `jobId`; for an Invoice
 * `invoiceTakenOf` (the server never answers a new Invoice with `job.invoiced`); `null` for any other failure.
 */
function jobTakenToastOf(
  kind: DocumentKind,
  problem: Partial<ApiProblemDetails> | undefined,
): string | null {
  if (kind === 'invoice') {
    return invoiceTakenOf(problem);
  }
  if (problem?.code === ApiProblemDetailsCode.Estimate_already_exists) {
    return ERROR_MESSAGES[ApiProblemDetailsCode.Estimate_already_exists];
  }
  if (hasJobIdCode(problem, ApiFieldErrorCode.Job_invoiced)) {
    return ERROR_MESSAGES[ApiProblemDetailsCode.Job_invoiced];
  }
  return null;
}

/** The Job read of a new form from a Job failed when the form opened; `cause` is what the read threw (#634). */
class JobReadFailure extends Error {}

/**
 * The Job or the saved document was deleted: `404 resource.not_found` by its code (#634, decision C2). A bare `404`
 * with no body (routing or a proxy, not the record) is not, as for Save.
 */
function isResourceNotFound(error: unknown): boolean {
  return problemOf(error)?.['code'] === ApiProblemDetailsCode.Resource_not_found;
}

/** A `400 validation.failed` with one of `LOCKED_CODES` on `jobId`. */
function isLocked(problem: Partial<ApiProblemDetails> | undefined): boolean {
  return LOCKED_CODES.some((code) => hasJobIdCode(problem, code));
}

/** A `400 validation.failed` with `code` on the field `field`; any other body shape (no `errors`, not a list) is `false`. */
function hasFieldCode(
  problem: Partial<ApiProblemDetails> | undefined,
  field: string,
  code: ApiFieldErrorCode,
): boolean {
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (Array.isArray(problem.errors) ? problem.errors : []).some(
      (fieldError) => fieldError?.field === field && fieldError.code === code,
    )
  );
}

/** A `400 validation.failed` with `code` on `jobId`. */
function hasJobIdCode(
  problem: Partial<ApiProblemDetails> | undefined,
  code: ApiFieldErrorCode,
): boolean {
  return hasFieldCode(problem, 'jobId', code);
}

/** A `400 validation.failed` with `estimate.not_draft` on `id`: the Estimate is not a Draft any more. */
function isNotDraft(problem: Partial<ApiProblemDetails> | undefined): boolean {
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (Array.isArray(problem.errors) ? problem.errors : []).some(
      (fieldError) =>
        fieldError?.field === 'id' && fieldError.code === ApiFieldErrorCode.Estimate_not_draft,
    )
  );
}

/** A `400 validation.failed` with `estimate.not_revisable` on `id`: the Estimate is not Not approved any more. */
function isNotRevisable(problem: Partial<ApiProblemDetails> | undefined): boolean {
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (Array.isArray(problem.errors) ? problem.errors : []).some(
      (fieldError) =>
        fieldError?.field === 'id' && fieldError.code === ApiFieldErrorCode.Estimate_not_revisable,
    )
  );
}

/**
 * A `400 validation.failed` with `estimate.invoiced` on `id`: the Estimate's Job has an Invoice (Design Note 5.1-T1), so it is
 * locked like an Estimate that is not a Draft.
 */
function isInvoiced(problem: Partial<ApiProblemDetails> | undefined): boolean {
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (Array.isArray(problem.errors) ? problem.errors : []).some(
      (fieldError) =>
        fieldError?.field === 'id' && fieldError.code === ApiFieldErrorCode.Estimate_invoiced,
    )
  );
}

/**
 * A `400 validation.failed` with `invoice.not_pending` on `id`: the Invoice is not Pending any more (5.7/5.8-T1), so
 * it can't be changed or deleted.
 */
function isInvoiceNotPending(problem: Partial<ApiProblemDetails> | undefined): boolean {
  return hasFieldCode(problem, 'id', ApiFieldErrorCode.Invoice_not_pending);
}

/**
 * A `400 validation.failed` with `invoice.not_revisable` on `id` (5.10/5.11-T1): the Invoice is not Rejected any more, so
 * it can't be revised.
 */
function isInvoiceNotRevisable(problem: Partial<ApiProblemDetails> | undefined): boolean {
  return hasFieldCode(problem, 'id', ApiFieldErrorCode.Invoice_not_revisable);
}

/** A `400 validation.failed` with `estimate.tax_rate_required` on `items`: the tax rate is not set up. */
function isTaxRateRequired(problem: Partial<ApiProblemDetails> | undefined): boolean {
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (Array.isArray(problem.errors) ? problem.errors : []).some(
      (fieldError) =>
        fieldError?.field === 'items' &&
        fieldError.code === ApiFieldErrorCode.Estimate_tax_rate_required,
    )
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
