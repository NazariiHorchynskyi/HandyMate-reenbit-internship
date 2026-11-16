import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { SwaggerException } from '../../api/generated/api-client';

/** The label of an Address as the API sends it (Design Note 2.1-T2). */
export type CustomerAddressLabelName = 'Home' | 'Rental' | 'Work' | 'Other';

/** An Address in a request and in a response. `otherLabel` is only meant for `Other`. */
export interface CustomerAddressDto {
  text: string;
  label: CustomerAddressLabelName;
  otherLabel?: string | null;
}

/** What `POST /api/customers` and `PUT /api/customers/{id}` share. Empty values are left out, not sent as `''`. */
export interface CustomerRequestBody {
  name: string;
  email: string;
  /** Each 10 digits. */
  phones: string[];
  addresses: CustomerAddressDto[];
  onSiteContactName?: string;
  onSiteContactPhone?: string;
  privateNotes?: string;
  /** 2.1-T3: save although another Customer has one of the phones. */
  saveAnyway?: boolean;
}

/** `POST /api/customers`. */
export type CreateCustomerRequest = CustomerRequestBody;

/** `PUT /api/customers/{id}`: the same, with the `version` the form last saw. */
export interface UpdateCustomerRequest extends CustomerRequestBody {
  version: number;
}

/** The full Customer, as `201`, `200` and `GET` answer. Phones are 10 digits; the form formats them. */
export interface CustomerResponse {
  id: string;
  name: string;
  email: string;
  phones: string[];
  addresses: CustomerAddressDto[];
  onSiteContactName?: string | null;
  onSiteContactPhone?: string | null;
  privateNotes?: string | null;
  version: number;
}

/**
 * The Customers endpoints of Design Note 2.1-T2, as the form needs them: a port, so the form and its service are built
 * before the generated `CustomersClient` exists. The shapes mirror the T2 request and response. When the generated
 * client has them, the service injects it instead and the types above are replaced by the generated ones.
 *
 * Like the generated client, an implementation throws the problem body (an object with `code`) for an answer that has
 * one, and a `SwaggerException` for everything else (status 0 when the server cannot be reached).
 */
@Injectable({ providedIn: 'root', useFactory: () => new UnavailableCustomersApi() })
export abstract class CustomersApi {
  abstract createCustomer(body: CreateCustomerRequest): Observable<CustomerResponse>;
  abstract updateCustomer(id: string, body: UpdateCustomerRequest): Observable<CustomerResponse>;
  abstract getCustomer(id: string): Observable<CustomerResponse>;
}

/**
 * What the app has until 2.1-T2 is merged and the client is generated: every call fails as an unreachable server,
 * so the form shows "Couldn't save" and keeps what was typed. Tests replace the port.
 */
export class UnavailableCustomersApi extends CustomersApi {
  createCustomer(): Observable<CustomerResponse> {
    return unavailable();
  }

  updateCustomer(): Observable<CustomerResponse> {
    return unavailable();
  }

  getCustomer(): Observable<CustomerResponse> {
    return unavailable();
  }
}

function unavailable(): Observable<never> {
  return throwError(
    () => new SwaggerException('The Customers API is not connected yet.', 0, '', {}, null),
  );
}
