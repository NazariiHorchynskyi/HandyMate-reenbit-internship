import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LockLine } from './lock-line';

@Component({
  selector: 'app-lock-line-host',
  imports: [LockLine],
  template: `<app-lock-line>Only you see the profit.</app-lock-line>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class LockLineHost {}

// BUG-064: one look for every lock line (DESIGN.md "Lock line"). jsdom draws nothing, so this reads the declared styles.
describe('LockLine', () => {
  function render(): HTMLElement {
    const fixture = TestBed.createComponent(LockLineHost);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('app-lock-line')!;
  }

  it('shows the given text as a paragraph, after a lock hidden from screen readers', () => {
    const line = render().querySelector('p')!;

    expect(line.textContent?.trim()).toBe('Only you see the profit.');
    const lock = line.querySelector('app-icon')!;
    expect(line.firstElementChild).toBe(lock);
    expect(lock.getAttribute('aria-hidden')).toBe('true');
    expect(lock.querySelector('rect'), 'the lock is drawn').not.toBeNull();
  });

  it('is grey meta text, 4 px from the lock, with no margin of its own', () => {
    const line = getComputedStyle(render().querySelector('p')!);

    expect(line.fontSize).toBe('var(--typography-meta-font-size)');
    expect(line.color).toBe('var(--color-ink-secondary)');
    expect(line.gap).toBe('var(--spacing-1)');
    expect(line.margin).toMatch(/^0(px)?$/);
  });

  it('keeps a 16 px lock that grows with the text on the first line', () => {
    const root = render();

    const lock = root.querySelector('app-icon')!;
    expect(getComputedStyle(lock).width).toBe('16px');
    expect(getComputedStyle(lock).height).toBe('16px');
    // A bigger browser text size.
    document.documentElement.style.fontSize = '32px';
    try {
      expect(getComputedStyle(lock).width).toBe('32px');
      expect(getComputedStyle(lock).height).toBe('32px');
    } finally {
      document.documentElement.style.fontSize = '';
    }
    expect(getComputedStyle(root.querySelector('p')!).alignItems).toBe('flex-start');
    // Pushed down to the middle of the first line: half of what a line (`1lh`) is taller than the lock, in any text style.
    const css = [...document.querySelectorAll('style')].map((style) => style.textContent).join('');
    expect(css).toMatch(/margin-block-start:\s*calc\(\(1lh - 1rem\) \/ 2\)/);
  });

  // The words are one box beside the lock, so a wrapped line starts under the first word and never under the lock.
  it('keeps all the words in one column beside the lock, so wrapped lines start under the first word', () => {
    const line = render().querySelector('p')!;

    expect(getComputedStyle(line).display).toBe('flex');
    expect(getComputedStyle(line).flexWrap, 'the words never go under the lock').not.toBe('wrap');
    expect([...line.children].map((child) => child.tagName)).toEqual(['APP-ICON', 'SPAN']);
    const words = line.querySelector<HTMLElement>('.words')!;
    expect(words.textContent).toBe('Only you see the profit.');
    expect(getComputedStyle(words).minWidth, 'the words shrink and wrap').toMatch(/^0(px)?$/);
  });
});
