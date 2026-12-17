import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import {
  CreateCustomerRequest,
  CustomerResponse,
  CustomersClient,
  UpdateCustomerRequest,
} from '../../api/generated/api-client';
import { CustomerError, toCustomerError } from './customer-errors';

export type SaveResult =
  | { readonly kind: 'saved'; readonly customer: CustomerResponse }
  | { readonly kind: 'failed'; readonly error: CustomerError }
  /** Another request is on its way: nothing was sent. */
  | { readonly kind: 'busy' };

export type LoadResult =
  | { readonly kind: 'loaded'; readonly customer: CustomerResponse }
  | { readonly kind: 'failed'; readonly error: CustomerError }
  | { readonly kind: 'busy' };

export type DeleteResult =
  | { readonly kind: 'deleted' }
  | { readonly kind: 'failed'; readonly error: CustomerError }
  | { readonly kind: 'busy' };

/**
 * Saves, reads, archives and restores a Customer (Design Notes 2.1-T3, 2.3-T3). Provided by the component that uses
 * it (the form, the card, the Archived customers page), so there is one per visit.
 *
 * One request at a time: while Save, Archive, Restore or Reload is on its way, another one is answered `busy` and
 * sends nothing, so a double tap never makes two Customers or sends a second archive. A failure is mapped to what the
 * screen shows (`toCustomerError`); nothing about the Customer (name, phone, email, Address, notes) is logged here
 * or in the mapping.
 */
@Injectable()
export class CustomerService {
  private readonly api = inject(CustomersClient);

  private readonly sending = signal(false);
  private readonly reading = signal(false);

  /** True while Save, Archive or Restore is on its way. */
  readonly saving = this.sending.asReadonly();
  /** True while Reload is on its way. */
  readonly loading = this.reading.asReadonly();

  private readonly working = computed(() => this.sending() || this.reading());

  /** `POST /api/customers`. */
  create(body: CreateCustomerRequest): Promise<SaveResult> {
    return this.save(() => this.api.createCustomer(body));
  }

  /** `PUT /api/customers/{id}`; `body.version` is the one the form last saw. */
  update(id: string, body: UpdateCustomerRequest): Promise<SaveResult> {
    return this.save(() => this.api.updateCustomer(id, body));
  }

  /** `POST /api/customers/{id}/archive`: the answer is the archived Customer. */
  archive(id: string): Promise<SaveResult> {
    return this.save(() => this.api.archiveCustomer(id));
  }

  /** `POST /api/customers/{id}/restore`: the answer is the active Customer. */
  restore(id: string): Promise<SaveResult> {
    return this.save(() => this.api.restoreCustomer(id));
  }

  /** `DELETE /api/customers/{id}`. A stub: it sends nothing yet. */
  delete(id: string): Promise<DeleteResult> {
    void id;
    return Promise.resolve({ kind: 'busy' });
  }

  /** `GET /api/customers/{id}`: the latest Customer, for Reload after a conflict. */
  async load(id: string): Promise<LoadResult> {
    if (this.working()) {
      return { kind: 'busy' };
    }
    this.reading.set(true);
    try {
      return { kind: 'loaded', customer: await firstValueFrom(this.api.getCustomer(id)) };
    } catch (error) {
      return { kind: 'failed', error: toCustomerError(error) };
    } finally {
      this.reading.set(false);
    }
  }

  private async save(request: () => Observable<CustomerResponse>): Promise<SaveResult> {
    if (this.working()) {
      return { kind: 'busy' };
    }
    this.sending.set(true);
    try {
      return { kind: 'saved', customer: await firstValueFrom(request()) };
    } catch (error) {
      return { kind: 'failed', error: toCustomerError(error) };
    } finally {
      this.sending.set(false);
    }
  }
}
