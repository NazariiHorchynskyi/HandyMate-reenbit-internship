import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  HasNewNotificationsResponse,
  NotificationsClient,
  SwaggerException,
} from '../../api/generated/api-client';
import { RealtimeService } from '../realtime/realtime.service';
import { RealtimeStub, notificationCreated, realtimeStub } from '../realtime/realtime.testing';
import { NOTIFICATION_DOT_REFRESH_MS, NotificationDotService } from './notification-dot.service';

/*
 * The bell's dot (Design Note 6.7-T2, section 2, steps 1 to 2 and 7; decision A3 and B1): `GET /api/notifications/has-new`
 * on every `NavigationEnd`, when the app turns visible, and every 60 s while it is visible; one `switchMap`, so only the
 * latest answer counts; a failed read changes nothing; `clear()` sets the dot off and cancels a read in flight. Fake time
 * for the timer; the visibility is the document's.
 */

@Component({
  selector: 'app-screen',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Screen {}

function answer(hasNew: boolean): Observable<HasNewNotificationsResponse> {
  return of({ hasNew });
}

function offline(): Observable<never> {
  return throwError(() => new SwaggerException('x', 0, '', {}, null));
}

describe('NotificationDotService', () => {
  let read: ReturnType<typeof vi.fn<() => Observable<HasNewNotificationsResponse>>>;
  let service: NotificationDotService;

  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility('visible', false);
    read = vi.fn(() => answer(false));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'a', component: Screen },
          { path: 'b', component: Screen },
        ]),
        NotificationDotService,
        { provide: NotificationsClient, useValue: { getHasNewNotifications: read } },
      ],
    });
    service = TestBed.inject(NotificationDotService);
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  /** The document turns `state`, with the event the browser sends when it changes (not for the first value). */
  function setVisibility(state: 'visible' | 'hidden', notify = true): void {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    if (notify) {
      document.dispatchEvent(new Event('visibilitychange'));
    }
  }

  async function navigate(url: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    await vi.advanceTimersByTimeAsync(0);
  }

  it('shows no dot until a read has answered, and reads nothing by itself at once', async () => {
    expect(service.hasNew()).toBe(false);
    await vi.advanceTimersByTimeAsync(0);

    expect(read).not.toHaveBeenCalled();
    expect(service.hasNew()).toBe(false);
  });

  it('reads once on each navigation and shows what the latest answer says', async () => {
    read.mockReturnValue(answer(true));
    await navigate('/a');

    expect(read).toHaveBeenCalledTimes(1);
    expect(service.hasNew()).toBe(true);

    read.mockReturnValue(answer(false));
    await navigate('/b');

    expect(read).toHaveBeenCalledTimes(2);
    expect(service.hasNew()).toBe(false);
  });

  // Added in the 6.7-T2 PR review: a search typed into `?q=` or a tab in `?tab=` is the same screen.
  it('reads nothing more when only the query or the fragment changes, and again on another screen', async () => {
    await navigate('/a');
    expect(read).toHaveBeenCalledTimes(1);

    await navigate('/a?q=duct');
    await navigate('/a?q=duct&tab=invoices');
    await navigate('/a?tab=invoices#top');
    expect(read).toHaveBeenCalledTimes(1);

    await navigate('/b?q=duct');
    expect(read).toHaveBeenCalledTimes(2);
    await navigate('/a?q=duct');
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('keeps the last value when a read fails, and reads again on the next trigger', async () => {
    read.mockReturnValue(answer(true));
    await navigate('/a');
    expect(service.hasNew()).toBe(true);

    read.mockReturnValue(offline());
    await navigate('/b');
    expect(read).toHaveBeenCalledTimes(2);
    expect(service.hasNew()).toBe(true);

    read.mockReturnValue(answer(false));
    await navigate('/a');
    expect(service.hasNew()).toBe(false);
  });

  it('shows no dot when the first read fails', async () => {
    read.mockReturnValue(offline());
    await navigate('/a');

    expect(read).toHaveBeenCalledTimes(1);
    expect(service.hasNew()).toBe(false);
  });

  describe('the app turns visible and hidden', () => {
    it('reads once when the app becomes visible again, and not when it is hidden', async () => {
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(0);
      expect(read).not.toHaveBeenCalled();

      read.mockReturnValue(answer(true));
      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);

      expect(read).toHaveBeenCalledTimes(1);
      expect(service.hasNew()).toBe(true);
    });

    it('reads every 60 seconds while the app is visible', async () => {
      expect(NOTIFICATION_DOT_REFRESH_MS).toBe(60_000);

      await vi.advanceTimersByTimeAsync(59_000);
      expect(read).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1_000);
      expect(read).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(read).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(read).toHaveBeenCalledTimes(3);
    });

    it('has no timer while the app is hidden, and starts it again, with a read at once, when it is back', async () => {
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(read).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);

      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);
      expect(read).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(read).toHaveBeenCalledTimes(2);
    });

    it('starts with no timer when the app opens hidden', () => {
      TestBed.resetTestingModule();
      setVisibility('hidden', false);
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          NotificationDotService,
          { provide: NotificationsClient, useValue: { getHasNewNotifications: read } },
        ],
      });
      TestBed.inject(NotificationDotService);

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('only the latest answer counts', () => {
    it('drops the answer of an older read that a newer one replaced', async () => {
      const first = new Subject<HasNewNotificationsResponse>();
      const second = new Subject<HasNewNotificationsResponse>();
      read.mockReturnValueOnce(first).mockReturnValueOnce(second);
      await navigate('/a');
      await navigate('/b');

      second.next({ hasNew: false });
      second.complete();
      first.next({ hasNew: true });
      first.complete();

      expect(read).toHaveBeenCalledTimes(2);
      expect(service.hasNew()).toBe(false);
    });

    it('clear() turns the dot off at once', async () => {
      read.mockReturnValue(answer(true));
      await navigate('/a');
      expect(service.hasNew()).toBe(true);

      service.clear();

      expect(service.hasNew()).toBe(false);
    });

    it('clear() cancels a read in flight, so its older answer cannot bring the dot back', async () => {
      const inFlight = new Subject<HasNewNotificationsResponse>();
      read.mockReturnValue(inFlight);
      await navigate('/a');
      expect(inFlight.observed).toBe(true);

      service.clear();
      expect(inFlight.observed, 'the read is cancelled').toBe(false);
      inFlight.next({ hasNew: true });

      expect(service.hasNew()).toBe(false);
    });

    it('reads again after clear() on the next trigger', async () => {
      await navigate('/a');
      service.clear();
      read.mockReturnValue(answer(true));

      await navigate('/b');

      expect(service.hasNew()).toBe(true);
    });
  });

  describe('live updates (Design Note live updates T2)', () => {
    let realtime: RealtimeStub;

    /** The service with the shell's `RealtimeService` as a stand-in, `connected` or not. */
    function createWithRealtime(connected: boolean): void {
      TestBed.resetTestingModule();
      realtime = realtimeStub(connected);
      TestBed.configureTestingModule({
        providers: [
          provideRouter([
            { path: 'a', component: Screen },
            { path: 'b', component: Screen },
          ]),
          NotificationDotService,
          { provide: NotificationsClient, useValue: { getHasNewNotifications: read } },
          { provide: RealtimeService, useValue: realtime },
        ],
      });
      service = TestBed.inject(NotificationDotService);
    }

    it('turns the dot on for an event, with no has-new read', async () => {
      createWithRealtime(true);
      await vi.advanceTimersByTimeAsync(0);

      realtime.notifications$.next(notificationCreated());
      await vi.advanceTimersByTimeAsync(0);

      expect(service.hasNew()).toBe(true);
      expect(read).not.toHaveBeenCalled();
    });

    it('an event wins over a read in flight, and clear() still wins over both', async () => {
      createWithRealtime(true);
      const inFlight = new Subject<HasNewNotificationsResponse>();
      read.mockReturnValue(inFlight);
      await navigate('/a');

      realtime.notifications$.next(notificationCreated());
      expect(service.hasNew()).toBe(true);
      expect(inFlight.observed, 'its answer cannot turn the dot off again').toBe(false);

      service.clear();
      inFlight.next({ hasNew: true });
      expect(service.hasNew()).toBe(false);

      realtime.notifications$.next(notificationCreated({ notificationId: 'n-2' }));
      expect(service.hasNew(), 'a new answer after clear()').toBe(true);
    });

    it('runs no 60-second timer while connected, and still reads on each navigation', async () => {
      createWithRealtime(true);
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(read).not.toHaveBeenCalled();

      await navigate('/a');
      await navigate('/b');
      expect(read).toHaveBeenCalledTimes(2);
    });

    it('reads every 60 seconds while visible and not connected', async () => {
      createWithRealtime(false);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(read).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(read).toHaveBeenCalledTimes(2);
    });

    it('stops the timer when the connection opens, and starts it again when it drops', async () => {
      createWithRealtime(false);
      await vi.advanceTimersByTimeAsync(30_000);

      realtime.connected.set(true);
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(read).not.toHaveBeenCalled();

      realtime.connected.set(false);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(read).toHaveBeenCalledTimes(1);
    });

    it('reads once each time the hub connects, the first time too', async () => {
      createWithRealtime(true);
      read.mockReturnValue(answer(true));

      realtime.catchUp$.next();
      await vi.advanceTimersByTimeAsync(0);

      expect(read).toHaveBeenCalledTimes(1);
      expect(service.hasNew()).toBe(true);
    });

    it('reads once when the app turns visible again, connected or not', async () => {
      createWithRealtime(true);

      setVisibility('hidden');
      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);

      expect(read).toHaveBeenCalledTimes(1);
    });
  });

  it('stops listening and reading when it is destroyed', async () => {
    TestBed.resetTestingModule();

    setVisibility('visible');
    await vi.advanceTimersByTimeAsync(5 * 60_000);

    expect(read).not.toHaveBeenCalled();
  });
});
