import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterOutlet } from '@angular/router';
import { Icon } from '../../../../shared/ui/icon/icon';
import { SIGN_IN_PATH, SignUpFlow } from '../sign-up-flow';

/** Route `data` of each sign-up step. */
export interface SignUpStepData {
  /** 1 for the email, 2 for the password. */
  readonly step: 1 | 2;
  /** Where Back goes. */
  readonly back: string;
}

export const SIGN_UP_STEP_COUNT = 2;

/**
 * The frame around both sign-up steps: Back, "Step n of 2" and the progress bar, in a white page on phones and
 * tablets and in a centred card on desktop. Leaving sign-up drops what was typed.
 */
@Component({
  selector: 'app-sign-up-shell',
  imports: [Icon, RouterLink, RouterOutlet],
  templateUrl: './sign-up-shell.html',
  styleUrl: './sign-up-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpShell {
  private readonly route = inject(ActivatedRoute);
  private readonly flow = inject(SignUpFlow);

  /** Back is off while the sign-up request is on its way, so the user waits for its result. */
  protected readonly submitting = this.flow.submitting;
  protected readonly stepCount = SIGN_UP_STEP_COUNT;
  protected readonly step = signal<SignUpStepData['step']>(1);
  protected readonly back = signal(SIGN_IN_PATH);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.flow.reset());
  }

  protected onActivate(): void {
    const data = this.route.firstChild?.snapshot.data as Partial<SignUpStepData> | undefined;
    this.step.set(data?.step ?? 1);
    this.back.set(data?.back ?? SIGN_IN_PATH);
  }
}
