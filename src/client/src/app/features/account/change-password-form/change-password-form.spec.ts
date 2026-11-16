import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../../api/generated/api-client';
import { AuthService } from '../../../auth/auth.service';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ChangePasswordForm, PASSWORD_CHANGED_MESSAGE } from './change-password-form';

const WRONG_CURRENT = 'Wrong current password.';
const UNCHANGED = 'The new password must be different from the current one.';
const MISMATCH = "Passwords don't match.";
const HINT = 'At least 8 characters, with a capital letter and a digit.';

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('ChangePasswordForm', () => {
  let fixture: ComponentFixture<ChangePasswordForm>;
  let changePassword: Mock<AuthService['changePassword']>;
  let call: ReturnType<typeof deferred<void>>;
  let toast: ToastService;

  beforeEach(async () => {
    changePassword = vi.fn<AuthService['changePassword']>(() => {
      call = deferred<void>();
      return call.promise;
    });
    TestBed.configureTestingModule({
      providers: [
        // A stub: the form's own calls are checked here; AuthService has its own tests.
        { provide: AuthService, useValue: { changePassword } },
        {
          provide: CurrentUserService,
          useValue: { user: signal({ email: 'owner@example.com', emailVerified: true }) },
        },
        ToastService,
      ],
    });
    toast = TestBed.inject(ToastService);
    fixture = TestBed.createComponent(ChangePasswordForm);
    await fixture.whenStable();
  });

  function host(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function input(id: string): HTMLInputElement {
    return host().querySelector<HTMLInputElement>(`#${id}`)!;
  }

  const current = () => input('change-password-current');
  const newPassword = () => input('change-password-new');
  const confirm = () => input('change-password-confirm');

  function errorsOf(id: string): string[] {
    return Array.from(host().querySelectorAll(`#${id} li`)).map(
      (item) => item.textContent?.trim() ?? '',
    );
  }

  const currentErrors = () => errorsOf('change-password-current-error');
  const newErrors = () => errorsOf('change-password-new-error');
  const confirmErrors = () => errorsOf('change-password-confirm-error');

  function button(): HTMLButtonElement {
    return host().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  }

  async function stable() {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function type(field: HTMLInputElement, value: string) {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await stable();
  }

  async function fill(currentValue: string, newValue: string, confirmValue = newValue) {
    await type(current(), currentValue);
    await type(newPassword(), newValue);
    await type(confirm(), confirmValue);
  }

  async function submit() {
    button().click();
    await stable();
  }

  it('has the three password fields, each with Show/Hide, the hint and Change password', () => {
    expect(host().querySelector('h2')?.textContent?.trim()).toBe('Change password');
    const labels = Array.from(host().querySelectorAll('label')).map((label) =>
      label.textContent?.trim(),
    );
    expect(labels).toEqual(['Current password', 'New password', 'Confirm new password']);
    for (const field of [current(), newPassword(), confirm()]) {
      expect(field.type).toBe('password');
      expect(host().querySelector(`button[aria-controls="${field.id}"]`)).not.toBeNull();
    }
    expect(current().getAttribute('autocomplete')).toBe('current-password');
    expect(newPassword().getAttribute('autocomplete')).toBe('new-password');
    expect(host().querySelector('#change-password-hint')?.textContent?.trim()).toBe(HINT);
    expect(newPassword().getAttribute('aria-describedby')).toBe('change-password-hint');
    expect(button().textContent?.trim()).toBe('Change password');
  });

  it('has a hidden username field with the sign-in email for password managers', () => {
    const username = host().querySelector<HTMLInputElement>('form input[autocomplete="username"]')!;

    expect(username.value).toBe('owner@example.com');
    expect(username.readOnly).toBe(true);
    expect(username.hidden).toBe(true);
    expect(username.tabIndex).toBe(-1);
    expect(username.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows no error before the first tap', async () => {
    await fill('', 'abc', 'x');

    expect(currentErrors()).toEqual([]);
    expect(newErrors()).toEqual([]);
    expect(confirmErrors()).toEqual([]);
  });

  it('sends nothing with every field empty: the errors under the fields, focus on the first', async () => {
    await submit();

    expect(changePassword).not.toHaveBeenCalled();
    expect(currentErrors()).toEqual([WRONG_CURRENT]);
    expect(newErrors()).toEqual([
      'Use at least 8 characters.',
      'Add a capital letter (A–Z).',
      'Add a digit (0–9).',
    ]);
    expect(confirmErrors()).toEqual([]);
    expect(current().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(current());
  });

  it('sends nothing for a weak new password: one text per broken rule, the hint kept, focus on the field', async () => {
    await fill('Password1', 'abcdefg1');
    await submit();

    expect(changePassword).not.toHaveBeenCalled();
    expect(newErrors()).toEqual(['Add a capital letter (A–Z).']);
    expect(host().querySelector('#change-password-hint')?.textContent?.trim()).toBe(HINT);
    expect(newPassword().getAttribute('aria-describedby')).toBe(
      'change-password-hint change-password-new-error',
    );
    expect(document.activeElement).toBe(newPassword());
  });

  it('sends nothing when the confirmation differs: "Passwords don\'t match.", focus on it', async () => {
    await fill('Password1', 'NewPassword2', 'NewPassword3');
    await submit();

    expect(changePassword).not.toHaveBeenCalled();
    expect(currentErrors()).toEqual([]);
    expect(newErrors()).toEqual([]);
    expect(confirmErrors()).toEqual([MISMATCH]);
    expect(document.activeElement).toBe(confirm());
  });

  it('sends nothing when the new password is the current one, focus on it', async () => {
    await fill('Password1', 'Password1');
    await submit();

    expect(changePassword).not.toHaveBeenCalled();
    expect(newErrors()).toEqual([UNCHANGED]);
    expect(document.activeElement).toBe(newPassword());
  });

  it('follows typing after the first tap', async () => {
    await fill('Password1', 'Password1');
    await submit();

    await type(newPassword(), 'NewPassword2');
    expect(newErrors()).toEqual([]);
    expect(confirmErrors()).toEqual([MISMATCH]);

    await type(confirm(), 'NewPassword2');
    expect(confirmErrors()).toEqual([]);
  });

  it('sends the current and the new password, never the confirmation, and is busy meanwhile', async () => {
    await fill('Password1', 'NewPassword2');
    await submit();

    expect(changePassword).toHaveBeenCalledExactlyOnceWith('Password1', 'NewPassword2');
    expect(button().disabled).toBe(true);
    expect(button().getAttribute('aria-busy')).toBe('true');
    expect(button().querySelector('app-spinner')).not.toBeNull();

    // The passwords cannot be edited while they are on their way.
    for (const field of [current(), newPassword(), confirm()]) {
      expect(field.readOnly).toBe(true);
    }

    button().click();
    await stable();
    expect(changePassword).toHaveBeenCalledOnce();

    call.reject(problem(429, 'rate_limit.exceeded'));
    await stable();
    for (const field of [current(), newPassword(), confirm()]) {
      expect(field.readOnly).toBe(false);
    }
  });

  it('on success clears the fields, shows no error and says "Saved."', async () => {
    await fill('Password1', 'NewPassword2');
    await submit();

    call.resolve();
    await stable();

    expect(toast.toast()?.message).toBe(PASSWORD_CHANGED_MESSAGE);
    expect(PASSWORD_CHANGED_MESSAGE).toBe('Saved.');
    expect([current().value, newPassword().value, confirm().value]).toEqual(['', '', '']);
    expect(currentErrors()).toEqual([]);
    expect(newErrors()).toEqual([]);
    expect(button().disabled).toBe(false);
  });

  it('shows a wrong current password under the field until it is edited', async () => {
    await fill('Wrong1Password', 'NewPassword2');
    await submit();

    call.reject(
      problem(400, ApiProblemDetailsCode.Validation_failed, [
        { field: 'currentPassword', code: ApiProblemDetailsCode.Auth_current_password_wrong },
      ]),
    );
    await stable();

    expect(currentErrors()).toEqual([WRONG_CURRENT]);
    expect(document.activeElement).toBe(current());
    expect(toast.toast()).toBeNull();
    // What was typed stays.
    expect(newPassword().value).toBe('NewPassword2');

    await type(current(), 'Password1');
    expect(currentErrors()).toEqual([]);
  });

  it('still says "Saved." when the page was left before the change finished', async () => {
    await fill('Password1', 'NewPassword2');
    await submit();

    fixture.destroy();
    call.resolve();
    await new Promise((resolve) => setTimeout(resolve));

    expect(toast.toast()?.message).toBe(PASSWORD_CHANGED_MESSAGE);
  });

  it("shows the server's error for the new password under it", async () => {
    await fill('Password1', 'NewPassword2');
    await submit();

    call.reject(
      problem(400, ApiProblemDetailsCode.Validation_failed, [
        { field: 'newPassword', code: ApiProblemDetailsCode.Auth_password_unchanged },
      ]),
    );
    await stable();

    expect(newErrors()).toEqual([UNCHANGED]);
    expect(document.activeElement).toBe(newPassword());
  });

  it.each([
    [
      'too many attempts',
      problem(429, ApiProblemDetailsCode.Rate_limit_exceeded),
      ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    ],
    ['no connection', new SwaggerException('x', 0, '', {}, null), NETWORK_ERROR_MESSAGE],
  ])('shows %s as a message for the whole form that takes focus', async (_, error, text) => {
    await fill('Password1', 'NewPassword2');
    await submit();

    call.reject(error);
    await stable();
    await stable();

    const banner = host().querySelector('app-banner');
    expect(banner?.textContent?.trim()).toBe(text);
    expect(banner === document.activeElement || banner?.contains(document.activeElement)).toBe(
      true,
    );
    expect(current().value).toBe('Password1');

    // The next tap clears it.
    await submit();
    expect(host().querySelector('app-banner')).toBeNull();
  });
});
