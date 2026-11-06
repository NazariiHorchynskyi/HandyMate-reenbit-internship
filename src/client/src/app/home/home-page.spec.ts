import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth/auth.service';
import { HomePage } from './home-page';

describe('HomePage', () => {
  let signOut: ReturnType<typeof vi.fn>;
  let finishSignOut: () => void;

  beforeEach(() => {
    signOut = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishSignOut = resolve;
        }),
    );
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { signOut } }],
    });
  });

  async function render(): Promise<HTMLButtonElement> {
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector('button')!;
  }

  it('has a Sign out button', async () => {
    const button = await render();

    expect(button.textContent?.trim()).toBe('Sign out');
    expect(button.type).toBe('button');
    expect(button.disabled).toBe(false);
  });

  it('signs out when the button is clicked', async () => {
    const button = await render();

    button.click();

    expect(signOut).toHaveBeenCalledOnce();
  });

  it('disables the button while signing out, and enables it again if the page is still open', async () => {
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;

    button.click();
    await fixture.whenStable();
    expect(button.disabled).toBe(true);

    finishSignOut();
    // Let the component's `await` continue, then render.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    expect(button.disabled).toBe(false);
  });
});
