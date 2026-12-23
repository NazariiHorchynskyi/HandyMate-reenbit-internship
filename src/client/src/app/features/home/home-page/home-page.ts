import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { HomeResponse, HomeVisitResponse } from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { formatWeekdayDate } from '../../../shared/formatting/formatting';
import {
  DEFAULTED_TIME_ZONE_MESSAGE,
  DefaultTimeZoneNoticeService,
} from '../../../shared/time/default-time-zone-notice.service';
import { VISIT_NOW, VisitNow, provideVisitNow } from '../../../shared/time/visit-now';
import { Banner } from '../../../shared/ui/banner/banner';
import { FIT_CARDS } from '../fit-cards';
import { HomeService } from '../home.service';
import { HomeVisitCard } from '../home-visit-card/home-visit-card';

const MINUTE_MS = 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;
/** The timer is re-armed at least every hour, so a DST night (wall-clock minutes off by an hour) is late by little. */
const MAX_TIMER_MINUTES = 60;

/** `GET /api/home`: on its way the first time, answered, or failed. */
type HomeState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly home: HomeResponse }
  | { readonly kind: 'failed' };

/**
 * The Home screen (Story 3.8; `layouts/home/`; Design Note 3.8-T2 build): today's date as the header title with the
 * Notifications bell (Design Note 6.7-T2), the greeting, "Visits in the next 3 days" with as many whole cards as fit and "N of M", and See all jobs.
 *
 * - It waits for both `GET /api/me` (`CurrentUserService.loaded`: the Provider's time zone of `VISIT_NOW`) and
 *   `GET /api/home`; until both have answered it draws nothing. A failed read shows only "Couldn't load." and Try
 *   again; a failed reload keeps a Home already shown.
 * - Only the Visits that are not over by `VISIT_NOW` are kept. A timer at the earliest end (or the next midnight)
 *   reads "now" again, so an ended Visit leaves and the day labels follow the date.
 * - Fitting (decision D1): the kept cards are drawn once in a card area that takes the free height, hidden; the page
 *   measures the area and the cards, asks `FIT_CARDS` how many fit, then shows those and lets the area grow. A size
 *   change of the greeting and heading block (width, text size) or of the window measures again.
 * - When the app comes back to the foreground, Home reads `GET /api/home` again, keeping the cards until it answers.
 * - After a sign-up that set Eastern Time by default, an info banner with no button says so above the greeting. It is in
 *   the measured block, so the cards are fitted again when it goes.
 * - A card opens its Job with the router state `{ from: 'home' }`, so the Job screen shows "‹ Home".
 */
@Component({
  selector: 'app-home-page',
  imports: [Banner, HomeVisitCard, RouterLink],
  providers: [provideVisitNow()],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly service = inject(HomeService);
  private readonly currentUser = inject(CurrentUserService);
  private readonly header = inject(ScreenHeaderService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly visitNow = inject(VISIT_NOW);
  private readonly fit = inject(FIT_CARDS);

  private readonly timeZoneNotice = inject(DefaultTimeZoneNoticeService);

  /** Eastern was set by default at sign-up: the info banner above the greeting, until the time zone is saved (BUG-040). */
  protected readonly timeZoneDefaulted = computed(() =>
    this.timeZoneNotice.isDefault(this.currentUser.timeZoneId()),
  );
  protected readonly defaultedMessage = DEFAULTED_TIME_ZONE_MESSAGE;

  /** Moves on when the timer fires, so "now" is read again. */
  private readonly tick = signal(0);

  /** The Provider's date and time now; read again on each tick and when the time zone arrives. */
  protected readonly now = computed<VisitNow>(() => {
    this.tick();
    this.currentUser.timeZoneId();
    return this.visitNow();
  });

  private readonly state = signal<HomeState>({ kind: 'loading' });
  /** Only the answer to the latest read is shown. */
  private latestRead = 0;

  /** Both `/api/me` and `/api/home` have answered (the latter with data or an error). */
  protected readonly ready = computed(
    () => this.currentUser.loaded() && this.state().kind !== 'loading',
  );
  protected readonly failed = computed(() => this.state().kind === 'failed');

  protected readonly data = computed(() => {
    const state = this.state();
    return state.kind === 'loaded' ? state.home : undefined;
  });

  /** The Visits that are not over, in the server's order. The same array while none of them changes. */
  protected readonly kept = computed(
    () => {
      const now = this.now();
      return (this.data()?.visits ?? []).filter((visit) => !isOver(visit, now));
    },
    { equal: sameVisits },
  );

  /** How many cards are shown; `null` while they are measured. */
  private readonly fitted = linkedSignal<readonly HomeVisitResponse[], number | null>({
    source: this.kept,
    computation: () => null,
  });

  protected readonly measuring = computed(() => this.kept().length > 0 && this.fitted() === null);
  protected readonly shown = computed(() => {
    const count = this.fitted();
    return count === null ? this.kept() : this.kept().slice(0, count);
  });
  /** "3 of 5" when there is at least one Visit; hidden while the cards are measured. */
  protected readonly count = computed(() => {
    const total = this.kept().length;
    // While measuring it is drawn hidden with the total, so the heading block keeps its size (no resize loop).
    return total === 0 ? null : `${this.fitted() ?? total} of ${total}`;
  });
  /** The count's width in `ch` (tabular digits): the same in both passes, so the heading block keeps its size. */
  protected readonly countWidth = computed(() => {
    const total = this.kept().length;
    return `${total} of ${total}`.length;
  });

  private readonly top = viewChild<ElementRef<HTMLElement>>('top');
  private readonly area = viewChild<ElementRef<HTMLElement>>('area');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly seeAll = viewChild<ElementRef<HTMLElement>>('seeAll');
  private readonly cardElements = viewChildren(HomeVisitCard, { read: ElementRef });

  private destroyed = false;

  constructor() {
    void this.load();

    // The date is the title in every state; the bell is the header's own, with its dot (Design Note 6.7-T2).
    effect(() => this.header.set(formatWeekdayDate(this.now().date), null));
    this.destroyRef.onDestroy(() => this.header.clear());

    // Measure the cards drawn in the card area after they are on screen.
    // Each new set of kept cards registers its own measure, also while one is already being measured.
    effect(() => {
      this.kept();
      if (this.ready() && this.measuring()) {
        afterNextRender({ read: () => this.measure() }, { injector: this.injector });
      }
    });

    // Measure again when the greeting and heading block changes size (width, text size); not the area, so no loop.
    effect((onCleanup) => {
      const element = this.top()?.nativeElement;
      if (!element || typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver(() => this.remeasure());
      observer.observe(element);
      onCleanup(() => observer.disconnect());
    });

    // A Visit leaves when it ends; the day labels change at midnight.
    effect((onCleanup) => {
      if (!this.data()) {
        return;
      }
      const minutes = minutesToNextChange(this.kept(), this.now());
      const timer = setTimeout(
        () => this.refreshNow(),
        Math.min(MAX_TIMER_MINUTES, Math.max(1, minutes)) * MINUTE_MS,
      );
      onCleanup(() => clearTimeout(timer));
    });

    const view = this.document.defaultView;
    // Only a width change (rotation): a phone's address bar showing or hiding changes the height alone, and
    // measuring again for it would hide the cards for a frame. Text size and width also reach the ResizeObserver.
    let width = view?.innerWidth;
    const onResize = () => {
      if (view?.innerWidth !== width) {
        width = view?.innerWidth;
        this.remeasure();
      }
    };
    const onVisibility = () => {
      if (this.document.visibilityState === 'visible') {
        // A phone asleep may have held the timer back: read "now" again too.
        this.tick.update((value) => value + 1);
        void this.load();
        if (this.timeZoneDefaulted()) {
          // The time zone may have been saved in another tab or on another device: the banner then goes.
          void this.currentUser.reload();
        }
      }
    };
    view?.addEventListener('resize', onResize);
    this.document.addEventListener('visibilitychange', onVisibility);
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      view?.removeEventListener('resize', onResize);
      this.document.removeEventListener('visibilitychange', onVisibility);
    });
  }

  protected openJob(visit: HomeVisitResponse): void {
    void this.router.navigate(['/jobs', visit.jobId], { state: { from: 'home' } });
  }

  /** Reads "now" again; on a new day the window of 3 days has moved, so Home is read again too (keeping the cards). */
  private refreshNow(): void {
    const before = this.now().date;
    this.tick.update((value) => value + 1);
    if (this.now().date !== before) {
      void this.load();
    }
  }

  protected tryAgain(): void {
    this.state.set({ kind: 'loading' });
    void this.load();
  }

  /**
   * Reads `GET /api/home`; what is on screen stays until the answer (a reload on the foreground keeps the cards). A
   * failed reload keeps a Home already shown; the first read and Try again show the error.
   */
  private async load(): Promise<void> {
    const read = ++this.latestRead;
    let next: HomeState;
    try {
      next = { kind: 'loaded', home: await firstValueFrom(this.service.get()) };
    } catch {
      next = { kind: 'failed' };
    }
    if (read !== this.latestRead || this.destroyed) {
      return;
    }
    if (next.kind === 'failed' && this.state().kind === 'loaded') {
      return;
    }
    this.state.set(next);
  }

  private remeasure(): void {
    if (this.kept().length > 0) {
      this.fitted.set(null);
    }
  }

  /** Reads the free height and the card heights while all kept cards are drawn, and keeps the ones that fit. */
  private measure(): void {
    const area = this.area()?.nativeElement;
    if (!area || !this.measuring()) {
      return;
    }
    const seeAll = this.seeAll()?.nativeElement;
    const seeAllHeight = seeAll
      ? seeAll.getBoundingClientRect().height + pixels(getComputedStyle(seeAll).marginBlockStart)
      : 0;
    const list = this.list()?.nativeElement;
    const gap = list ? pixels(getComputedStyle(list).rowGap) : 0;
    const heights = this.cardElements().map(
      (card) => (card.nativeElement as HTMLElement).getBoundingClientRect().height,
    );
    // Not `clientHeight`: it is rounded, and the card heights are not.
    this.fitted.set(this.fit(area.getBoundingClientRect().height - seeAllHeight, heights, gap));
  }
}

/** A CSS length in px; 0 for anything that is not a number (`normal`, or nothing in jsdom). */
function pixels(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Whether two lists show the same Visits in the same order, so a reload with the same data measures nothing. */
function sameVisits(a: readonly HomeVisitResponse[], b: readonly HomeVisitResponse[]): boolean {
  return a.length === b.length && a.every((visit, index) => sameVisit(visit, b[index]));
}

function sameVisit(a: HomeVisitResponse, b: HomeVisitResponse): boolean {
  return (
    a.visitId === b.visitId &&
    a.date === b.date &&
    a.startTime === b.startTime &&
    a.endTime === b.endTime &&
    a.purpose === b.purpose &&
    a.customerName === b.customerName &&
    a.address === b.address &&
    a.jobDescription === b.jobDescription
  );
}

/** `yyyy-MM-dd` plus `days` calendar days. */
function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

/** `HH:mm` of an `HH:mm` or `HH:mm:ss` time. */
function hoursAndMinutes(time: string): string {
  return time.slice(0, 5);
}

/** The minutes since midnight of an `HH:mm` or `HH:mm:ss` time. */
function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** When the Visit ends, as `yyyy-MM-ddTHH:mm`: the next day when the end is not after the start. */
function endOf(visit: HomeVisitResponse): string {
  const endsNextDay = minutesOf(visit.endTime) <= minutesOf(visit.startTime);
  const date = endsNextDay ? addDays(visit.date, 1) : visit.date;
  return `${date}T${hoursAndMinutes(visit.endTime)}`;
}

/** A Visit is over from its end on, in the Provider's time (`yyyy-MM-ddTHH:mm` strings order as the times). */
function isOver(visit: HomeVisitResponse, now: VisitNow): boolean {
  return `${now.date}T${now.time}` >= endOf(visit);
}

/** The whole minutes from `now` to `at`, both `yyyy-MM-ddTHH:mm`. */
function minutesBetween(now: VisitNow, at: string): number {
  const [date, time] = at.split('T');
  const days = Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${now.date}T00:00:00Z`)) /
      (MINUTES_PER_DAY * MINUTE_MS),
  );
  return days * MINUTES_PER_DAY + minutesOf(time) - minutesOf(now.time);
}

/** Minutes to the earliest end of a kept Visit or to the next midnight, whichever comes first. */
function minutesToNextChange(visits: readonly HomeVisitResponse[], now: VisitNow): number {
  const toMidnight = MINUTES_PER_DAY - minutesOf(now.time);
  return visits.reduce(
    (earliest, visit) => Math.min(earliest, minutesBetween(now, endOf(visit))),
    toMidnight,
  );
}
