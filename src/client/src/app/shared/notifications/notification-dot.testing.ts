/*
 * For the specs that run the real signed-in shell on an `HttpTestingController`: the shell's `NotificationDotService`
 * reads `GET /api/notifications/has-new` on every navigation, so a spec that does not look at the bell answers it here
 * before `backend.verify()`.
 */

import { HttpTestingController } from '@angular/common/http/testing';

/** The path of the bell's read. */
export const HAS_NEW_PATH = '/api/notifications/has-new';

/** Answers every `has-new` read still open, except a cancelled one, with `hasNew`. */
export function answerHasNew(backend: HttpTestingController, hasNew = false): void {
  for (const read of backend.match((request) => request.url.endsWith(HAS_NEW_PATH))) {
    if (!read.cancelled) {
      read.flush(new Blob([JSON.stringify({ hasNew })], { type: 'application/json' }));
    }
  }
}
