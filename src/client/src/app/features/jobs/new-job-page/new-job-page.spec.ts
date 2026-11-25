import { Location, PlatformLocation } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Route, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MainNav } from '../../../layout/provider-shell/main-nav/main-nav';
import {
  PROVIDER_ROUTES,
  ProviderAction,
  navItemsOf,
} from '../../../layout/provider-shell/provider-routes';
import { ProviderSheetService } from '../../../layout/provider-shell/provider-sheet.service';
import { SheetHost } from '../../../layout/provider-shell/sheet-host/sheet-host';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { ToastService } from '../../../shared/ui/toast/toast.service';

/*
 * The Add job button and the New job sheet (Design Note 3.1-T2c, sections 1 and 4). The bar tests are in
 * `main-nav.spec.ts` and `provider-shell.spec.ts`. The sheet has no route: every test opens it by a tap on Add job in a
 * small host (the bar, a router outlet and the shell's sheet host, with the real `ProviderSheetService`), over the Jobs
 * screen or over the Customers screen. Everything is found by role, accessible name and visible text only, never by
 * CSS class or a child component's tag.
 */

const SHEET = 'New job';

@Component({
  selector: 'app-jobs-screen-stub',
  template: '<p>Jobs screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class JobsScreen {}

@Component({
  selector: 'app-customers-screen-stub',
  template: '<p>Customers screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class CustomersScreen {}

@Component({
  selector: 'app-job-screen-stub',
  template: '<p>Job screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class JobScreen {}

/** The shell in small: the bar, the screen, and the host of the sheet that the bar's Add job opens. */
@Component({
  selector: 'app-shell-stub',
  imports: [MainNav, RouterOutlet, SheetHost],
  providers: [ProviderSheetService],
  template: `
    <app-main-nav [items]="items" (activated)="open($event)" />
    <main><router-outlet /></main>
    <ng-container appSheetHost />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ShellStub {
  protected readonly items = navItemsOf(PROVIDER_ROUTES);
  private readonly sheets = inject(ProviderSheetService);

  protected open(action: ProviderAction): void {
    void this.sheets.open(action.loadSheet);
  }
}

/** Waits for the browser (jsdom traverses history in a task of its own), up to about a second. */
async function waitFor(done: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 100 && !done(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  if (!done()) {
    throw new Error(`Timed out after about 1 s waiting for: ${what}`);
  }
}

describe('NewJobPage', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    const routes: Route[] = [
      {
        path: '',
        component: ShellStub,
        children: [
          {
            path: 'jobs',
            children: [
              { path: '', component: JobsScreen },
              { path: ':id', component: JobScreen },
            ],
          },
          { path: 'customers', component: CustomersScreen },
        ],
      },
    ];
    TestBed.configureTestingModule({ providers: [provideRouter(routes), ToastService] });
    // The app does this in its initial navigation, which the harness skips: the router follows browser Back.
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.detectChanges();
    await harness.fixture.whenStable();
  }

  /** Visible text with runs of whitespace as one space. */
  function text(element: Element): string {
    return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  /** The text of the elements an `aria-labelledby` points to. */
  function labelledBy(element: Element): string {
    const ids = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
    const all = [...root().querySelectorAll('[id]')];
    return ids
      .map((id) => all.find((labeller) => labeller.id === id))
      .map((labeller) => (labeller ? text(labeller) : ''))
      .join(' ')
      .trim();
  }

  /** The accessible name: `aria-labelledby`, else `aria-label`, else the `<label>`, else the text. */
  function accessibleName(element: Element): string {
    const labelled = labelledBy(element);
    if (labelled) {
      return labelled;
    }
    const aria = element.getAttribute('aria-label');
    if (aria) {
      return aria;
    }
    const labels = (element as HTMLInputElement).labels;
    if (labels?.length) {
      return [...labels].map(text).join(' ');
    }
    return text(element);
  }

  /** Not removed from the screen: no ancestor is `hidden`, `aria-hidden`, `inert` or `display: none`. */
  function isShown(element: Element): boolean {
    for (let node: Element | null = element; node; node = node.parentElement) {
      if (
        node.hasAttribute('hidden') ||
        node.getAttribute('aria-hidden') === 'true' ||
        node.hasAttribute('inert') ||
        getComputedStyle(node).display === 'none'
      ) {
        return false;
      }
    }
    return true;
  }

  /** The shown dialog named `name`, or `null`. */
  function findDialog(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        (candidate) => labelledBy(candidate) === name && isShown(candidate),
      ) ?? null
    );
  }

  /** The shown dialog named `name`, or a failed test that says what is missing. */
  function dialog(name: string): HTMLElement {
    const found = findDialog(name);
    if (!found) {
      throw new Error(`No dialog named "${name}" is shown`);
    }
    return found;
  }

  function newJob(): HTMLElement {
    return dialog(SHEET);
  }

  function location(): Location {
    return TestBed.inject(Location);
  }

  /** The button of `container` whose accessible name is `name`. */
  function buttonIn(container: ParentNode, name: string): HTMLButtonElement {
    const found = [...container.querySelectorAll('button')].find(
      (candidate) => accessibleName(candidate) === name,
    );
    if (!found) {
      throw new Error(`No button "${name}" in ${text(container as Element).slice(0, 80)}`);
    }
    return found;
  }

  function hasButton(container: ParentNode, name: string): boolean {
    return [...container.querySelectorAll('button')].some(
      (candidate) => accessibleName(candidate) === name,
    );
  }

  async function tap(container: ParentNode, name: string): Promise<void> {
    buttonIn(container, name).click();
    await settle();
  }

  /** The Add job button of the bar. */
  function addJobButton(): HTMLButtonElement {
    return buttonIn(root().querySelector('app-main-nav')!, 'Add job');
  }

  /** Waits for the browser (history moves are tasks of their own) and renders. */
  async function backSettle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      harness.detectChanges();
    }
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  /** Taps Add job over `screen` (the Jobs screen by default); the sheet is lazy-loaded, so it waits for the dialog. */
  async function open(screen = '/jobs'): Promise<void> {
    await harness.navigateByUrl(screen);
    await settle();
    addJobButton().click();
    await waitFor(() => {
      harness.detectChanges();
      return findDialog(SHEET) !== null;
    }, 'the New job sheet');
    await settle();
  }

  /** The browser's state says that the sheet's history entry is the current one. */
  function onSheetEntry(): boolean {
    return (location().getState() as Record<string, unknown> | null)?.['providerSheet'] === true;
  }

  describe('layout', () => {
    it('opens on a tap on Add job as the dialog "New job" with the footer Cancel and Save, and no route change', async () => {
      await harness.navigateByUrl('/jobs');
      await settle();
      expect(findDialog(SHEET)).toBeNull();

      await open();

      expect(url()).toBe('/jobs');
      expect(findDialog(SHEET)).not.toBeNull();
      expect(hasButton(newJob(), 'Cancel')).toBe(true);
      expect(hasButton(newJob(), 'Save')).toBe(true);
    });

    it.each([
      ['Jobs', '/jobs'],
      ['Customers', '/customers'],
    ])('shows over the %s screen, which stays drawn under it', async (screen, path) => {
      await open(path);

      expect(url()).toBe(path);
      expect(text(root())).toContain(`${screen} screen`);
      expect(findDialog(SHEET)).not.toBeNull();
    });

    it('adds one history entry with the same URL, and a second tap on Add job opens nothing more', async () => {
      await harness.navigateByUrl('/jobs');
      await settle();
      const pushed = vi.spyOn(TestBed.inject(PlatformLocation), 'pushState');

      await open();
      addJobButton().click();
      await settle();

      expect(pushed).toHaveBeenCalledOnce();
      expect(location().path()).toBe('/jobs');
      expect(onSheetEntry()).toBe(true);
      expect(
        [...root().querySelectorAll('[role="dialog"]')].filter((candidate) => isShown(candidate)),
      ).toHaveLength(1);
    });

    it('has ✕ named Close', async () => {
      await open();

      expect(buttonIn(newJob(), 'Close')).toBeTruthy();
      expect(findDialog(SHEET)).not.toBeNull();
    });

    it('has Save enabled on an empty form', async () => {
      await open();

      expect(buttonIn(newJob(), 'Save').disabled).toBe(false);
    });
  });

  describe('Close', () => {
    describe.each([
      ['Jobs', '/jobs'],
      ['Customers', '/customers'],
    ])('over the %s screen', (screen, path) => {
      it.each(['Close', 'Cancel'])(
        '%s closes at once on an unchanged form and leaves the screen as it was',
        async (name) => {
          await open(path);

          await tap(newJob(), name);
          await backSettle();

          expect(url()).toBe(path);
          expect(text(root())).toContain(`${screen} screen`);
          expect(findDialog(SHEET)).toBeNull();
          expect(discardDialog(root())).toBeNull();
          expect(onSheetEntry()).toBe(false);
          expect(location().path()).toBe(path);
        },
      );

      it('closes on Esc, and the next Back leaves the screen, not a second sheet entry', async () => {
        const before = path === '/jobs' ? '/customers' : '/jobs';
        await harness.navigateByUrl(before);
        await open(path);

        newJob().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await backSettle();
        expect(findDialog(SHEET)).toBeNull();
        expect(url()).toBe(path);

        location().back();
        await waitFor(() => url() === before, 'the screen before');
        await backSettle();

        expect(url()).toBe(before);
        expect(findDialog(SHEET)).toBeNull();
      });

      it('closes on Back as ✕ does, and the screen is as it was', async () => {
        await open(path);

        location().back();
        await waitFor(() => findDialog(SHEET) === null, 'the sheet to close');
        await backSettle();

        expect(url()).toBe(path);
        expect(text(root())).toContain(`${screen} screen`);
        expect(onSheetEntry()).toBe(false);
        expect(discardDialog(root())).toBeNull();
      });
    });
  });

  describe('reload with the sheet open', () => {
    it('shows the screen without the sheet, and Back still reaches the screen before it', async () => {
      await harness.navigateByUrl('/customers');
      await open('/jobs');
      expect(onSheetEntry()).toBe(true);

      // A reload starts the app again on the same history entry: the old shell is gone, and a new one starts on it.
      harness.fixture.destroy();
      const restarted = TestBed.createComponent(ShellStub);
      restarted.detectChanges();
      await waitFor(() => !onSheetEntry(), 'the new shell to step over the sheet entry');

      expect(restarted.nativeElement.querySelector('[role="dialog"]')).toBeNull();
      expect(document.querySelector('app-new-job-page')).toBeNull();
      expect(onSheetEntry()).toBe(false);
      expect(location().path()).toBe('/jobs');

      location().back();
      await waitFor(() => url() === '/customers', 'the screen before the sheet');

      expect(url()).toBe('/customers');
    });
  });
});
