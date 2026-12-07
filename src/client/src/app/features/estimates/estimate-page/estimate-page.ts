import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { EstimateStatus } from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { openingStateOf } from '../../../shared/history/opening-state';
import { returnStateOf } from '../../../shared/history/return-target';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { EstimateService } from '../estimate.service';
import {
  EstimateSheet,
  EstimateSheetCompany,
  EstimateSheetCustomer,
  EstimateSheetHeading,
  EstimateStoredTotals,
} from '../estimate-sheet/estimate-sheet';
import {
  ESTIMATE_LOAD_ERROR_MESSAGE,
  estimateEditUrlOf,
  jobUrlOf,
  originOf,
  routeParam,
} from '../estimate-views';

/**
 * The saved Estimate at `/jobs/:jobId/estimates/:id` (Design Note 4.1-T2 build; layout `estimate_saved`): read-only,
 * "‹ Job" and "Estimate" centred, no bell, the tab bar with Jobs active, and the Estimate sheet with the number, the
 * status chip and the Created date, the company block read live, the copied Customer block, the Line items and the
 * totals the server stored. Opened after Save (in place of the form) and from the Job's Estimate row. "‹ Job" goes
 * back through the history, or opens the Job when the screen was opened directly.
 *
 * A Draft Estimate (shown as "Pending") has **Edit** on the right of the header (Design Note 4.4-T2): it opens
 * `…/edit` as a new entry and passes on the return target this screen was opened with (else the Job), where Delete
 * returns to. Approved, Not approved and Canceled have none.
 *
 * States: a skeleton after 300 ms, "Couldn't load. Check your signal and try again." with **Try again**, which reads
 * the Estimate again.
 */
@Component({
  selector: 'app-estimate-page',
  imports: [EstimateSheet, ScreenContent, ScreenSkeleton, ScreenState, Skeleton],
  template: `
    <div class="page">
      <app-screen-state [state]="state()" [errorText]="loadErrorText" (retry)="estimate.reload()">
        <ng-template appScreenSkeleton>
          <app-skeleton class="sheet-skeleton" />
        </ng-template>
        <ng-template appScreenContent>
          @if (view(); as v) {
            <app-estimate-sheet
              [company]="v.company"
              [heading]="v.heading"
              [title]="v.title"
              [customer]="v.customer"
              [items]="v.items"
              [stored]="v.stored"
            />
          }
        </ng-template>
      </app-screen-state>
    </div>
  `,
  styleUrl: './estimate-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatePage {
  private readonly estimates = inject(EstimateService);
  private readonly route = inject(ActivatedRoute);
  private readonly header = inject(ScreenHeaderService);
  private readonly router = inject(Router);
  private readonly jobId = routeParam(this.route.snapshot, 'jobId');
  /** Where the Estimate was opened from (the Job's row or, later, the Estimates list). */
  private readonly origin = originOf(openingStateOf(this.router, inject(Location)), this.jobId);

  protected readonly loadErrorText = ESTIMATE_LOAD_ERROR_MESSAGE;

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly estimate = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.estimates.get(params),
  });

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.estimate));

  /** What the sheet shows, from the answer. */
  protected readonly view = computed(() => {
    const estimate = this.estimate.hasValue() ? this.estimate.value() : undefined;
    if (!estimate) {
      return null;
    }
    const company: EstimateSheetCompany = {
      logoUrl: estimate.company.logoUrl ?? undefined,
      businessName: estimate.company.businessName ?? undefined,
      phones: estimate.company.phones ?? [],
      address: estimate.company.address ?? undefined,
    };
    const heading: EstimateSheetHeading = {
      number: estimate.number,
      status: estimate.status,
      createdOn: estimate.createdOn,
    };
    const customer: EstimateSheetCustomer = {
      name: estimate.customerName,
      address: estimate.address ?? undefined,
      phone: estimate.customerPhone ?? undefined,
    };
    // The totals the server stored, as they are: never worked out again (Design Note 4.3-T2 build, B1).
    const stored: EstimateStoredTotals = {
      subtotal: estimate.subtotal,
      taxName: estimate.taxName ?? undefined,
      taxRate: estimate.taxRate ?? undefined,
      tax: estimate.tax ?? undefined,
      total: estimate.total,
    };
    return {
      company,
      heading,
      customer,
      title: estimate.jobDescription,
      items: estimate.items,
      stored,
    };
  });

  constructor() {
    this.header.setBell(false);
    this.header.setBack({
      label: 'Job',
      url: jobUrlOf(this.jobId),
    });
    effect(() => {
      const estimate = this.estimate.hasValue() ? this.estimate.value() : undefined;
      this.header.set(
        null,
        estimate?.status === EstimateStatus.Draft
          ? { label: 'Edit', run: () => this.edit(estimate.id) }
          : null,
      );
    });
    inject(DestroyRef).onDestroy(() => this.header.clear());
  }

  /** **Edit** in the header: the edit form, with this screen's return target in the state. */
  private edit(id: string): void {
    void this.router.navigateByUrl(estimateEditUrlOf(this.jobId, id), {
      state: returnStateOf(this.origin),
    });
  }
}
