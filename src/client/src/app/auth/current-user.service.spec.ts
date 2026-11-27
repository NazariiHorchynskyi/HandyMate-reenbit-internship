import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../api/generated/api-client';
import { CurrentUserService } from './current-user.service';

const API = 'http://api.test';
const ME_URL = `${API}/api/me`;
const RESEND_URL = `${API}/api/auth/resend-confirmation`;

function asBlob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

/** Lets promises and the generated client's blob reading run. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('CurrentUserService', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        CurrentUserService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function create(): CurrentUserService {
    return TestBed.inject(CurrentUserService);
  }

  async function answerMe(emailVerified: boolean): Promise<void> {
    await settle();
    backend.expectOne(ME_URL).flush(asBlob({ email: 'a@example.com', emailVerified }));
    await settle();
  }

  it('reads GET /api/me when it is created, and has no user until the answer arrives', async () => {
    const service = create();

    expect(service.user()).toBeNull();
    expect(service.emailUnverified()).toBe(false);
    expect(service.loaded()).toBe(false);

    await answerMe(false);

    expect(service.user()).toEqual({ email: 'a@example.com', emailVerified: false });
    expect(service.emailUnverified()).toBe(true);
    expect(service.loaded()).toBe(true);
  });

  it("gives the Provider's time zone once GET /api/me answers, and null before and for an empty one", async () => {
    const service = create();
    expect(service.timeZoneId()).toBeNull();
    await settle();

    backend
      .expectOne(ME_URL)
      .flush(
        asBlob({ email: 'a@example.com', emailVerified: true, timeZoneId: 'America/Los_Angeles' }),
      );
    await settle();
    expect(service.timeZoneId()).toBe('America/Los_Angeles');

    const reload = service.reload();
    await settle();
    backend
      .expectOne(ME_URL)
      .flush(asBlob({ email: 'a@example.com', emailVerified: true, timeZoneId: '' }));
    await reload;
    expect(service.timeZoneId()).toBeNull();
  });

  it('has no time zone when GET /api/me fails', async () => {
    const service = create();
    await settle();

    backend.expectOne(ME_URL).flush(asBlob({ code: 'internal.error' }), {
      status: 500,
      statusText: 'Server Error',
    });
    await settle();

    expect(service.timeZoneId()).toBeNull();
  });

  it('is not "unverified" for a verified email', async () => {
    const service = create();

    await answerMe(true);

    expect(service.user()?.emailVerified).toBe(true);
    expect(service.emailUnverified()).toBe(false);
  });

  it('has no user, and is not "unverified", when GET /api/me fails', async () => {
    const service = create();
    await settle();

    backend.expectOne(ME_URL).flush(asBlob({ code: 'internal.error' }), {
      status: 500,
      statusText: 'Server Error',
    });
    await settle();

    expect(service.user()).toBeNull();
    expect(service.emailUnverified()).toBe(false);
    // Loaded, so a page can tell a failed answer from one still on its way.
    expect(service.loaded()).toBe(true);
  });

  it('resends with POST and no body, then reads the user again', async () => {
    const service = create();
    await answerMe(false);

    const resend = service.resendConfirmation();
    await settle();
    const request = backend.expectOne(RESEND_URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush(null, { status: 202, statusText: 'Accepted' });
    await answerMe(true);
    await resend;

    expect(service.emailUnverified()).toBe(false);
  });

  it('rejects when the resend fails, and does not read the user again', async () => {
    const service = create();
    await answerMe(false);

    const resend = service.resendConfirmation();
    // Attach the handler first, so the rejection is never "unhandled".
    const rejected = expect(resend).rejects.toBeDefined();
    await settle();
    backend.expectOne(RESEND_URL).flush(asBlob({ code: 'rate_limit.exceeded' }), {
      status: 429,
      statusText: 'Too Many Requests',
    });
    await rejected;

    backend.expectNone(ME_URL);
    expect(service.emailUnverified()).toBe(true);
  });

  it('keeps the newer user when an older reload answers after a newer one', async () => {
    const service = create();
    await answerMe(false);

    const older = service.reload();
    const newer = service.reload();
    await settle();
    const [olderRequest, newerRequest] = backend.match(ME_URL);
    newerRequest.flush(
      asBlob({ email: 'a@example.com', emailVerified: true, timeZoneId: 'America/Los_Angeles' }),
    );
    await newer;
    olderRequest.flush(
      asBlob({ email: 'a@example.com', emailVerified: false, timeZoneId: 'America/New_York' }),
    );
    await older;

    expect(service.user()?.emailVerified).toBe(true);
    expect(service.timeZoneId()).toBe('America/Los_Angeles');
  });

  it('keeps the previous user when a reload fails', async () => {
    const service = create();
    await answerMe(false);

    const reload = service.reload();
    await settle();
    backend.expectOne(ME_URL).error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await reload;

    expect(service.user()?.emailVerified).toBe(false);
  });
});
