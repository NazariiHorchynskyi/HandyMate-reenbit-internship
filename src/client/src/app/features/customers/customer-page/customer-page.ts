import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
  ApiProblemDetailsCode,
  CustomerResponse,
  CustomersClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { CustomerForm } from '../customer-form/customer-form';
import { CUSTOMER_LOAD_ERROR_MESSAGE, CUSTOMER_NOT_FOUND_MESSAGE } from '../customer-messages';

/**
 * A **temporary** Customer card at `/customers/{id}` (Design Note 2.1-T3): the name and **Edit**, so the form's Edit
 * mode, the version, `409` and the duplicate phone check on edit can be tried in the browser. 2.1-T4 replaces the
 * page with the real card (phones, Addresses, notes); the route and the form stay.
 *
 * The title "Customer" is in the shell's screen header, with Back to the Customers tab.
 */
@Component({
  selector: 'app-customer-page',
  imports: [CustomerForm, RouterLink, ScreenContent, ScreenSkeleton, ScreenState, Skeleton],
  templateUrl: './customer-page.html',
  styleUrl: './customer-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerPage {
  private readonly client = inject(CustomersClient);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly editButton = viewChild<ElementRef<HTMLButtonElement>>('editButton');

  protected readonly loadErrorText = CUSTOMER_LOAD_ERROR_MESSAGE;
  protected readonly notFoundText = CUSTOMER_NOT_FOUND_MESSAGE;

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    {
      initialValue: this.route.snapshot.paramMap.get('id') ?? '',
    },
  );

  protected readonly customer = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.client.getCustomer(params),
  });

  /** The Customer is gone, or never was this Provider's (the API tells the two apart from nobody). */
  protected readonly notFound = computed(
    () => this.customer.status() === 'error' && isNotFound(this.customer.error()),
  );

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.customer));

  /**
   * The Edit sheet is open. It belongs to this Customer: when the route id changes (the form's "Open existing
   * customer" link leads to another card, and this page is reused), it closes with what was typed, as the link
   * says, instead of turning into an empty New customer form.
   */
  protected readonly editing = linkedSignal<string, boolean>({
    source: this.id,
    computation: () => false,
  });

  protected edit(): void {
    this.editing.set(true);
  }

  /** The form saved: the card shows the new data. The form has shown "Saved." itself. */
  protected onSaved(customer: CustomerResponse): void {
    this.customer.set(customer);
    this.closeForm();
  }

  protected closeForm(): void {
    this.editing.set(false);
    // Some browsers do not focus a button on a click, so the sheet cannot always find its opener.
    afterNextRender(() => this.editButton()?.nativeElement.focus(), { injector: this.injector });
  }
}

/** A `404` is the problem body `resource.not_found` (parsed by the generated client) or a bare `404`. */
function isNotFound(error: unknown): boolean {
  const cause = (error as { cause?: unknown } | undefined)?.cause ?? error;
  if (cause instanceof SwaggerException) {
    return cause.status === 404;
  }
  return (
    (cause as { code?: unknown } | undefined)?.code === ApiProblemDetailsCode.Resource_not_found
  );
}
