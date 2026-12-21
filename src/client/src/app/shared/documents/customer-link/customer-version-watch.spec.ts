import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { SwaggerException } from '../../../api/generated/api-client';
import {
  CustomerVersionWatch,
  IDLE_STOP_MS,
  VERSION_CHECK_INTERVAL_MS,
} from './customer-version-watch';

/*
 * `CustomerVersionWatch` on its own (Design Note 5.9-T2, decision 3), provided by a stand-in page, with `setInterval`
 * faked so the 60-second check runs when the test moves the clock. The Estimate page spec covers it through the page.
 */

@Component({
  selector: 'app-watching-page',
  template: '',
  providers: [CustomerVersionWatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class WatchingPage {
  readonly watch = inject(CustomerVersionWatch);
}

describe('CustomerVersionWatch', () => {
  let fixture: ComponentFixture<WatchingPage>;
  let watch: CustomerVersionWatch;
  let read: ReturnType<typeof vi.fn<() => Observable<number>>>;
  let found: ReturnType<typeof vi.fn<(version: number) => void>>;
  let ended: ReturnType<typeof vi.fn<(error: unknown) => void>>;
  let visibility: DocumentVisibilityState;
  const shown = signal<number | null>(3);
  const paused = signal(false);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
    shown.set(3);
    paused.set(false);
    read = vi.fn(() => of(3));
    found = vi.fn();
    ended = vi.fn();
    fixture = TestBed.createComponent(WatchingPage);
    watch = fixture.componentInstance.watch;
    watch.start({ read, shown, paused, found, ended });
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  async function settle(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    await settle();
  }

  async function setVisibility(state: DocumentVisibilityState): Promise<void> {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  }

  it('asks every 60 seconds and reports each version', async () => {
    read.mockReturnValueOnce(of(5)).mockReturnValueOnce(of(4));

    await wait(VERSION_CHECK_INTERVAL_MS - 1);
    expect(read).not.toHaveBeenCalled();
    await wait(1);
    await wait(VERSION_CHECK_INTERVAL_MS);

    expect(found.mock.calls).toEqual([[5], [4]]);
  });

  it('checks nothing while no document shows, and runs again once one does', async () => {
    shown.set(null);
    await settle();

    await wait(3 * VERSION_CHECK_INTERVAL_MS);
    await setVisibility('hidden');
    await setVisibility('visible');
    expect(read).not.toHaveBeenCalled();

    shown.set(3);
    await settle();
    await wait(VERSION_CHECK_INTERVAL_MS);
    expect(read).toHaveBeenCalledOnce();
  });

  it('stops the timer while paused; a return to the tab still checks', async () => {
    paused.set(true);
    await settle();

    await wait(3 * VERSION_CHECK_INTERVAL_MS);
    expect(read).not.toHaveBeenCalled();

    await setVisibility('hidden');
    await setVisibility('visible');
    expect(read).toHaveBeenCalledOnce();
  });

  it('checks nothing while the tab is hidden, at once when it comes back, then every 60 seconds', async () => {
    await setVisibility('hidden');
    await wait(3 * VERSION_CHECK_INTERVAL_MS);
    expect(read).not.toHaveBeenCalled();

    await setVisibility('visible');
    expect(read).toHaveBeenCalledOnce();
    await wait(VERSION_CHECK_INTERVAL_MS);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('runs one check at a time', async () => {
    const answer = new Subject<number>();
    read.mockReturnValueOnce(answer);

    await wait(VERSION_CHECK_INTERVAL_MS);
    void watch.check();
    await setVisibility('hidden');
    await setVisibility('visible');
    expect(read).toHaveBeenCalledOnce();

    answer.next(4);
    answer.complete();
    await settle();
    // The return to the tab while the check was on its way: exactly one more check, right after it.
    expect(read).toHaveBeenCalledTimes(2);
    await watch.check();
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('reports 404 and 410 to ended, and ignores any other failure', async () => {
    const bare = (status: number) => new SwaggerException('x', status, '', {}, null);
    read
      .mockReturnValueOnce(throwError(() => bare(0)))
      .mockReturnValueOnce(throwError(() => bare(503)))
      .mockReturnValueOnce(throwError(() => bare(404)))
      .mockReturnValueOnce(throwError(() => ({ status: 410 })));

    await wait(2 * VERSION_CHECK_INTERVAL_MS);
    expect(ended).not.toHaveBeenCalled();
    expect(found).not.toHaveBeenCalled();

    await wait(2 * VERSION_CHECK_INTERVAL_MS);
    expect(ended).toHaveBeenCalledTimes(2);
  });

  it('stops after 60 idle minutes; wake checks at once and starts it again', async () => {
    const checks = IDLE_STOP_MS / VERSION_CHECK_INTERVAL_MS;

    await wait(IDLE_STOP_MS + 5 * VERSION_CHECK_INTERVAL_MS);
    expect(read).toHaveBeenCalledTimes(checks);

    watch.wake();
    await settle();
    expect(read).toHaveBeenCalledTimes(checks + 1);
    await wait(VERSION_CHECK_INTERVAL_MS);
    expect(read).toHaveBeenCalledTimes(checks + 2);
  });

  it('wake while active only restarts the idle count, with no check', async () => {
    await wait(IDLE_STOP_MS - VERSION_CHECK_INTERVAL_MS);
    watch.wake();
    await settle();
    expect(read).toHaveBeenCalledTimes(IDLE_STOP_MS / VERSION_CHECK_INTERVAL_MS - 1);

    await wait(2 * VERSION_CHECK_INTERVAL_MS);
    expect(read).toHaveBeenCalledTimes(IDLE_STOP_MS / VERSION_CHECK_INTERVAL_MS + 1);
  });

  it.each([
    {
      why: 'answers',
      answer: (subject: Subject<number>) => subject.next(4),
      reported: () => found,
    },
    {
      why: 'fails with 410',
      answer: (subject: Subject<number>) => subject.error({ status: 410 }),
      reported: () => ended,
    },
  ])(
    'a check that $why after the page is destroyed reports nothing',
    async ({ answer, reported }) => {
      const subject = new Subject<number>();
      read.mockReturnValueOnce(subject);
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(read).toHaveBeenCalledOnce();

      fixture.destroy();
      answer(subject);
      subject.complete();
      await new Promise<void>((resolve) => setTimeout(resolve));

      expect(reported()).not.toHaveBeenCalled();
    },
  );

  it('checks nothing and reports nothing once the page is destroyed', async () => {
    read.mockReturnValueOnce(NEVER);
    await wait(VERSION_CHECK_INTERVAL_MS);
    fixture.destroy();

    await vi.advanceTimersByTimeAsync(3 * VERSION_CHECK_INTERVAL_MS);
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));

    expect(read).toHaveBeenCalledOnce();
    expect(found).not.toHaveBeenCalled();
  });
});
