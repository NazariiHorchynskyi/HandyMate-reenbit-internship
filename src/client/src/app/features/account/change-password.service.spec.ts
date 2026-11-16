import { TestBed } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { AuthService } from '../../auth/auth.service';
import { ChangePasswordService } from './change-password.service';

describe('ChangePasswordService', () => {
  let changePassword: Mock<AuthService['changePassword']>;
  let finish: () => void;
  let service: ChangePasswordService;

  beforeEach(() => {
    changePassword = vi.fn<AuthService['changePassword']>(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    TestBed.configureTestingModule({
      providers: [ChangePasswordService, { provide: AuthService, useValue: { changePassword } }],
    });
    service = TestBed.inject(ChangePasswordService);
  });

  it('is busy while the change is on its way and sends only one at a time', async () => {
    const first = service.change('Password1', 'NewPassword2');

    expect(service.submitting()).toBe(true);
    await expect(service.change('Password1', 'NewPassword2')).resolves.toEqual({ kind: 'busy' });
    expect(changePassword).toHaveBeenCalledOnce();

    finish();
    await expect(first).resolves.toEqual({ kind: 'changed' });
    expect(service.submitting()).toBe(false);
  });
});
