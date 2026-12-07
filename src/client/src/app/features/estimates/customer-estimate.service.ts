import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { PublicEstimateResponse } from '../../api/generated/api-client';

/** A stub until the build of 4.7-T2: the failing tests compile against it. */
@Injectable({ providedIn: 'root' })
export class CustomerEstimateService {
  get(token: string): Observable<PublicEstimateResponse> {
    return of({ token } as unknown as PublicEstimateResponse);
  }

  version(token: string): Observable<number> {
    return of(token.length);
  }
}
