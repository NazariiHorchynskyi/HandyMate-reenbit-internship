import { Injectable } from '@angular/core';

/**
 * Writes text to the clipboard through the Clipboard API (Design Note 4.6-T2 tests, decision 2): `true` when it was
 * written, `false` when the browser refused it or has no Clipboard API (outside a secure context, some in-app
 * browsers). It never throws, so a screen only chooses between "copied" and "copy it by hand".
 */
@Injectable({ providedIn: 'root' })
export class ClipboardService {
  async copy(text: string): Promise<boolean> {
    try {
      const clipboard = (navigator as { clipboard?: Clipboard }).clipboard;
      if (!clipboard?.writeText) {
        return false;
      }
      await clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
}
