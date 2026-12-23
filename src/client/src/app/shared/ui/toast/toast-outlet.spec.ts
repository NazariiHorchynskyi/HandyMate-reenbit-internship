import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastOutlet } from './toast-outlet';
import { TOAST_DURATION_MS, ToastKind, ToastService } from './toast.service';

describe('ToastOutlet', () => {
  let fixture: ComponentFixture<ToastOutlet>;
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [ToastService] });
    service = TestBed.inject(ToastService);
    fixture = TestBed.createComponent(ToastOutlet);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const host = () => fixture.nativeElement as HTMLElement;
  const blocks = () => [...host().querySelectorAll('.toast')];

  function show(message: string): void {
    service.show(message);
    fixture.detectChanges();
  }

  it('is a polite, atomic live region before any toast, with nothing in it', () => {
    expect(host().getAttribute('role')).toBe('status');
    expect(host().getAttribute('aria-live')).toBe('polite');
    expect(host().getAttribute('aria-atomic')).toBe('true');
    expect(host().children.length).toBe(0);
  });

  it('adds the text inside the live region, which stays the same element', () => {
    show('Saved.');

    expect(blocks().map((block) => block.textContent?.trim())).toEqual(['Saved.']);
    expect(blocks()[0].parentElement).toBe(host());
    expect(host().getAttribute('role')).toBe('status');
  });

  it('holds its text and one decorative check icon: no button, link or role', () => {
    show('Saved.');

    const block = blocks()[0];
    expect(block.textContent?.trim()).toBe('Saved.');
    const icons = [...block.querySelectorAll('svg')];
    expect(icons.length).toBe(1);
    expect(icons[0].closest('[aria-hidden="true"]')).not.toBeNull();
    expect(block.querySelector('button, a, [role]')).toBeNull();
    expect(block.getAttribute('role')).toBeNull();
  });

  // BUG-066 (DESIGN.md › Toast): every toast has an icon, a filled circle in the kind's colour with a white glyph, before
  // the text, on its first line. jsdom draws nothing and keeps `var(…)` as written, so the specs read the declared
  // styles; where the icon sits on a two-line toast is checked by hand.
  const GLYPHS: Record<ToastKind, readonly string[]> = {
    done: ['M6 12.5l4 4 8-9'],
    // The inner strokes of `IconName` 'info' and 'alert'.
    changed: ['M12 11v5.5', 'M12 7.5h.01'],
    'no-signal': ['M12 7.5v5.5', 'M12 16.5h.01'],
  };

  it.each([
    ['done', 'the green check', 'Saved.', 'success'],
    ['changed', 'the blue "i"', 'This job already has an estimate.', 'primary'],
    ['no-signal', 'the amber "!"', "Couldn't open. Check your signal and try again.", 'warning'],
  ] as const)('a %s toast shows %s before its text', (kind, _icon, message, colour) => {
    service.show(message, kind);
    fixture.detectChanges();

    const block = blocks()[0];
    expect(block.textContent?.trim()).toBe(message);
    const icon = block.firstElementChild;
    expect(icon?.classList).toContain('icon');
    expect(icon?.classList).toContain(`icon-${kind}`);
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(icon!).backgroundColor, "the kind's colour").toBe(
      `var(--color-${colour})`,
    );
    expect(block.querySelectorAll('svg').length).toBe(1);
    expect([...block.querySelectorAll('svg path')].map((path) => path.getAttribute('d'))).toEqual(
      GLYPHS[kind],
    );
    expect(block.querySelector('.message')?.textContent?.trim()).toBe(message);
  });

  it('puts the icon on the first line: the block aligns to the top, the icon half a line-minus-icon down', () => {
    show('Jordan Whitfield-Montgomery restored.');

    const block = blocks()[0];
    expect(getComputedStyle(block).alignItems, 'not centred on two lines').toBe('flex-start');
    // The key parts of the offset, not its exact spelling: the text's line, less the icon, halved.
    const offset = getComputedStyle(block.querySelector('.icon')!).getPropertyValue(
      'margin-block-start',
    );
    expect(offset, 'the line of the text').toContain('var(--typography-body-strong-line-height)');
    expect(offset, 'the size of the text').toContain('var(--typography-body-strong-font-size)');
    expect(offset, 'less the icon').toContain('- var(--spacing-icon)');
    expect(offset, 'halved').toMatch(/\/\s*2\)?$/);
  });

  it('wraps a long word inside the card instead of running past its edge', () => {
    show('Wolfeschlegelsteinhausenbergerdorff restored.');

    const message = getComputedStyle(blocks()[0].querySelector('.message')!);
    expect(message.getPropertyValue('overflow-wrap')).toBe('anywhere');
    expect(message.minWidth, 'can shrink in the row').toBe('0px');
  });

  it('shows the green check for a toast shown with no kind', () => {
    show('Link copied.');

    expect(blocks()[0].querySelector('.icon')?.classList).toContain('icon-done');
  });

  it('replaces the block with the next toast instead of adding a second one', () => {
    show('A');
    show('B');

    expect(blocks().map((block) => block.textContent?.trim())).toEqual(['B']);
  });

  it('removes the block when the toast expires, and keeps the live region', () => {
    show('Saved.');

    vi.advanceTimersByTime(TOAST_DURATION_MS);
    fixture.detectChanges();

    expect(blocks()).toEqual([]);
    expect(host().getAttribute('role')).toBe('status');
  });
});
