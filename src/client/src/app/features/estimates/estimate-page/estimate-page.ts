import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { isNotFound } from '../../../api/api-errors';
import { JOB_STATUS_SAVE_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  ApiFieldErrorCode,
  ApiProblemDetails,
  ApiProblemDetailsCode,
  EstimateStatus,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { ESTIMATES_LIST_URL } from '../../../shared/estimates/estimate-urls';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import { estimateStatusLook } from '../../../shared/estimates/estimate-statuses';
import { formatDate } from '../../../shared/formatting/formatting';
import { openingStateOf } from '../../../shared/history/opening-state';
import { returnStateOf, originOf } from '../../../shared/history/return-target';
import { routeParam } from '../../../shared/history/route-param';
import { jobUrlOf } from '../../../shared/jobs/job-url';
import { Banner } from '../../../shared/ui/banner/banner';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { EstimateService } from '../estimate.service';
import { DocumentComment } from '../../../shared/documents/document-comment/document-comment';
import { DocumentFooter } from '../../../shared/documents/document-footer/document-footer';
import { DocumentLinkField } from '../../../shared/documents/document-link-field/document-link-field';
import {
  DocumentSheet,
  DocumentSheetCompany,
  DocumentSheetCustomer,
  DocumentSheetHeading,
  DocumentStoredTotals,
} from '../../../shared/documents/document-sheet/document-sheet';
import { DOCUMENT_LOAD_ERROR_MESSAGE } from '../../../shared/documents/document-views';
import { estimateEditUrlOf, estimateReviseUrlOf } from '../estimate-views';

/** The words of a toast and a banner (Design Note 4.6-T2 build, decisions 2 and 3). */
const LINK_COPIED_MESSAGE = 'Link copied.';

/**
 * The saved Estimate at `/jobs/:jobId/estimates/:id` (Design Notes 4.1-T2 build and 4.6-T2 build; layouts
 * `layouts/estimate-screen/`): read-only, the worded back of the return target ("‹ Job", or "‹ Estimates" on a row of
 * its own) and "Estimate E-0001" centred, no bell. Under the header: the status chip, the Customer's quoted comment on
 * a Rejected Estimate, the shared Estimate sheet (with "Approved on" under Total on an Approved one), then the footer
 * in the sticky action bar above the tab bar.
 *
 * A Draft Estimate (shown as "Pending") has **Edit** on the right of the header (Design Note 4.4-T2): it opens
 * `…/edit` as a new entry and passes on the return target this screen was opened with (else the Job), where Delete
 * returns to. Approved, Rejected and Canceled have none.
 *
 * The footer: **Generate link** sends `POST /api/estimates/{id}/link` once and shows the answer (no second read); when
 * the Estimate changed elsewhere or is gone it is read again, with no banner; any other failure shows "Couldn't
 * save…" with **Try again**. **Copy link** writes the link to the clipboard: "Link copied." or, when the browser
 * refuses, the link in a read-only field under the sheet until the screen is left. **Revise** opens the revise form
 * (4.11-T2) at `…/revise` as a new entry, with the return target this screen was opened with. The link is never logged.
 *
 * States: a skeleton after 300 ms, "Couldn't load. Check your signal and try again." with **Try again**, which reads
 * the Estimate again.
 */
@Component({
  selector: 'app-estimate-page',
  imports: [
    Banner,
    DocumentComment,
    DocumentFooter,
    DocumentLinkField,
    DocumentSheet,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    StatusChip,
  ],
  template: `
    <div class="page">
      <app-screen-state [state]="state()" [errorText]="loadErrorText" (retry)="estimate.reload()">
        <ng-template appScreenSkeleton>
          <app-skeleton class="sheet-skeleton" />
        </ng-template>
        <ng-template appScreenContent>
          @if (view(); as v) {
            @if (failed() && v.status === draft && !v.link) {
              <app-banner
                #failureBanner
                class="banner"
                variant="danger"
                announce="alert"
                actionLabel="Try again"
                [busy]="generating()"
                (action)="generate()"
                >{{ saveErrorText }}</app-banner
              >
            }
            <div class="status">
              <app-status-chip [word]="v.look.word" [family]="v.look.family" />
            </div>
            @if (v.comment; as comment) {
              <app-document-comment
                class="comment"
                [customerName]="v.customer.name"
                [comment]="comment"
              />
            }
            <app-document-sheet
              [company]="v.company"
              [heading]="v.heading"
              [title]="v.title"
              [customer]="v.customer"
              [items]="v.items"
              [stored]="v.stored"
              [approvedOn]="v.approvedOn"
            />
            <!-- After a refused copy: under the sheet, so it scrolls with the page (QA fixes, R3). -->
            @if (copyFailed() && v.status === draft && v.link; as link) {
              <app-document-link-field class="link-field" [link]="link" />
            }
          }
        </ng-template>
      </app-screen-state>
    </div>
    @if (view(); as v) {
      <app-document-footer
        [status]="v.status"
        [link]="v.link"
        [worksUntil]="v.worksUntil"
        [generating]="generating() || estimate.isLoading()"
        (generateRequested)="generate()"
        (copyRequested)="copyLink()"
        (reviseRequested)="revise()"
      />
    }
  `,
  styleUrl: './estimate-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatePage {
  private readonly estimates = inject(EstimateService);
  private readonly route = inject(ActivatedRoute);
  private readonly header = inject(ScreenHeaderService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly clipboard = inject(ClipboardService);
  /** In the shell only: without it (outside the shell, some tests) the browser's time zone is used. */
  private readonly currentUser = inject(CurrentUserService, { optional: true });
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly jobId = routeParam(this.route.snapshot, 'jobId');
  /** Where the Estimate was opened from (the Job's row or the Estimates list). */
  private readonly origin = originOf(openingStateOf(this.router, inject(Location)), this.jobId);

  private readonly failureBanner = viewChild<Banner>('failureBanner');
  private readonly footer = viewChild(DocumentFooter);
  private readonly linkField = viewChild(DocumentLinkField);

  protected readonly draft = EstimateStatus.Draft;

  protected readonly loadErrorText = DOCUMENT_LOAD_ERROR_MESSAGE;
  protected readonly saveErrorText = JOB_STATUS_SAVE_ERROR_MESSAGE;

  /** Generate link is on its way. */
  private readonly generatingState = signal(false);
  protected readonly generating = this.generatingState.asReadonly();
  /** The last Generate link failed for a reason Try again can fix. */
  private readonly failedState = signal(false);
  protected readonly failed = this.failedState.asReadonly();
  /**
   * A Copy link was refused on this screen: the link shows in a read-only field under the sheet until the screen is
   * left.
   */
  private readonly copyFailedState = signal(false);
  protected readonly copyFailed = this.copyFailedState.asReadonly();

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly estimate = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.estimates.get(params),
  });

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.estimate));

  /** What the screen shows, from the answer. */
  protected readonly view = computed(() => {
    const estimate = this.estimate.hasValue() ? this.estimate.value() : undefined;
    if (!estimate) {
      return null;
    }
    const company: DocumentSheetCompany = {
      logoUrl: estimate.company.logoUrl ?? undefined,
      businessName: estimate.company.businessName ?? undefined,
      phones: estimate.company.phones ?? [],
      address: estimate.company.address ?? undefined,
    };
    const heading: DocumentSheetHeading = {
      number: estimate.number,
      createdOn: estimate.createdOn,
    };
    const customer: DocumentSheetCustomer = {
      name: estimate.customerName,
      address: estimate.address ?? undefined,
      phone: estimate.customerPhone ?? undefined,
    };
    // The totals the server stored, as they are: never worked out again (Design Note 4.3-T2 build, B1).
    const stored: DocumentStoredTotals = {
      subtotal: estimate.subtotal,
      taxName: estimate.taxName ?? undefined,
      taxRate: estimate.taxRate ?? undefined,
      tax: estimate.tax ?? undefined,
      total: estimate.total,
    };
    const link = estimate.link || null;
    return {
      status: estimate.status,
      look: estimateStatusLook(estimate.status),
      comment:
        estimate.status === EstimateStatus.NotApproved
          ? estimate.customerComment?.trim() || null
          : null,
      company,
      heading,
      customer,
      title: estimate.jobDescription,
      items: estimate.items,
      stored,
      approvedOn: estimate.status === EstimateStatus.Approved ? estimate.approvedOn || null : null,
      link,
      worksUntil: link
        ? worksUntilOf(estimate.linkExpiresAt, this.currentUser?.timeZoneId() ?? undefined)
        : null,
    };
  });

  constructor() {
    this.header.setBell(false);
    const jobUrl = jobUrlOf(this.jobId);
    this.header.setBack({
      label: this.origin.label,
      url: this.origin.url,
      // Any return target but the Job puts the worded back on a row of its own (layout `estimate_from_list`).
      ...(this.origin.url === jobUrl ? {} : { stacked: true }),
    });
    // Opened from Estimates & Invoices: the tab bar shows More, the list's tab (layout `estimate_from_list`).
    if (this.origin.url.startsWith(ESTIMATES_LIST_URL)) {
      this.header.setActiveTab('more');
    }
    effect(() => {
      const estimate = this.estimate.hasValue() ? this.estimate.value() : undefined;
      this.header.set(
        estimate ? `Estimate ${estimate.number}` : null,
        estimate?.status === EstimateStatus.Draft
          ? { label: 'Edit', run: () => this.edit(estimate.id) }
          : null,
      );
    });
    this.destroyRef.onDestroy(() => this.header.clear());
  }

  /**
   * **Generate link** and **Try again** of its banner: one request at a time; the answer replaces the screen's
   * Estimate.
   */
  protected async generate(): Promise<void> {
    const estimate = this.estimate.hasValue() ? this.estimate.value() : undefined;
    if (!estimate || this.generatingState()) {
      return;
    }
    this.generatingState.set(true);
    try {
      const answer = await firstValueFrom(this.estimates.generateLink(estimate.id));
      if (this.destroyRef.destroyed) {
        return;
      }
      this.failedState.set(false);
      this.estimate.set(answer);
      // The tapped button is replaced by Copy link: the focus goes there, not to the page.
      afterNextRender(() => this.footer()?.focusCopy(), { injector: this.injector });
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      if (readsAgain(error)) {
        // The Estimate is not what the screen showed, or is gone: it is read again and shown as it is, no banner.
        this.failedState.set(false);
        this.estimate.reload();
        return;
      }
      this.failedState.set(true);
      afterNextRender(() => this.failureBanner()?.focus(), { injector: this.injector });
    } finally {
      this.generatingState.set(false);
    }
  }

  /** **Copy link**: the toast, or the link in a read-only field when the browser refuses. Nothing is sent. */
  protected async copyLink(): Promise<void> {
    const link = this.view()?.link;
    if (!link) {
      return;
    }
    // No `await` before this call: Safari refuses the clipboard once the tap's user gesture is lost.
    const copied = await this.clipboard.copy(link);
    if (this.destroyRef.destroyed) {
      return;
    }
    if (copied) {
      this.toast.show(LINK_COPIED_MESSAGE);
    } else {
      this.copyFailedState.set(true);
      // The hint and the field appear under the sheet: the focus goes to the field, which selects the whole link, and
      // both are scrolled into view.
      afterNextRender(() => this.linkField()?.focus(), { injector: this.injector });
    }
  }

  /** **Revise** of a Rejected Estimate: the revise form (4.11-T2), with this screen's return target in the state. */
  protected revise(): void {
    const id = this.id();
    if (id) {
      void this.router.navigateByUrl(estimateReviseUrlOf(this.jobId, id), {
        state: returnStateOf(this.origin),
      });
    }
  }

  /** **Edit** in the header: the edit form, with this screen's return target in the state. */
  private edit(id: string): void {
    void this.router.navigateByUrl(estimateEditUrlOf(this.jobId, id), {
      state: returnStateOf(this.origin),
    });
  }
}

/**
 * "MM/DD/YYYY" of `expiresAt` in `timeZone` (the Provider's), or in the browser's zone when there is none or the
 * browser doesn't know it; `null` when there is no valid moment.
 */
function worksUntilOf(expiresAt: string | undefined, timeZone: string | undefined): string | null {
  if (!expiresAt) {
    return null;
  }
  const instant = new Date(expiresAt);
  if (Number.isNaN(instant.getTime())) {
    return null;
  }
  try {
    return formatDate(instant, timeZone);
  } catch {
    return formatDate(instant);
  }
}

/**
 * A failure of Generate link that means the screen is out of date: `400 validation.failed` with `estimate.not_draft`,
 * `409` (changed elsewhere) or `404` (gone). The screen reads the Estimate again.
 */
function readsAgain(error: unknown): boolean {
  if (isNotFound(error)) {
    return true;
  }
  const cause = (error as { cause?: unknown } | undefined)?.cause ?? error;
  if (cause instanceof SwaggerException) {
    return cause.status === 409;
  }
  const problem = cause as Partial<ApiProblemDetails> | undefined;
  if (
    problem?.code === ApiProblemDetailsCode.Resource_changed_elsewhere ||
    problem?.status === 409
  ) {
    return true;
  }
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (Array.isArray(problem.errors) ? problem.errors : []).some(
      (fieldError) => fieldError?.code === ApiFieldErrorCode.Estimate_not_draft,
    )
  );
}
