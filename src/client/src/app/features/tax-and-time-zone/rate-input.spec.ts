import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RateInput } from './rate-input';

/** A host like the page's: the field writes what passes into `value`, and the directive gets it as the previous text. */
@Component({
  imports: [RateInput],
  template: `<input [appRateInput]="value()" [value]="value()" (input)="accept($event)" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly value = signal('8.5');
  readonly seen: string[] = [];

  accept(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.seen.push(text);
    this.value.set(text);
  }
}

describe('RateInput', () => {
  let host: Host;
  let input: HTMLInputElement;
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await fixture.whenStable();
    input = (fixture.nativeElement as HTMLElement).querySelector('input')!;
  });

  /**
   * What the browser does for a key, a paste or an autocorrection: a new value and the caret, then `input`; then the
   * page renders, as between two real events.
   */
  async function change(value: string, caret = value.length): Promise<void> {
    input.value = value;
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
  }

  it('lets a change that keeps the rule reach the field', async () => {
    await change('8.57');

    expect(input.value).toBe('8.57');
    expect(host.seen).toEqual(['8.57']);
  });

  it.each([
    ['8.5755', 'a 4th decimal'],
    ['8,5', 'a decimal comma'],
    ['101', 'above 100'],
    ['8.5abc', 'a paste with letters'],
    ['eight', 'an autocorrected word'],
    ['-8.5', 'a minus'],
  ])('ignores %j (%s): the previous text stays and the field never sees it', async (value) => {
    await change(value);

    expect(input.value).toBe('8.5');
    expect(host.seen).toEqual([]);
  });

  it('puts the caret back where it was before the refused characters', async () => {
    // "8.5" with "x" typed after the "8": "8x.5", caret after the "x".
    await change('8x.5', 2);

    expect(input.value).toBe('8.5');
    expect(input.selectionStart).toBe(1);
    expect(input.selectionEnd).toBe(1);
  });

  it('checks against the latest accepted text', async () => {
    await change('8.57');
    await change('8.575');
    await change('8.5755');

    expect(input.value).toBe('8.575');
    expect(host.seen).toEqual(['8.57', '8.575']);
  });
});
