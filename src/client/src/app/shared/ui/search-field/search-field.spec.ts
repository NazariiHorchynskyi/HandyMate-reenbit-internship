import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SearchField } from './search-field';

/** The page side: it keeps the text and passes it back in, as every list does. */
@Component({
  imports: [SearchField],
  template: `<app-search-field
    label="Search jobs"
    fieldId="job-search"
    placeholder="Job, customer or address"
    [labelHidden]="hidden()"
    [value]="text()"
    (typed)="onTyped($event)"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly text = signal('');
  readonly hidden = signal(false);
  readonly typed: string[] = [];

  onTyped(value: string): void {
    this.typed.push(value);
    this.text.set(value);
  }
}

describe('SearchField', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function field(): HTMLInputElement {
    return root().querySelector<HTMLInputElement>('input')!;
  }

  function clear(): HTMLButtonElement | null {
    return root().querySelector<HTMLButtonElement>('button[aria-label="Clear search"]');
  }

  async function type(value: string): Promise<void> {
    field().value = value;
    field().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('is a search field named by its label, with the placeholder and the magnifier', () => {
    expect(field().type).toBe('search');
    expect(field().id).toBe('job-search');
    expect([...(field().labels ?? [])].map((label) => label.textContent?.trim())).toEqual([
      'Search jobs',
    ]);
    expect(field().placeholder).toBe('Job, customer or address');
    expect(field().autocomplete).toBe('off');
    expect(root().querySelector('app-icon[name="search"]')).not.toBeNull();
  });

  it('can keep its label for screen readers only', () => {
    fixture.componentInstance.hidden.set(true);
    fixture.detectChanges();

    const label = root().querySelector('label')!;
    expect(label.classList).toContain('visually-hidden');
    expect(field().labels?.[0]).toBe(label);
  });

  it('gives each key to the page', async () => {
    await type('duct');

    expect(fixture.componentInstance.typed).toEqual(['duct']);
  });

  it('shows Clear search, a plain cross, only while there is text', async () => {
    expect(clear(), 'no text').toBeNull();

    await type('duct');

    expect(clear(), 'with text').not.toBeNull();
    expect(clear()!.type).toBe('button');
    expect(clear()!.querySelector('app-icon[name="close"]')).not.toBeNull();
  });

  it('Clear search empties the field and puts the focus back in it', async () => {
    await type('duct');

    clear()!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.typed).toEqual(['duct', '']);
    expect(field().value).toBe('');
    expect(clear()).toBeNull();
    expect(document.activeElement).toBe(field());
  });
});
