import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

let nextId = 1;

/**
 * A checkbox row (Design Note 2.5-T2c, section 4.3; layouts of 2.5-T2a): a native checkbox inside a `<label>`, so a tap
 * anywhere on the 48 px row toggles it, with its label and an optional hint under it. The checkbox is named by the
 * label and described by the hint. In forced colours it is the browser's own checkbox. With `card` the label is the
 * light blue card of Save to My Items, the label in bold.
 */
@Component({
  selector: 'app-checkbox',
  template: `
    <label class="row" [class.card]="card()">
      <input
        class="box"
        type="checkbox"
        [checked]="checked()"
        [disabled]="disabled()"
        [attr.aria-labelledby]="labelId"
        [attr.aria-describedby]="hint() ? hintId : null"
        (change)="onChange($event)"
      />
      <span class="text">
        <span class="label" [id]="labelId">{{ label() }}</span>
        @if (hint(); as text) {
          <span class="hint" [id]="hintId">{{ text }}</span>
        }
      </span>
    </label>
  `,
  styleUrl: './checkbox.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checkbox {
  /** The words next to the box: the checkbox's name. */
  readonly label = input.required<string>();
  /** The line under the label, read after the name. */
  readonly hint = input<string>();
  /** Whether the box is checked; a tap changes it. */
  readonly checked = model(false);
  /** The box can't be changed (for example while a form is saving). */
  readonly disabled = input(false);
  /**
   * The box, label and hint on their own light blue card (class `card`), a tap anywhere on it toggles the box, and the
   * card keeps its look when unchecked (Design Note 4.2-T2 build, section 4.2). The item form's Save to My Items uses it.
   */
  readonly card = input(false);

  private readonly id = nextId++;
  protected readonly labelId = `app-checkbox-label-${this.id}`;
  protected readonly hintId = `app-checkbox-hint-${this.id}`;

  protected onChange(event: Event): void {
    this.checked.set((event.target as HTMLInputElement).checked);
  }
}
