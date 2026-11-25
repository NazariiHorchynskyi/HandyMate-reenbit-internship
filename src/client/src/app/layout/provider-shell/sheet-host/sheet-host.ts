import { Directive, ViewContainerRef, effect, inject, untracked } from '@angular/core';
import { ProviderSheetService } from '../provider-sheet.service';

/**
 * Shows the sheet that `ProviderSheetService` says is open, over the live screen, and nothing otherwise. Put it on an
 * `<ng-container appSheetHost />`: it draws no element of its own, so the layout of the shell does not change. The sheet
 * is a lazy-loaded component of a feature that the shell knows only through `ProviderSheet`. It is created beside the
 * container and removed (so its focus goes back to the button that opened it) when the service says it is closed.
 */
@Directive({ selector: '[appSheetHost]' })
export class SheetHost {
  private readonly sheets = inject(ProviderSheetService);
  private readonly container = inject(ViewContainerRef);

  constructor() {
    // The DOM changes here, not another signal.
    effect(() => {
      const type = this.sheets.component();
      untracked(() => {
        this.sheets.detach();
        this.container.clear();
        if (type) {
          this.sheets.attach(this.container.createComponent(type).instance);
        }
      });
    });
  }
}
