import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { HomeClient, HomeResponse } from '../../api/generated/api-client';

/**
 * What the Home screen shows, from the API (Story 3.8). Provided in root only, so a test's
 * `{ provide: HomeService, useValue }` is the one the Home page gets.
 */
@Injectable({ providedIn: 'root' })
export class HomeService {
  private readonly client = inject(HomeClient);

  /** `GET /api/home`: the Provider's local date, the business name, whether any Job exists and the upcoming Visits. */
  get(): Observable<HomeResponse> {
    return this.client.getHome();
  }
}
