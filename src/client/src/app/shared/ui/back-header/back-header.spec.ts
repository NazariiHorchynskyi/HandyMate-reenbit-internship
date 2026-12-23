import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BackHeader } from './back-header';

describe('BackHeader', () => {
  let fixture: ComponentFixture<BackHeader>;

  function create(inputs: Record<string, string>): void {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(BackHeader);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('without a link shows a button named by its word, which emits back, and the title under it', () => {
    create({ backLabel: 'New job', heading: 'Choose customer', headingId: 'title-id' });
    let backs = 0;
    fixture.componentInstance.back.subscribe(() => backs++);

    const button = root().querySelector('button')!;
    expect(button.textContent?.trim()).toBe('New job');
    expect(button.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(root().querySelector('a')).toBeNull();
    const title = root().querySelector('h2')!;
    expect(title.textContent?.trim()).toBe('Choose customer');
    expect(title.id).toBe('title-id');

    button.click();
    expect(backs).toBe(1);
  });

  // BUG-036: with "‹ <previous screen>" on the left the title is centred on its own row under the back
  // (DESIGN.md "Title alignment"). jsdom draws nothing, so this reads the declared styles.
  it('keeps the back on the left and centres the title on its own row under it (BUG-036)', () => {
    create({ backLabel: 'New job', heading: 'Choose customer' });

    const title = getComputedStyle(root().querySelector('h2')!);
    expect(title.textAlign).toBe('center');
    expect(title.alignSelf, 'as wide as its row').toBe('stretch');
    expect(
      getComputedStyle(root().querySelector('header')!).alignItems,
      'the back at the start',
    ).toBe('flex-start');
  });

  // BUG-062: the spacing of the shell's header when its back is on a row of its own (screen-header.scss, two-row-bar).
  it('has no space above the back, the title 8 px up into its target and 10 px under it, with the back on top (BUG-062)', () => {
    create({ backLabel: 'New job', heading: 'Choose customer' });

    const header = getComputedStyle(root().querySelector('header')!);
    expect(header.getPropertyValue('padding-block')).toMatch(/^0(px)? 0\.625rem$/);
    const title = getComputedStyle(root().querySelector('h2')!);
    expect(title.getPropertyValue('margin-block-start')).toBe('calc(var(--spacing-2) * -1)');
    // The title overlaps the bottom of the 48 px target: the back takes the tap there too.
    const back = getComputedStyle(root().querySelector('button')!);
    expect(back.position).toBe('relative');
    expect(back.zIndex).toBe('1');
  });

  // With no space above the back, a ring around it would be cut by the top of the screen.
  it('draws the focus ring of the back inside its target', () => {
    create({ backLabel: 'New job', heading: 'Choose customer' });

    const css = [...document.querySelectorAll('style')].map((style) => style.textContent).join('');
    const focused = css.match(/\.back\[[^\]]+\]:focus-visible\s*\{([^}]*)\}/)?.[1];
    expect(focused, 'the focus rule of the back').toBeDefined();
    expect(focused).toMatch(/outline-offset:\s*calc\(var\(--focus-ring-width\) \* -1\)/);
    expect(focused).toMatch(/box-shadow:\s*inset /);
  });

  it('with a link shows a link to it and no button', () => {
    create({ backLabel: 'Jobs', backLink: '/jobs', heading: 'Job' });

    const link = root().querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/jobs');
    expect(link.textContent?.trim()).toBe('Jobs');
    expect(root().querySelector('button')).toBeNull();
    expect(root().querySelector('h2')?.hasAttribute('id')).toBe(false);
  });
});
