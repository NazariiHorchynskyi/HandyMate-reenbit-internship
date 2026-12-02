import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { IconName } from '../icon/icon';
import { BannerAnnounce, BannerVariant } from './app-banner';
import { Banner } from './banner';

@Component({
  imports: [Banner],
  template: `
    <app-banner
      class="placed"
      [variant]="variant()"
      [icon]="icon()"
      [actionLabel]="actionLabel()"
      [actionLink]="actionLink()"
      [busy]="busy()"
      [secondActionLabel]="secondActionLabel()"
      [secondActionLink]="secondActionLink()"
      [secondBusy]="secondBusy()"
      [announce]="announce()"
      [centerActions]="centerActions()"
      (action)="actions = actions + 1"
      (secondAction)="secondActions = secondActions + 1"
    >
      Confirm your email to <strong>send documents</strong>.
    </app-banner>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly banner = viewChild.required(Banner);
  readonly variant = signal<BannerVariant>('info');
  readonly icon = signal<IconName | undefined>(undefined);
  readonly actionLabel = signal<string | undefined>(undefined);
  readonly actionLink = signal<string | undefined>(undefined);
  readonly busy = signal(false);
  readonly secondActionLabel = signal<string | undefined>(undefined);
  readonly secondActionLink = signal<string | undefined>(undefined);
  readonly secondBusy = signal(false);
  readonly announce = signal<BannerAnnounce | null>('status');
  readonly centerActions = signal(false);
  actions = 0;
  secondActions = 0;
}

describe('Banner', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  function host(): Host {
    return fixture.componentInstance;
  }

  function banner(): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector('app-banner')!;
  }

  function iconName(): string | undefined {
    return fixture.debugElement.query((el) => el.name === 'app-icon')?.componentInstance.name();
  }

  function button(): HTMLButtonElement | null {
    return banner().querySelector('button');
  }

  function render(): void {
    fixture.detectChanges();
  }

  it.each<[BannerVariant, IconName]>([
    ['info', 'info'],
    ['warning', 'warning'],
    ['danger', 'alert'],
    ['neutral', 'info'],
  ])('shows the %s variant with the %s icon', (variant, icon) => {
    host().variant.set(variant);
    render();

    expect(banner().classList).toContain(`banner-${variant}`);
    expect(iconName()).toBe(icon);
  });

  it('keeps the class the page puts on it', () => {
    host().variant.set('danger');
    render();

    expect(banner().classList).toContain('placed');
    expect(banner().classList).toContain('banner-danger');
    expect(banner().classList).not.toContain('banner-info');
  });

  it('keeps its layout unless the page opts in to centred actions', () => {
    expect(banner().classList).not.toContain('banner-actions-centered');

    host().centerActions.set(true);
    render();
    expect(banner().classList).toContain('banner-actions-centered');
    expect(banner().classList).toContain('banner-info');
  });

  it('replaces the icon but keeps the variant colour', () => {
    host().variant.set('neutral');
    host().icon.set('alert');
    render();

    expect(iconName()).toBe('alert');
    expect(banner().classList).toContain('banner-neutral');
  });

  it('shows the projected sentence with its formatting', () => {
    expect(banner().querySelector('.text')?.textContent?.trim()).toBe(
      'Confirm your email to send documents.',
    );
    expect(banner().querySelector('.text strong')?.textContent).toBe('send documents');
  });

  it('shows only the icon and the sentence without an action label', () => {
    expect(banner().querySelector('button, a')).toBeNull();
  });

  it('shows a button that emits the action', () => {
    host().actionLabel.set('Resend confirmation');
    render();

    expect(button()?.type).toBe('button');
    expect(button()?.textContent?.trim()).toBe('Resend confirmation');
    expect(banner().querySelector('a')).toBeNull();

    button()!.click();
    expect(host().actions).toBe(1);
  });

  it('shows a link instead of a button with an action link', () => {
    host().actionLabel.set('Update card');
    host().actionLink.set('/x');
    render();

    const link = banner().querySelector('a');
    expect(link?.getAttribute('href')).toBe('/x');
    expect(link?.textContent?.trim()).toBe('Update card');
    expect(button()).toBeNull();
  });

  it('shows a busy button with a spinner that sends nothing', () => {
    host().actionLabel.set('Resend confirmation');
    host().busy.set(true);
    render();

    expect(button()?.disabled).toBe(true);
    expect(button()?.getAttribute('aria-busy')).toBe('true');
    expect(button()?.querySelector('app-spinner')).not.toBeNull();

    // Calls the handler directly: a disabled button gets no click, so this is the banner's own guard.
    fixture.debugElement.query(By.css('app-banner button')).triggerEventHandler('click');
    expect(host().actions).toBe(0);
  });

  it('is not busy by default', () => {
    host().actionLabel.set('Resend confirmation');
    render();

    expect(button()?.disabled).toBe(false);
    expect(button()?.getAttribute('aria-busy')).toBeNull();
    expect(button()?.querySelector('app-spinner')).toBeNull();
  });

  describe('the second action', () => {
    function actionsShown(): string[] {
      return [...banner().querySelectorAll('.action')].map((el) => el.textContent?.trim() ?? '');
    }

    it('is not there without a second label', () => {
      host().actionLabel.set('Open existing customer');
      render();

      expect(actionsShown()).toEqual(['Open existing customer']);
    });

    it('shows a second button after the first action and emits its own output', () => {
      host().actionLabel.set('Open existing customer');
      host().actionLink.set('/customers/7');
      host().secondActionLabel.set('Save anyway');
      render();

      expect(actionsShown()).toEqual(['Open existing customer', 'Save anyway']);
      expect(banner().querySelector('a')?.getAttribute('href')).toBe('/customers/7');
      button()!.click();
      expect(host().secondActions).toBe(1);
      expect(host().actions).toBe(0);
    });

    it('shows a link as the second action', () => {
      host().actionLabel.set('Reload');
      host().secondActionLabel.set('Open');
      host().secondActionLink.set('/x');
      render();

      expect(banner().querySelector('a')?.getAttribute('href')).toBe('/x');
      expect(banner().querySelectorAll('button')).toHaveLength(1);
    });

    it('shows a busy second button with a spinner that sends nothing, and leaves the first alone', () => {
      host().actionLabel.set('Open existing customer');
      host().actionLink.set('/x');
      host().secondActionLabel.set('Save anyway');
      host().secondBusy.set(true);
      render();

      expect(button()?.disabled).toBe(true);
      expect(button()?.getAttribute('aria-busy')).toBe('true');
      expect(button()?.querySelector('app-spinner')).not.toBeNull();
      expect(banner().querySelector('a')).not.toBeNull();

      fixture.debugElement.query(By.css('app-banner button')).triggerEventHandler('click');
      expect(host().secondActions).toBe(0);
    });
  });

  it('is a status by default', () => {
    expect(banner().getAttribute('role')).toBe('status');
  });

  it('is an alert that takes focus when announced as an alert', () => {
    host().announce.set('alert');
    render();

    host().banner().focus();

    expect(banner().getAttribute('role')).toBe('alert');
    expect(banner().getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(banner());
  });

  it('has no role with announce null, for a banner inside a live region of its own', () => {
    host().announce.set(null);
    render();

    expect(banner().hasAttribute('role')).toBe(false);
  });
});
