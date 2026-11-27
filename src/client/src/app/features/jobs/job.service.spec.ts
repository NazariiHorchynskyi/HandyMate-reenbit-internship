import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  API_BASE_URL,
  ApiProblemDetailsCode,
  CreateJobRequest,
  DayVisitResponse,
  JobResponse,
  JobStatus,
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
});
