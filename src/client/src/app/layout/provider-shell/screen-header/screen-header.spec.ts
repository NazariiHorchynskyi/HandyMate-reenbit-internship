import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ScreenHeader } from './screen-header';

@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

@Component({
  selector: 'app-screen',
  template: '<p>Screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Screen {}

const TAB = { label: 'Tab', icon: 'more', order: 4 };

describe('ScreenHeader', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              {
                path: 'tab',
                data: { tab: TAB },
                children: [
                  { path: '', title: 'Tab', component: Screen },
                  // As `account` under `more`: the title on the parent, the page on its empty-path child.
                  { path: 'inner', title: 'Inner', children: [{ path: '', component: Screen }] },
                  {
                    path: 'inner/:id',
                    title: 'Item',
                    children: [
                      { path: '', component: Screen },
                      { path: 'deep', title: 'Deep', component: Screen },
                    ],
                  },
                ],
              },
              { path: 'plain', title: 'Plain', component: Screen },
            ],
          },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  async function open(url: string): Promise<HTMLElement> {
    await harness.navigateByUrl(url);
    harness.detectChanges();
    return harness.routeNativeElement!.querySelector<HTMLElement>('app-screen-header')!;
  }

  function back(header: HTMLElement): HTMLAnchorElement | null {
    return header.querySelector<HTMLAnchorElement>('a.back');
  }

  it('on a tab screen, shows the route title as the only heading, with no Back and no bar', async () => {
    const header = await open('/tab');

    const headings = harness.routeNativeElement!.querySelectorAll('h1');
    expect(headings.length).toBe(1);
    expect(headings[0].textContent?.trim()).toBe('Tab');
    expect(back(header)).toBeNull();
    expect(header.querySelector('header')?.classList.contains('inner')).toBe(false);
  });

  it('below a tab, shows the title of the deepest route and Back one level up, in the bar', async () => {
    const header = await open('/tab/inner');

    expect(header.querySelector('h1')?.textContent?.trim()).toBe('Inner');
    expect(TestBed.inject(Title).getTitle()).toBe('Inner');
    const link = back(header)!;
    expect(link.getAttribute('aria-label')).toBe('Back');
    expect(link.getAttribute('href')).toBe('/tab');
    expect(link.querySelector('app-icon')).not.toBeNull();
    expect(header.querySelector('header')?.classList.contains('inner')).toBe(true);
  });

  it('puts Back before the title', async () => {
    const header = await open('/tab/inner');

    const bar = header.querySelector('.bar')!;
    expect([...bar.children].map((child) => child.localName)).toEqual(['a', 'h1']);
  });

  it('goes up by the last route, with all its segments', async () => {
    expect(back(await open('/tab/inner/7'))?.getAttribute('href')).toBe('/tab');
    expect(back(await open('/tab/inner/7/deep'))?.getAttribute('href')).toBe('/tab/inner/7');
  });

  it('updates the title and Back on every navigation', async () => {
    let header = await open('/tab/inner');
    expect(back(header)).not.toBeNull();

    back(header)!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    header = harness.routeNativeElement!.querySelector<HTMLElement>('app-screen-header')!;

    expect(TestBed.inject(Router).url).toBe('/tab');
    expect(header.querySelector('h1')?.textContent?.trim()).toBe('Tab');
    expect(back(header)).toBeNull();
  });

  it('shows no Back outside a tab', async () => {
    const header = await open('/plain');

    expect(header.querySelector('h1')?.textContent?.trim()).toBe('Plain');
    expect(back(header)).toBeNull();
  });
});
