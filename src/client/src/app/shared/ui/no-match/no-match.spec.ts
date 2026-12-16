import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoMatch } from './no-match';

/** A host that projects an action, as Customers does. */
@Component({
  imports: [NoMatch],
  template: `
    <app-no-match text="No one called 'Lin'.">
      <button type="button">Add 'Lin' as a new customer</button>
    </app-no-match>
  `,
})
class WithActionHost {}

describe('NoMatch', () => {
  let fixture: ComponentFixture<NoMatch>;

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function create(inputs: Record<string, unknown> = {}): void {
    fixture = TestBed.createComponent(NoMatch);
    fixture.componentRef.setInput('text', "No jobs found for 'gutter'.");
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    // Styles are applied to a component that is in the document.
    document.body.appendChild(root());
    fixture.detectChanges();
  }

  afterEach(() => {
    root().remove();
  });

  it('shows the text it is given, as it is, in an h2 by default', () => {
    create();

    const heading = root().querySelector('h2')!;
    expect(heading.textContent?.trim()).toBe("No jobs found for 'gutter'.");
    expect(root().querySelector('h3')).toBeNull();
  });

  it('shows the text in an h3 for headingLevel 3, and in no other element', () => {
    create({ headingLevel: 3 });

    expect(root().querySelector('h3')?.textContent?.trim()).toBe("No jobs found for 'gutter'.");
    expect(root().querySelector('h2')).toBeNull();
  });

  it('centres the line and gives it the shared spacing', () => {
    create();

    expect(getComputedStyle(root()).textAlign).toBe('center');
    // jsdom keeps no `padding-block: var(…)`, so the declaration is read from the component's own styles.
    const styles = Array.from(document.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .find((css) => css.includes('--no-match-title-font-size'));
    expect(styles).toMatch(/padding-block:\s*var\(--spacing-6\)/);
  });

  it('wraps a long word', () => {
    create();

    expect(getComputedStyle(root().querySelector('h2')!).overflowWrap).toBe('anywhere');
  });

  it('shows no icon', () => {
    create();

    expect(root().querySelector('app-icon, svg, img, .empty-icon')).toBeNull();
  });

  it('shows the hint under the title only when it is given', () => {
    create();
    expect(root().querySelector('p')).toBeNull();

    fixture.componentRef.setInput(
      'hint',
      "Jobs that already have an estimate or an invoice aren't shown.",
    );
    fixture.detectChanges();

    const children = Array.from(root().children).map((child) => child.tagName);
    expect(children).toEqual(['H2', 'P', 'DIV']);
    expect(root().querySelector('p')?.textContent?.trim()).toBe(
      "Jobs that already have an estimate or an invoice aren't shown.",
    );
  });

  it('wraps a long word in the hint', () => {
    create({ hint: 'A hint' });

    expect(getComputedStyle(root().querySelector('p')!).overflowWrap).toBe('anywhere');
  });

  it('shows a projected action under the text, and no space for one when there is none', () => {
    const host = TestBed.createComponent(WithActionHost);
    document.body.appendChild(host.nativeElement as HTMLElement);
    host.detectChanges();
    const hosted = host.nativeElement as HTMLElement;

    const noMatch = hosted.querySelector('app-no-match')!;
    expect(Array.from(noMatch.children).map((child) => child.tagName)).toEqual(['H2', 'DIV']);
    expect(noMatch.querySelector('button')?.textContent?.trim()).toBe(
      "Add 'Lin' as a new customer",
    );
    expect(getComputedStyle(noMatch.querySelector('.action')!).display).not.toBe('none');
    hosted.remove();

    create();
    expect(root().querySelector('button')).toBeNull();
    expect(getComputedStyle(root().querySelector('.action')!).display).toBe('none');
  });

  it('lets a screen change the look of the title through three CSS variables', () => {
    create();

    const styles = Array.from(document.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .find((css) => css.includes('--no-match-title-font-size'));
    for (const property of ['font-size', 'font-weight', 'line-height']) {
      expect(styles).toMatch(
        new RegExp(
          `${property}:\\s*var\\(--no-match-title-${property},\\s*var\\(--typography-title-${property}\\)\\)`,
        ),
      );
    }
  });
});
