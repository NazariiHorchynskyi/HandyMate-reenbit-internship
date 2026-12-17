import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom } from 'rxjs';
import {
  API_BASE_URL,
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  CreateJobRequest,
  DayVisitResponse,
  ExpenseResponse,
  JobListResponse,
  JobResponse,
  JobStatus,
  SwaggerException,
  VisitResponse,
} from '../../api/generated/api-client';
import { JobService } from './job.service';

const API = 'http://api.test';

const BODY: CreateJobRequest = {
  customerId: 'c-ann',
  address: '12 Oak St, Austin, TX',
  description: 'Fix the leak',
  visits: [
    { date: '2030-12-01', startTime: '08:00:00', endTime: '09:00:00', purpose: 'Look at it' },
  ],
};

const JOB: JobResponse = {
  id: 'job-1',
  status: JobStatus.Active,
  createdOn: '2026-11-24',
  canceledOn: undefined,
  paidOn: undefined,
  estimate: undefined,
  invoice: undefined,
  customer: { id: 'c-ann', name: 'Ann Lee', email: 'ann@example.com', phone: '5552345678' },
  address: '12 Oak St, Austin, TX',
  description: 'Fix the leak',
  visits: [],
  version: 0,
  canBeDeleted: true,
  hasDraftDocuments: false,
  hasExpenses: false,
  expenses: [],
  expensesTotal: 0,
};

describe('JobService', () => {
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

  afterEach(() => {
    backend.verify();
  });

  it('sends GET /api/jobs and answers with the date and the Jobs', async () => {
    const answer = firstValueFrom(service.list());

    const request = backend.expectOne(`${API}/api/jobs`);
    expect(request.request.method).toBe('GET');
    const body: JobListResponse = { today: '2026-11-30', items: [] };
    request.flush(new Blob([JSON.stringify(body)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(body);
    backend.verify();
  });

  it('sends POST /api/jobs with the body and answers with the Job', async () => {
    const answer = firstValueFrom(service.create(BODY));

    const request = backend.expectOne(`${API}/api/jobs`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body as string)).toEqual(BODY);
    request.flush(new Blob([JSON.stringify(JOB)]), { status: 201, statusText: 'Created' });

    expect(await answer).toEqual(JOB);
  });

  it('sends GET /api/jobs/{id} and answers with the Job', async () => {
    const answer = firstValueFrom(service.get('job-1'));

    const request = backend.expectOne(`${API}/api/jobs/job-1`);
    expect(request.request.method).toBe('GET');
    request.flush(new Blob([JSON.stringify(JOB)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(JOB);
  });

  it('fails with the problem body of a 404 for a Job the Provider does not have', async () => {
    const problem = {
      type: 'about:blank',
      title: 'x',
      status: 404,
      code: ApiProblemDetailsCode.Resource_not_found,
    };
    const answer = firstValueFrom(service.get('job-1'));

    backend
      .expectOne(`${API}/api/jobs/job-1`)
      .flush(new Blob([JSON.stringify(problem)]), { status: 404, statusText: 'Not Found' });

    await expect(answer).rejects.toMatchObject({
      status: 404,
      code: ApiProblemDetailsCode.Resource_not_found,
    });
  });

  it('fails with a SwaggerException of status 404 when the 404 has no body, as for an id that is not a GUID', async () => {
    const answer = firstValueFrom(service.get('not-a-guid'));

    backend
      .expectOne(`${API}/api/jobs/not-a-guid`)
      .flush(new Blob([]), { status: 404, statusText: 'Not Found' });

    await expect(answer).rejects.toBeInstanceOf(SwaggerException);
    await expect(answer).rejects.toMatchObject({ status: 404 });
  });

  it('fails with the problem body of a 400', async () => {
    const problem = {
      type: 'about:blank',
      title: 'x',
      status: 400,
      code: ApiProblemDetailsCode.Validation_failed,
      errors: [{ field: 'description', code: ApiProblemDetailsCode.Job_description_required }],
    };
    const answer = firstValueFrom(service.create(BODY));

    backend
      .expectOne(`${API}/api/jobs`)
      .flush(new Blob([JSON.stringify(problem)]), { status: 400, statusText: 'Bad Request' });

    await expect(answer).rejects.toMatchObject({
      status: 400,
      code: ApiProblemDetailsCode.Validation_failed,
    });
  });

  it('fails with a status of 0 and no code when there is no connection', async () => {
    const answer = firstValueFrom(service.create(BODY));

    backend.expectOne(`${API}/api/jobs`).error(new ProgressEvent('error'), { status: 0 });

    await expect(answer).rejects.toMatchObject({ status: 0 });
    await expect(answer).rejects.not.toHaveProperty('code');
  });

  // Design Note 3.5-T2b, section 4.1: the two status actions send the version of the Job as last read.
  it('cancel sends POST /api/jobs/{id}/cancel with the version and answers with the Job', async () => {
    const canceled: JobResponse = {
      ...JOB,
      status: JobStatus.Canceled,
      canceledOn: '2026-11-27',
      version: 4,
    };
    const answer = firstValueFrom(service.cancel('job-1', 3));

    const request = backend.expectOne(`${API}/api/jobs/job-1/cancel`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body as string)).toEqual({ version: 3 });
    request.flush(new Blob([JSON.stringify(canceled)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(canceled);
  });

  it('moveToActive sends POST /api/jobs/{id}/move-to-active with the version and answers with the Job', async () => {
    const active: JobResponse = { ...JOB, version: 5 };
    const answer = firstValueFrom(service.moveToActive('job-1', 4));

    const request = backend.expectOne(`${API}/api/jobs/job-1/move-to-active`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body as string)).toEqual({ version: 4 });
    request.flush(new Blob([JSON.stringify(active)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(active);
  });

  it('cancel and moveToActive fail with the problem body of a 409 and a 400 as it is, and with status 0 and no code offline', async () => {
    const calls = [
      { name: 'cancel', path: 'cancel', run: () => service.cancel('job-1', 3) },
      { name: 'moveToActive', path: 'move-to-active', run: () => service.moveToActive('job-1', 3) },
    ];
    const conflict = {
      type: 'about:blank',
      title: 'x',
      status: 409,
      code: ApiProblemDetailsCode.Resource_changed_elsewhere,
    };
    const refused = {
      type: 'about:blank',
      title: 'x',
      status: 400,
      code: ApiProblemDetailsCode.Validation_failed,
      errors: [{ field: 'id', code: ApiFieldErrorCode.Job_not_canceled }],
    };

    for (const call of calls) {
      const url = `${API}/api/jobs/job-1/${call.path}`;
      for (const [problem, statusText] of [
        [conflict, 'Conflict'],
        [refused, 'Bad Request'],
      ] as const) {
        const answer = firstValueFrom(call.run());
        backend
          .expectOne(url)
          .flush(new Blob([JSON.stringify(problem)]), { status: problem.status, statusText });
        await expect(answer, call.name).rejects.toMatchObject(problem);
      }

      const offline = firstValueFrom(call.run());
      backend.expectOne(url).error(new ProgressEvent('error'), { status: 0 });
      await expect(offline, call.name).rejects.toMatchObject({ status: 0 });
      await expect(offline, call.name).rejects.not.toHaveProperty('code');
    }
  });
  // Design Note 3.3-T3: the three Visit calls of the Job screen.
  const VISIT_BODY = {
    date: '2030-12-01',
    startTime: '08:00:00',
    endTime: '09:00:00',
    purpose: 'Look at it',
  };
  const VISIT: VisitResponse = { id: 'v-1', ...VISIT_BODY, version: 0 };

  it('addVisit sends POST /api/jobs/{id}/visits with the body and answers with the Visit', async () => {
    const answer = firstValueFrom(service.addVisit('job-1', VISIT_BODY));

    const request = backend.expectOne(`${API}/api/jobs/job-1/visits`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body as string)).toEqual(VISIT_BODY);
    request.flush(new Blob([JSON.stringify(VISIT)]), { status: 201, statusText: 'Created' });

    expect(await answer).toEqual(VISIT);
  });

  it('updateVisit sends PUT /api/jobs/{id}/visits/{visitId} with the body and the version and answers with the Visit', async () => {
    const changed: VisitResponse = { ...VISIT, purpose: 'Fix it', version: 4 };
    const answer = firstValueFrom(
      service.updateVisit('job-1', 'v-1', { ...VISIT_BODY, purpose: 'Fix it', version: 3 }),
    );

    const request = backend.expectOne(`${API}/api/jobs/job-1/visits/v-1`);
    expect(request.request.method).toBe('PUT');
    expect(JSON.parse(request.request.body as string)).toEqual({
      ...VISIT_BODY,
      purpose: 'Fix it',
      version: 3,
    });
    request.flush(new Blob([JSON.stringify(changed)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(changed);
  });

  // Design Note 6.1-T2: Add expense of the Job screen.
  it('addExpense sends POST /api/jobs/{id}/expenses with the name and the amount and answers with the Expense', async () => {
    const body = { name: 'Dumpster rental', amount: 1240 };
    const added: ExpenseResponse = { id: 'x-1', ...body, version: 0 };
    const answer = firstValueFrom(service.addExpense('job-1', body));

    const request = backend.expectOne(`${API}/api/jobs/job-1/expenses`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body as string)).toEqual(body);
    request.flush(new Blob([JSON.stringify(added)]), { status: 201, statusText: 'Created' });

    expect(await answer).toEqual(added);
  });

  it('deleteVisit sends DELETE /api/jobs/{id}/visits/{visitId} with no body and completes on 204', async () => {
    const answer = firstValueFrom(service.deleteVisit('job-1', 'v-1'), { defaultValue: 'done' });

    const request = backend.expectOne(`${API}/api/jobs/job-1/visits/v-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(new Blob([]), { status: 204, statusText: 'No Content' });

    expect(await answer).toBeNull();
  });

  it('the Visit calls fail with the problem body of a 409, a 400 and a 404 as it is, and with status 0 and no code offline', async () => {
    const calls: { name: string; method: string; path: string; run: () => Observable<unknown> }[] =
      [
        {
          name: 'addVisit',
          method: 'POST',
          path: 'visits',
          run: () => service.addVisit('job-1', VISIT_BODY),
        },
        {
          name: 'updateVisit',
          method: 'PUT',
          path: 'visits/v-1',
          run: () => service.updateVisit('job-1', 'v-1', { ...VISIT_BODY, version: 0 }),
        },
        {
          name: 'deleteVisit',
          method: 'DELETE',
          path: 'visits/v-1',
          run: () => service.deleteVisit('job-1', 'v-1'),
        },
      ];
    const problems = [
      {
        status: 409,
        statusText: 'Conflict',
        code: ApiProblemDetailsCode.Resource_changed_elsewhere,
      },
      { status: 404, statusText: 'Not Found', code: ApiProblemDetailsCode.Resource_not_found },
      {
        status: 400,
        statusText: 'Bad Request',
        code: ApiProblemDetailsCode.Validation_failed,
        errors: [{ field: 'visitId', code: ApiFieldErrorCode.Visit_past_locked }],
      },
    ];

    for (const call of calls) {
      const url = `${API}/api/jobs/job-1/${call.path}`;
      for (const { statusText, ...problem } of problems) {
        const answer = firstValueFrom(call.run());
        backend
          .expectOne(url)
          .flush(new Blob([JSON.stringify({ type: 'about:blank', title: 'x', ...problem })]), {
            status: problem.status,
            statusText,
          });
        await expect(answer, call.name).rejects.toMatchObject(problem);
      }

      const offline = firstValueFrom(call.run());
      backend.expectOne(url).error(new ProgressEvent('error'), { status: 0 });
      await expect(offline, call.name).rejects.toMatchObject({ status: 0 });
      await expect(offline, call.name).rejects.not.toHaveProperty('code');
    }
  });

  it('sends GET /api/visits?date= with the picked day and answers with the Visits', async () => {
    const visits: DayVisitResponse[] = [
      {
        visitId: 'visit-1',
        jobId: 'job-1',
        date: '2026-11-26',
        startTime: '22:00:00',
        endTime: '01:00:00',
      },
    ];
    const answer = firstValueFrom(service.visitsOn('2026-11-27'));

    const request = backend.expectOne(`${API}/api/visits?date=2026-11-27`);
    expect(request.request.method).toBe('GET');
    request.flush(new Blob([JSON.stringify(visits)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(visits);
  });

  it('answers with no Visits when the body is empty', async () => {
    const answer = firstValueFrom(service.visitsOn('2026-11-27'));

    backend
      .expectOne(`${API}/api/visits?date=2026-11-27`)
      .flush(new Blob(['']), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual([]);
  });

  /* Edit and Delete job (Design Note 3.6-T2): the calls the Job screen and the Edit job sheet make. */

  it('update sends PUT /api/jobs/{id} with the description, the address and the version, and answers with the Job', async () => {
    const edited: JobResponse = { ...JOB, description: 'Fix the big leak', version: 4 };
    const body = { description: 'Fix the big leak', address: undefined, version: 3 };
    const answer = firstValueFrom(service.update('job-1', body));

    const request = backend.expectOne(`${API}/api/jobs/job-1`);
    expect(request.request.method).toBe('PUT');
    expect(JSON.parse(request.request.body as string)).toEqual({
      description: 'Fix the big leak',
      version: 3,
    });
    request.flush(new Blob([JSON.stringify(edited)]), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(edited);
  });

  it('delete sends DELETE /api/jobs/{id} with no body and no version, and completes on 204', async () => {
    const answer = firstValueFrom(service.delete('job-1'), { defaultValue: 'done' });

    const request = backend.expectOne(`${API}/api/jobs/job-1`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toBeNull();
    expect(request.request.urlWithParams).toBe(`${API}/api/jobs/job-1`);
    request.flush(new Blob([]), { status: 204, statusText: 'No Content' });

    expect(await answer).toBeNull();
  });

  it('update and delete fail with the problem body of a 409, a 400 and a 404 as it is, and with status 0 and no code offline', async () => {
    const calls: { name: string; method: string; run: () => Observable<unknown> }[] = [
      {
        name: 'update',
        method: 'PUT',
        run: () => service.update('job-1', { description: 'x', address: undefined, version: 1 }),
      },
      { name: 'delete', method: 'DELETE', run: () => service.delete('job-1') },
    ];
    const problems = [
      {
        status: 409,
        statusText: 'Conflict',
        code: ApiProblemDetailsCode.Resource_changed_elsewhere,
      },
      { status: 404, statusText: 'Not Found', code: ApiProblemDetailsCode.Resource_not_found },
      {
        status: 400,
        statusText: 'Bad Request',
        code: ApiProblemDetailsCode.Validation_failed,
        errors: [{ field: 'id', code: ApiFieldErrorCode.Job_cannot_be_deleted }],
      },
    ];

    for (const call of calls) {
      for (const { statusText, ...problem } of problems) {
        const body = { type: 'about:blank', title: 'x', ...problem };
        const answer = firstValueFrom(call.run());
        const request = backend.expectOne(`${API}/api/jobs/job-1`);
        expect(request.request.method, call.name).toBe(call.method);
        request.flush(new Blob([JSON.stringify(body)]), { status: problem.status, statusText });
        await expect(answer, call.name).rejects.toMatchObject(body);
      }

      const offline = firstValueFrom(call.run());
      backend.expectOne(`${API}/api/jobs/job-1`).error(new ProgressEvent('error'), { status: 0 });
      await expect(offline, call.name).rejects.toMatchObject({ status: 0 });
      await expect(offline, call.name).rejects.not.toHaveProperty('code');
    }
  });

  // Design Note 5.7/5.8-T2: Add invoice on a Job whose Estimate is Approved and whose Invoice was deleted.
  it('addInvoiceFromEstimate sends POST /api/jobs/{id}/invoices/from-estimate with no body and answers with the Invoice', async () => {
    const invoice = { id: 'i-2', jobId: 'job-1', number: 'I-0002', status: 'Pending' };
    const answer = firstValueFrom(service.addInvoiceFromEstimate('job-1'));

    const request = backend.expectOne(`${API}/api/jobs/job-1/invoices/from-estimate`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body ?? null).toBeNull();
    request.flush(new Blob([JSON.stringify(invoice)]), { status: 201, statusText: 'Created' });

    expect(await answer).toMatchObject(invoice);
  });

  it('addInvoiceFromEstimate fails with the problem body of a 409 invoice.already_exists as it is', async () => {
    const exists = {
      type: 'about:blank',
      title: 'x',
      status: 409,
      code: ApiProblemDetailsCode.Invoice_already_exists,
    };
    const answer = firstValueFrom(service.addInvoiceFromEstimate('job-1'));

    backend
      .expectOne(`${API}/api/jobs/job-1/invoices/from-estimate`)
      .flush(new Blob([JSON.stringify(exists)]), { status: 409, statusText: 'Conflict' });

    await expect(answer).rejects.toMatchObject(exists);
  });
});
