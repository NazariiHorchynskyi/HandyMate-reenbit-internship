import { Provider } from '@angular/core';
import { REALTIME_CONNECTION } from './app/shared/realtime/realtime-connection';

/*
 * The providers of every spec (angular.json, `test.options.providersFile`): no live updates connection, so no spec loads
 * SignalR or opens a socket; the app polls as it does without one. A spec of live updates gives its own stand-in
 * (`shared/realtime/realtime.testing.ts`), which wins over this one.
 */
const providers: Provider[] = [{ provide: REALTIME_CONNECTION, useValue: null }];

export default providers;
