import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  API_BASE_URL,
  ApiProblemDetailsCode,
  PublicEstimateResponse,
  PublicEstimateVersionResponse,
  PublicEstimatesClient,
} from '../../../api/generated/api-client';
import { VERSION_CHANGED_EVENT } from '../../../shared/realtime/realtime-contract';
import { FakeRealtime, provideFakeRealtime } from '../../../shared/realtime/realtime.testing';
import { CUSTOMER_ESTIMATE_ROUTES } from '../customer-estimate.routes';
import { TOKEN, publicEstimate, text } from '../estimates.testing';

/*
 * The Customer's Estimate page live (Design Note live updates T4, decisions 1 and 11): the page gives its watch the
 * Estimate's kind and the link's token, so it watches the Estimate on the Customer hub, and an event shows through the
 * check the page already has. The server is stubbed at `PublicEstimatesClient`, the hub is T2's stand-in.
 */

const API = 'http://api.test';
const EXPIRED = 'This link has expired.';
const UPDATED = 'This estimate was just updated.';

describe('CustomerEstimatePage, live', () => {
  let fake: FakeRealtime;
  let harness: RouterTestingHarness;
  let getPublicEstimateVersion: ReturnType<
    typeof vi.fn<(token: string) => Observable<PublicEstimateVersionResponse>>
  >;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    fake = new FakeRealtime();
    getPublicEstimateVersion = vi.fn(() => of({ version: 3 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'e', children: CUSTOMER_ESTIMATE_ROUTES }]),
        provideFakeRealtime(fake),
        { provide: API_BASE_URL, useValue: API },
        {
          provide: PublicEstimatesClient,
          useValue: {
            getPublicEstimate: vi.fn((): Observable<PublicEstimateResponse> =>
              of(publicEstimate()),
            ),
            getPublicEstimateVersion,
            approvePublicEstimate: vi.fn(),
            rejectPublicEstimate: vi.fn(),
          },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise<void>((resolve) => setTimeout(resolve));
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(): Promise<void> {
    await harness.navigateByUrl(`/e/${TOKEN}`);
    await settle();
  }

  function pageText(): string {
    return text(harness.routeNativeElement!);
  }

  function watchCalls(): unknown[][] {
    return fake.connections.flatMap((built) =>
      built.invokeCalls.filter((call) => call.method === 'Watch').map((call) => call.args),
    );
  }

  async function versionChanged(version: number | null): Promise<void> {
    expect(fake.connections.length, 'connections built').toBeGreaterThan(0);
    fake.connection.emit({ version }, VERSION_CHANGED_EVENT);
    await settle();
  }

  it('watches the Estimate of the link on the Customer hub once it shows', async () => {
    await open();

    expect(fake.connections.map((built) => built.url)).toEqual([
      `${API}/hubs/customer?ngsw-bypass=true`,
    ]);
    expect(watchCalls()).toEqual([['estimate', TOKEN]]);
  });

  it('an edit by the Provider shows the "just updated" banner at once', async () => {
    await open();
    expect(pageText()).not.toContain(UPDATED);
    getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));

    await versionChanged(4);

    expect(pageText()).toContain(UPDATED);
  });

  it('a delete by the Provider shows "This link has expired." at once', async () => {
    await open();
    getPublicEstimateVersion.mockReturnValue(
      throwError(() => ({
        status: 404,
        code: ApiProblemDetailsCode.Estimate_link_expired,
      })),
    );

    await versionChanged(null);

    expect(pageText()).toContain(EXPIRED);
  });

  it('with no connection the page shows the Estimate as today', async () => {
    fake.failLoad = true;

    await open();

    expect(pageText()).toContain('Total');
    expect(pageText()).not.toContain(UPDATED);
    expect(fake.connections).toHaveLength(0);
  });
});
