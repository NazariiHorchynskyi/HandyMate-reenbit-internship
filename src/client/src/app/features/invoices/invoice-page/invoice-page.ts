import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { documentBackOf } from '../../../shared/history/document-back';
import { openingStateOf } from '../../../shared/history/opening-state';
import { originOf } from '../../../shared/history/return-target';
import { routeParam } from '../../../shared/history/route-param';
import { jobUrlOf } from '../../../shared/jobs/job-url';

/**
 * The Invoice screen at `/jobs/:jobId/invoices/:id`: a stub until Story 5.3 replaces it (Design Note 5.1-T2,
 * decision 3). It shows only the header: the worded back of the return target and the title "Invoice". From the Job
 * that is "‹ Job"; from the Invoices tab of Estimates & Invoices it is "‹ Invoices" on a row of its own, and the tab
 * bar marks More (Design Note 5.5-T2, decision 4). It reads no data.
 */
@Component({
  selector: 'app-invoice-page',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicePage {
  private readonly header = inject(ScreenHeaderService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);

  constructor() {
    const jobId = routeParam(this.route.snapshot, 'jobId');
    const origin = originOf(openingStateOf(this.router, this.location), jobId);
    const { back, activeTab } = documentBackOf(origin, jobUrlOf(jobId));
    this.header.setBell(false);
    this.header.setBack(back);
    if (activeTab) {
      this.header.setActiveTab(activeTab);
    }
    this.header.set('Invoice', null);
    inject(DestroyRef).onDestroy(() => this.header.clear());
  }
}
