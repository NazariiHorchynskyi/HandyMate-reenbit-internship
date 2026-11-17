import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
  ApiProblemDetailsCode,
  CustomerAddressResponse,
  CustomerResponse,
  CustomersClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import {
  HEADER_ACTION_ID,
  ScreenHeaderService,
} from '../../../layout/provider-shell/screen-header/screen-header.service';
import { formatPhone } from '../../../shared/formatting/phone';
import { Icon } from '../../../shared/ui/icon/icon';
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
 * The Customer card at `/customers/{id}` (Design Note 2.1-T4): the saved Customer read from the server, with each
 * phone a tap-to-call link and each Address plain text. The name is the screen title and **Edit**
 * the action, both in the screen header (`ScreenHeaderService`); **Edit** opens the form of 2.1-T3. The way to the
 * card from a list row comes with 2.2-T3.
 */
@Component({
  selector: 'app-customer-page',
  imports: [CustomerForm, Icon, RouterLink, ScreenContent, ScreenSkeleton, ScreenState, Skeleton],
  templateUrl: './customer-page.html',
  styleUrl: './customer-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerPage {
  private readonly client = inject(CustomersClient);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly header = inject(ScreenHeaderService);

  protected readonly loadErrorText = CUSTOMER_LOAD_ERROR_MESSAGE;
  protected readonly notFoundText = CUSTOMER_NOT_FOUND_MESSAGE;
  protected readonly formatPhone = formatPhone;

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

  constructor() {
    // The name and Edit go to the header once the Customer is there; until then (and on an error) it says "Customer".
    effect(() => {
      const customer = this.state() === 'content' ? this.customer.value() : undefined;
      if (customer) {
        this.header.set(customer.name, { label: 'Edit', run: () => this.edit() });
      } else {
        this.header.clear();
      }
    });
    inject(DestroyRef).onDestroy(() => this.header.clear());
  }

  protected telHref(phone: string): string {
    return `tel:+1${phone}`;
  }

  /** Home, Rental and Work as they are; with Other, the Customer's own text. */
  protected addressLabel(address: CustomerAddressResponse): string {
    return address.otherLabel || address.label;
  }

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
    afterNextRender(() => this.document.getElementById(HEADER_ACTION_ID)?.focus(), {
      injector: this.injector,
    });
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
