/*
 * For the Invoice specs: the stand-in for the shell, with the real screen header, and the header finders. The document
 * fixtures are in `shared/documents/documents.testing.ts`.
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppHistoryService } from '../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../layout/provider-shell/screen-header/screen-header';
import { ScreenHeaderService } from '../../layout/provider-shell/screen-header/screen-header.service';
import { DocumentDraftService } from '../../shared/documents/document-draft.service';
import { APP_HISTORY } from '../../shared/history/app-history';
import { SCREEN_HEADER } from '../../shared/screen-header/screen-header';
import { ToastService } from '../../shared/ui/toast/toast.service';

export {
  headerBack,
  headerTitle,
} from '../../layout/provider-shell/screen-header/screen-header.testing';

/** Stands in for `ProviderShell`: the real header over the routed screen, and what the shell provides for it. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [
    AppHistoryService,
    { provide: APP_HISTORY, useExisting: AppHistoryService },
    { provide: SCREEN_HEADER, useExisting: ScreenHeaderService },
    DocumentDraftService,
    ToastService,
  ],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicesHost {}
