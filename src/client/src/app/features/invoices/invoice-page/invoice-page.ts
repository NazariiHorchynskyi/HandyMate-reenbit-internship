import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { openingStateOf } from '../../../shared/history/opening-state';
import { originOf } from '../../../shared/history/return-target';
import { routeParam } from '../../../shared/history/route-param';

/**
 * The Invoice screen at `/jobs/:jobId/invoices/:id`: a stub until Story 5.3 replaces it (Design Note 5.1-T2,
 * decision 3). It shows only the header: the worded back of the return target ("‹ Job") and the title "Invoice". It
 * reads no data.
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
    const origin = originOf(
      openingStateOf(this.router, this.location),
      routeParam(this.route.snapshot, 'jobId'),
    );
    this.header.setBell(false);
    this.header.setBack({ label: origin.label, url: origin.url });
    this.header.set('Invoice', null);
    inject(DestroyRef).onDestroy(() => this.header.clear());
  }
}
