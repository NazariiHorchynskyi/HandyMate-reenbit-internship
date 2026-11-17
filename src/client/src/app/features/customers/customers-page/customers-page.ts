import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { CustomerForm } from '../customer-form/customer-form';
import { CustomerResponse } from '../../../api/generated/api-client';

/**
 * The Customers tab, a temporary placeholder for testing (Design Note 2.1-T3): **New customer**, which opens the form
 * in a sheet, and no list yet (the list is 2.2-T3). The title "Customers" is in the shell's screen header.
 *
 * A saved Customer closes the sheet and opens its card at `/customers/{id}`. Closing the sheet any other way gives
 * the focus back to **New customer**.
 */
@Component({
  selector: 'app-customers-page',
  imports: [CustomerForm],
  templateUrl: './customers-page.html',
  styleUrl: './customers-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomersPage {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly newButton = viewChild<ElementRef<HTMLButtonElement>>('newButton');

  protected readonly formOpen = signal(false);

  protected openForm(): void {
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    // Some browsers do not focus a button on a click, so the sheet cannot always find its opener.
    afterNextRender(() => this.newButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected onSaved(customer: CustomerResponse): void {
    this.formOpen.set(false);
    void this.router.navigate(['/customers', customer.id]);
  }
}
