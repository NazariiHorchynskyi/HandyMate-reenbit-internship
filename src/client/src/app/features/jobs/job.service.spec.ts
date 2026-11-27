import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  API_BASE_URL,
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  CreateJobRequest,
  JobResponse,
  JobStatus,
  SwaggerException,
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
  customer: { id: 'c-ann', name: 'Ann Lee', email: 'ann@example.com', phone: '5552345678' },
  address: '12 Oak St, Austin, TX',
  description: 'Fix the leak',
  visits: [],
  version: 0,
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
});
