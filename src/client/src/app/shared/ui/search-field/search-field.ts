import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** The search field of every list and picker. Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in. */
@Component({
  selector: 'app-search-field',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchField {
  readonly label = input.required<string>();
  readonly fieldId = input.required<string>();
  readonly placeholder = input('');
  readonly labelHidden = input(false);
  readonly value = input('');
  readonly typed = output<string>();

  focus(): void {
    // Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in.
  }

  isField(target: EventTarget | null): boolean {
    void target;
    return false;
  }
}
