import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, ExpenseResponse } from '../../api/generated/api-client';
import { JobService } from './job.service';

/* Edit and delete of an Expense (Design Note 6.2-T2), through the generated `ExpensesClient`. */

const API = 'http://api.test';

describe('JobService: edit and delete expense', () => {
  let service: JobService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    service = TestBed.inject(JobService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('updateExpense sends PUT /api/jobs/{id}/expenses/{expenseId} with the name, the amount and the version', async () => {
    const body = { name: 'Fuel and oil', amount: 22.5, version: 1 };
    const saved: ExpenseResponse = { id: 'x-2', name: body.name, amount: body.amount, version: 2 };
    const answer = firstValueFrom(service.updateExpense('job-1', 'x-2', body));

    const request = backend.expectOne(`${API}/api/jobs/job-1/expenses/x-2`);
    expect(request.request.method).toBe('PUT');
    expect(JSON.parse(request.request.body as string)).toEqual(body);
    request.flush(new Blob([JSON.stringify(saved)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(saved);
  });

  it('deleteExpense sends DELETE /api/jobs/{id}/expenses/{expenseId}?version=n with no body and completes on 204', async () => {
    const answer = firstValueFrom(service.deleteExpense('job-1', 'x-2', 3), {
      defaultValue: 'done',
    });

    const request = backend.expectOne(`${API}/api/jobs/job-1/expenses/x-2?version=3`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toBeNull();
    request.flush(new Blob([]), { status: 204, statusText: 'No Content' });

    expect(await answer).toBeNull();
  });
});
