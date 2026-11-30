import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { HomeClient, HomeResponse } from '../../api/generated/api-client';

/**
 * What the Home screen shows, from the API (Design Note 3.8-T2 tests). Provided in root only, so a test's
 * `{ provide: HomeService, useValue }` is the one the Home page gets.
 *
 * A stub until the build (3.8-T2, step 3): `get` throws, so its test fails.
 */
@Injectable({ providedIn: 'root' })
export class HomeService {
  private readonly client = inject(HomeClient);

  /** `GET /api/home`: the Provider's local date, the business name, whether any Job exists and the upcoming Visits. */
  get(): Observable<HomeResponse> {
    throw new Error(`HomeService.get is not built yet (3.8-T2): ${typeof this.client}`);
  }
}
