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
    ['101', 'above 100'],
    ['8.,', 'two separators'],
    ['8,.', 'two separators, comma first'],
    ['100,5', 'a comma that goes above 100'],
    ['8,5755', 'a comma with a 4th decimal'],
    ['8.5abc', 'a paste with letters'],
    ['eight', 'an autocorrected word'],
    ['-8.5', 'a minus'],
  ])('ignores %j (%s): the previous text stays and the field never sees it', async (value) => {
    await change(value);

    expect(input.value).toBe('8.5');
    expect(host.seen).toEqual([]);
  });

  describe('a decimal comma', () => {
    it('is taken as the decimal point when typed key by key (the keypad of a decimal-comma region)', async () => {
      host.value.set('');
      await fixture.whenStable();

      await change('8');
      await change('8,');
      await change('8.2');
      await change('8.25');

      expect(input.value).toBe('8.25');
      expect(host.seen).toEqual(['8', '8.', '8.2', '8.25']);
    });

    it('turns a pasted "1,5" into "1.5"', async () => {
      await change('1,5');

      expect(input.value).toBe('1.5');
      expect(host.seen).toEqual(['1.5']);
    });

    it.each([
      [',5', '.5'],
      ['100,', '100.'],
    ])('turns %j into %j', async (typed, shown) => {
      await change(typed);

      expect(input.value).toBe(shown);
      expect(host.seen).toEqual([shown]);
    });

    it('puts the previous text and the caret back when the converted text still breaks the rule', async () => {
      // "8.5" with the "." replaced by ",x": "8,x5", caret after the "x". The comma becomes ".", the "x" breaks the rule.
      await change('8,x5', 3);

      expect(input.value).toBe('8.5');
      expect(host.seen).toEqual([]);
      expect(input.selectionStart).toBe(2);
      expect(input.selectionEnd).toBe(2);
    });

    it('keeps the caret where it was after the conversion', async () => {
      // "85" with "," typed between the digits: "8,5", caret after the comma.
      host.value.set('85');
      await fixture.whenStable();

      await change('8,5', 2);

      expect(input.value).toBe('8.5');
      expect(input.selectionStart).toBe(2);
      expect(input.selectionEnd).toBe(2);
    });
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
