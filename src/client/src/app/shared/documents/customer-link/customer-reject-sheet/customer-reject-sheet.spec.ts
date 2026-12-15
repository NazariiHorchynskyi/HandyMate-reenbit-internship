import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { controlsNamed, inOrder, isInactive, text } from '../../documents.testing';
import { CustomerRejectSheet, REJECT_COMMENT_MAX_LENGTH } from './customer-reject-sheet';
import { RejectSendResult } from './reject-send-result';

/*
 * The shared Reject sheet of the Customer's pages (Design Note 5.10-T2, decision 1), with the page's `send` stubbed:
 * the sending cycle (trim, the 1,000-character check, one call at a time, Try again, the field error) on its own.
 * Found by role, accessible name and visible text only.
 */

@Component({
  imports: [CustomerRejectSheet],
  template: `
    <button type="button" (click)="open.set(true)">Reject</button>
    @if (open()) {
      <app-customer-reject-sheet
        [send]="send"
        [(comment)]="comment"
        (closeRequested)="closed()"
        (finished)="finished()"
      />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly open = signal(false);
  readonly comment = signal('');
  send = vi.fn<(comment: string) => Promise<RejectSendResult>>(() =>
    Promise.resolve({ kind: 'done' }),
  );
  readonly closes = vi.fn();
  readonly finishes = vi.fn();

  closed(): void {
    this.closes();
    this.open.set(false);
  }

  finished(): void {
    this.finishes();
    this.open.set(false);
  }
}

describe('CustomerRejectSheet', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    document.body.appendChild(fixture.nativeElement);
    await settle();
  });

  afterEach(() => {
    fixture.nativeElement.remove();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function sheet(): HTMLElement | null {
    return root().querySelector<HTMLElement>('[role="dialog"]');
  }

  function field(): HTMLTextAreaElement {
    return sheet()!.querySelector('textarea')!;
  }

  function sendButton(): HTMLElement {
    return controlsNamed(sheet()!, 'Send')[0] ?? controlsNamed(sheet()!, 'Try again')[0];
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise<void>((resolve) => setTimeout(resolve));
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  async function openSheet(): Promise<void> {
    const reject = controlsNamed(root(), 'Reject')[0];
    reject.focus();
    reject.click();
    await settle();
  }

  async function typeComment(value: string): Promise<void> {
    field().value = value;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function tap(control: HTMLElement | undefined): Promise<void> {
    expect(control).toBeTruthy();
    control!.click();
    await settle();
  }

  it('shows the title, ✕, the field with the comment typed before, the hint and Send; the focus is in the field', async () => {
    host.comment.set('Skip the hedge.');
    await openSheet();

    expect(
      inOrder(text(sheet()!), [
        'What would you like changed?',
        'Required · up to 1,000 characters',
        'Send',
      ]),
    ).toBe(true);
    expect(controlsNamed(sheet()!, 'Close')).toHaveLength(1);
    expect(field().value).toBe('Skip the hedge.');
    expect(document.activeElement).toBe(field());
    expect(field().getAttribute('aria-describedby')).toBe('reject-comment-hint');
  });

  it("Send is inactive while the comment is empty or only spaces, and typing writes the page's comment", async () => {
    await openSheet();
    expect(isInactive(sendButton())).toBe(true);

    await typeComment('   ');
    expect(isInactive(sendButton())).toBe(true);

    await typeComment('Skip the hedge.');
    expect(isInactive(sendButton())).toBe(false);
    expect(host.comment()).toBe('Skip the hedge.');
  });

  it('sends the trimmed comment once while the call is on its way, and emits finished on done', async () => {
    let answer!: (result: RejectSendResult) => void;
    host.send.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await openSheet();
    await typeComment('  Skip the hedge.\nCall me first.  ');

    await tap(sendButton());
    expect(sendButton().getAttribute('aria-busy')).toBe('true');
    await tap(sendButton());

    expect(host.send).toHaveBeenCalledExactlyOnceWith('Skip the hedge.\nCall me first.');

    answer({ kind: 'done' });
    await settle();

    expect(host.finishes).toHaveBeenCalledOnce();
    expect(sheet()).toBeNull();
  });

  it('over 1,000 characters after trimming: the error under the field and no call; typing clears it; 1,000 is sent', async () => {
    await openSheet();
    await typeComment(`  ${'x'.repeat(REJECT_COMMENT_MAX_LENGTH + 1)}  `);

    await tap(sendButton());

    expect(host.send).not.toHaveBeenCalled();
    expect(
      inOrder(text(sheet()!), [
        'This is too long. Please shorten it.',
        'Required · up to 1,000 characters',
      ]),
    ).toBe(true);
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(field().getAttribute('aria-describedby')).toBe(
      'reject-comment-hint reject-comment-error',
    );

    await typeComment(`  ${'x'.repeat(REJECT_COMMENT_MAX_LENGTH)}  `);
    expect(text(sheet()!)).not.toContain('This is too long.');
    await tap(sendButton());

    expect(host.send).toHaveBeenCalledOnce();
  });

  it.each([
    ['failed', () => Promise.resolve<RejectSendResult>({ kind: 'failed' })],
    ['a rejected promise', () => Promise.reject(new Error('x'))],
  ])(
    '%s: the sheet stays with "Couldn\'t send…" and Try again in place of Send, the comment kept; Try again sends again',
    async (_, result) => {
      host.send.mockImplementationOnce(result);
      await openSheet();
      await typeComment('Skip the hedge.');

      await tap(sendButton());

      const footer = sheet()!.querySelector<HTMLElement>('.footer')!;
      expect(
        inOrder(text(footer), ["Couldn't send. Check your signal and try again.", 'Try again']),
      ).toBe(true);
      expect(footer.querySelector('[role="alert"] app-icon')).not.toBeNull();
      expect(controlsNamed(sheet()!, 'Send')).toHaveLength(0);
      expect(field().value).toBe('Skip the hedge.');
      expect(host.finishes).not.toHaveBeenCalled();

      await tap(controlsNamed(sheet()!, 'Try again')[0]);

      expect(host.send).toHaveBeenCalledTimes(2);
      expect(host.finishes).toHaveBeenCalledOnce();
    },
  );

  it('after "Couldn\'t send…", typing takes the line away and the button reads Send again', async () => {
    host.send.mockResolvedValueOnce({ kind: 'failed' });
    await openSheet();
    await typeComment('Skip the hedge.');
    await tap(sendButton());
    expect(text(sheet()!)).toContain("Couldn't send");
    expect(controlsNamed(sheet()!, 'Try again')).toHaveLength(1);

    await typeComment('Skip the hedge, please.');

    expect(text(sheet()!)).not.toContain("Couldn't send");
    expect(controlsNamed(sheet()!, 'Try again')).toHaveLength(0);
    expect(controlsNamed(sheet()!, 'Send')).toHaveLength(1);
  });

  it('invalid: its message under the field, the sheet stays, no "Couldn\'t send"', async () => {
    host.send.mockResolvedValueOnce({ kind: 'invalid', message: 'Please tell us what to change.' });
    await openSheet();
    await typeComment('Skip the hedge.');

    await tap(sendButton());

    expect(sheet()).not.toBeNull();
    expect(text(sheet()!)).toContain('Please tell us what to change.');
    expect(text(sheet()!)).not.toContain("Couldn't send");
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(host.finishes).not.toHaveBeenCalled();
  });

  it('✕, Esc and the scrim emit closeRequested and send nothing; the focus goes back to Reject', async () => {
    for (const close of [
      async () => tap(controlsNamed(sheet()!, 'Close')[0]),
      async () => {
        sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await settle();
      },
      async () => tap(root().querySelector<HTMLElement>('app-sheet .scrim')!),
    ]) {
      await openSheet();
      await close();

      expect(sheet()).toBeNull();
      expect(document.activeElement).toBe(controlsNamed(root(), 'Reject')[0]);
    }
    expect(host.closes).toHaveBeenCalledTimes(3);
    expect(host.send).not.toHaveBeenCalled();
  });

  it('✕, Esc and the scrim do nothing while sending', async () => {
    host.send.mockReturnValue(new Promise(() => undefined));
    await openSheet();
    await typeComment('Skip the hedge.');
    await tap(sendButton());

    await tap(controlsNamed(sheet()!, 'Close')[0]);
    sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    await tap(root().querySelector<HTMLElement>('app-sheet .scrim')!);

    expect(sheet()).not.toBeNull();
    expect(host.closes).not.toHaveBeenCalled();
  });

  it('shows markup in the comment as text', async () => {
    await openSheet();
    await typeComment('<b>no</b>');

    expect(field().value).toBe('<b>no</b>');
    expect(root().querySelector('b')).toBeNull();
  });
});
