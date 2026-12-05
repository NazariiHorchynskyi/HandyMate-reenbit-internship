import { Injectable } from '@angular/core';

/**
 * Writes text to the clipboard through the Clipboard API (Design Note 4.6-T2 tests, decision 2): `true` when it was
 * written, `false` when the browser refused it or has no Clipboard API (outside a secure context, some in-app
 * browsers). It never throws, so a screen only chooses between "copied" and "copy it by hand".
 *
 * Stub until the build: rejects, so its spec and the screens that use it fail on purpose.
 */
@Injectable({ providedIn: 'root' })
export class ClipboardService {
  copy(text: string): Promise<boolean> {
    void text;
    return Promise.reject(new Error('Not built yet'));
  }
}
