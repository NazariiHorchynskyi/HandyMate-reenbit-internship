import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  ConfirmEmailRequest,
  EmailConfirmationClient,
  ResendConfirmationByLinkRequest,
  SwaggerException,
} from '../../../../api/generated/api-client';
import { routes } from '../../../../app.routes';

function problem(status: number, code: string) {
  return { type: 't', title: 'x', status, code };
}

const LINK_INVALID = problem(400, ApiProblemDetailsCode.Auth_confirmation_link_invalid);

describe('VerifyEmailPage', () => {
  let harness: RouterTestingHarness;
  let confirmEmail: Mock<(request: ConfirmEmailRequest) => Observable<void>>;
  let call: Subject<void>;
  let resendConfirmationByLink: Mock<
    (request: ResendConfirmationByLinkRequest) => Observable<void>
  >;
  let resendCall: Subject<void>;

  beforeEach(() => {
    confirmEmail = vi.fn<(request: ConfirmEmailRequest) => Observable<void>>(() => {
      call = new Subject<void>();
      return call;
    });
    resendConfirmationByLink = vi.fn<
      (request: ResendConfirmationByLinkRequest) => Observable<void>
    >(() => {
      resendCall = new Subject<void>();
      return resendCall;
    });
    TestBed.configureTestingModule({
      // The app's own routes, so the lazy /verify-email route is covered too.
      providers: [
        provideRouter(routes),
        { provide: EmailConfirmationClient, useValue: { confirmEmail, resendConfirmationByLink } },
      ],
    });
  });

  /** Opens the page the way the link in the email does. */
  async function open(query = '?userId=0192f3a4&token=a%2Bb%2Fc%3D') {
    harness = await RouterTestingHarness.create(`/verify-email${query}`);
  }

  function root(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function text(selector: string): string | undefined {
    return query(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  async function stable() {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function confirmed() {
    call.next();
    call.complete();
    await stable();
  }

  async function fails(error: unknown) {
    call.error(error);
    await stable();
  }

  describe('checking the link', () => {
    it('sends the userId and token of the link, decoded, as soon as it opens', async () => {
      await open();

      expect(confirmEmail).toHaveBeenCalledExactlyOnceWith({
        userId: '0192f3a4',
        token: 'a+b/c=',
      });
    });

    it('shows progress while the request is on its way', async () => {
      await open();

      expect(text('h1')).toBe('Confirming your email…');
      expect(query('[role="status"] app-spinner')).not.toBeNull();
      expect(query('app-banner')).toBeNull();
      expect(query('.primary')).toBeNull();
    });

    it('titles the page', async () => {
      await open();

      expect(TestBed.inject(Title).getTitle()).toBe('Confirm your email');
    });
  });

  describe('the email is confirmed', () => {
    beforeEach(async () => {
      await open();
      await confirmed();
    });

    it('says so and offers to continue into the app', () => {
      expect(text('h1')).toBe('Your email is confirmed');
      expect(text('.lead')).toBe('You can now send estimates and invoices to your customers.');
      expect(query('a.primary')?.getAttribute('href')).toBe('/');
      expect(text('a.primary')).toBe('Continue');
    });

    it('has no banner, no resend and no form', () => {
      expect(query('app-banner')).toBeNull();
      expect(query('form')).toBeNull();
      expect(query('input')).toBeNull();
    });
  });

  describe('a link that does not work', () => {
    it('shows the server text in a danger banner and Continue when the server refuses the link', async () => {
      await open();
      await fails(LINK_INVALID);

      expect(text('h1')).toBe("This link doesn't work");
      expect(text('app-banner')).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Auth_confirmation_link_invalid],
      );
      expect(query('app-banner')?.classList.contains('banner-danger')).toBe(true);
      // A banner that is there when the page opens, not one caused by a tap.
      expect(query('app-banner')?.getAttribute('role')).toBe('status');
      expect(query('a.primary')?.getAttribute('href')).toBe('/');
      expect(text('a.primary')).toBe('Continue');
    });

    it('offers Resend confirmation, with no email field, when the link has a userId', async () => {
      await open();
      await fails(LINK_INVALID);

      expect(text('button.secondary')).toBe('Resend confirmation');
      expect(query('input')).toBeNull();
      expect(query('a.primary')).not.toBeNull();
    });

    it('asks for a new link for the userId of the link and says nothing is promised', async () => {
      await open();
      await fails(LINK_INVALID);

      query<HTMLButtonElement>('button.secondary')!.click();
      await stable();
      expect(resendConfirmationByLink).toHaveBeenCalledExactlyOnceWith({ userId: '0192f3a4' });
      expect(query<HTMLButtonElement>('button.secondary')?.disabled).toBe(true);

      resendCall.next();
      resendCall.complete();
      await stable();
      expect(text('app-banner.banner-info')).toBe(
        "If your email needs confirming, we've sent a new link.",
      );
      expect(query('a.primary')).not.toBeNull();
    });

    it('shows why a new link could not be asked for and lets the user try again', async () => {
      await open();
      await fails(LINK_INVALID);

      query<HTMLButtonElement>('button.secondary')!.click();
      await stable();
      resendCall.error(problem(429, ApiProblemDetailsCode.Rate_limit_exceeded));
      await stable();

      expect(text('app-banner.banner-danger[role="alert"]')).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
      );
      expect(query<HTMLButtonElement>('button.secondary')?.disabled).toBe(false);
    });

    it('offers no resend for a link without a userId, only Continue', async () => {
      await open('?token=abc');

      expect(query('button')).toBeNull();
      expect(text('a.primary')).toBe('Continue');
    });

    it.each([
      ['no userId', '?token=abc'],
      ['no token', '?userId=0192f3a4'],
      ['an empty token', '?userId=0192f3a4&token='],
      ['a blank userId', '?userId=%20&token=abc'],
      ['no values at all', ''],
    ])('sends nothing and shows the same screen for a link with %s', async (_name, queryString) => {
      await open(queryString);

      expect(confirmEmail).not.toHaveBeenCalled();
      expect(text('h1')).toBe("This link doesn't work");
      expect(query('app-banner')).not.toBeNull();
    });
  });

  describe('a check that could not be made', () => {
    it('shows the reason in an alert banner and offers Try again', async () => {
      await open();
      await fails(problem(429, ApiProblemDetailsCode.Rate_limit_exceeded));

      expect(text('h1')).toBe("We couldn't check your link");
      expect(text('app-banner')).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded]);
      expect(query('app-banner')?.getAttribute('role')).toBe('alert');
      expect(text('button.primary')).toBe('Try again');
      expect(query('a.primary')).toBeNull();
    });

    it('says the server cannot be reached when there is no connection', async () => {
      await open();
      await fails(new SwaggerException('Network', 0, '', {}, null));

      expect(text('app-banner')).toBe(NETWORK_ERROR_MESSAGE);
    });

    it('does not show server details for an unexpected server error', async () => {
      await open();
      await fails(problem(500, ApiProblemDetailsCode.Server_unexpected));

      expect(text('app-banner')).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Server_unexpected]);
    });

    it('checks the same link again on Try again and can then confirm', async () => {
      await open();
      await fails(problem(500, ApiProblemDetailsCode.Server_unexpected));

      query<HTMLButtonElement>('button.primary')!.click();
      await stable();
      expect(text('h1')).toBe('Confirming your email…');
      expect(confirmEmail).toHaveBeenCalledTimes(2);
      expect(confirmEmail).toHaveBeenLastCalledWith({ userId: '0192f3a4', token: 'a+b/c=' });

      await confirmed();
      expect(text('h1')).toBe('Your email is confirmed');
    });
  });
});
