import { Injectable } from '@angular/core';
import { NEVER, Observable } from 'rxjs';
import { PublicInvoiceResponse } from '../../api/generated/api-client';

/** Stub until the build of 5.9-T2. */
@Injectable({ providedIn: 'root' })
export class CustomerInvoiceService {
  get(token: string): Observable<PublicInvoiceResponse> {
    void token;
    return NEVER;
  }

  version(token: string): Observable<number> {
    void token;
    return NEVER;
  }

  pay(token: string, version: number): Observable<PublicInvoiceResponse> {
    void token;
    void version;
    return NEVER;
  }
}
