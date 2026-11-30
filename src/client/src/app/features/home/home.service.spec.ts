import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, HomeResponse } from '../../api/generated/api-client';
import { HomeService } from './home.service';

/*
 * `HomeService` over the generated `HomeClient` (Design Note 3.8-T2 tests, section 4.1). Red by design until the
 * build: the stub throws.
 */

const API = 'http://api.test';

const HOME: HomeResponse = {
  today: '2026-11-23',
  businessName: 'Green Lawn Care',
  hasJobs: true,
  visits: [
    {
      visitId: 'v-1',
      jobId: 'job-1',
      date: '2026-11-23',
      startTime: '08:00:00',
      endTime: '12:00:00',
      purpose: 'Mow the front lawn',
      customerName: 'Oak Lane Rentals',
      address: '48 Pine Ave, Austin, TX',
      jobDescription: 'Lawn care',
    },
  ],
};

describe('HomeService', () => {
  let service: HomeService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    service = TestBed.inject(HomeService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
  });

  it('sends GET /api/home and answers with the body', async () => {
    const answer = firstValueFrom(service.get());

    const request = backend.expectOne(`${API}/api/home`);
    expect(request.request.method).toBe('GET');
    request.flush(new Blob([JSON.stringify(HOME)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(HOME);
  });
});
