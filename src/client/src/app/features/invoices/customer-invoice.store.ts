import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { isGone, isNotFound } from '../../api/api-errors';
import { PublicInvoiceResponse } from '../../api/generated/api-client';
import { CustomerInvoiceService } from './customer-invoice.service';

/** What the Customer's Invoice pages show: the read is running, the Invoice, or one of the three end states. */
export type CustomerInvoiceState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'document'; readonly invoice: PublicInvoiceResponse }
  | { readonly kind: 'expired' }
  | { readonly kind: 'canceled' }
  | { readonly kind: 'error' };

/** What a quiet read found: the Invoice, or the error it failed with. */
export type CustomerInvoiceRead =
  | { readonly kind: 'invoice'; readonly invoice: PublicInvoiceResponse }
  | { readonly kind: 'failed'; readonly error: unknown };

/**
 * What `reload` did: showed the Invoice it read, ended the page in a card (`404`, `410`), or nothing (any other failure,
 * or the page had ended or the token changed meanwhile).
 */
export type CustomerInvoiceReload = 'shown' | 'ended' | 'failed';

/** The Invoice has no answer yet: the Customer can pay it (the Payment page shows only such an Invoice). */
export function isPendingInvoice(invoice: PublicInvoiceResponse): boolean {
  return !invoice.paidOn && !invoice.rejectedOn;
}

/**
 * The Invoice of a Customer's link, shared by the Invoice page and the Payment page (Design Note 5.9-T2, decision 2):
 * provided by `CustomerInvoiceLayout`, the `:token` route's component, so a move between the two pages needs no read
 * and the outcomes of Pay reach the Invoice page directly. Reject on the Invoice page uses the same outcomes (Design
 * Note 5.10-T2, decision 2).
 *
 * It holds the state, the "just updated" mark (a newer version than the one shown exists) and the highest version seen.
 * `open` reads the Invoice of a token, again whenever the token changes; an answer for an older token is dropped.
 */
@Injectable()
export class CustomerInvoiceStore {
  private readonly invoices = inject(CustomerInvoiceService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly tokenValue = signal('');
  /** The token of the link. */
  readonly token = this.tokenValue.asReadonly();

  private readonly stateValue = signal<CustomerInvoiceState>({ kind: 'loading' });
  readonly state = this.stateValue.asReadonly();

  /** The Invoice on screen, or `null` while loading or on an end card. */
  readonly invoice = computed(() => {
    const state = this.stateValue();
    return state.kind === 'document' ? state.invoice : null;
  });

  /** A newer version than the one shown exists: the "just updated" banner. */
  private readonly updatedState = signal(false);
  readonly updated = this.updatedState.asReadonly();

  /** **Refresh** is reading the Invoice. */
  private readonly refreshingState = signal(false);
  readonly refreshing = this.refreshingState.asReadonly();

  /** The highest version seen (by a check or a `409 changed_elsewhere`), so an older read keeps the banner. */
  private readonly latestVersion = signal(0);

  /** The Payment page has shown since the Invoice page last did: the Invoice page, shown again, checks at once. */
  private readonly paymentShown = signal(false);

  /** Counts the reads of `load`: an answer to one that is no longer the last is dropped (the token changed). */
  private loads = 0;

  /** Opens the Invoice of `token`: a new token starts over and reads; the same token changes nothing. */
  open(token: string): void {
    if (token === this.tokenValue()) {
      return;
    }
    this.tokenValue.set(token);
    this.latestVersion.set(0);
    this.updatedState.set(false);
    void this.load();
  }

  /** Reads the Invoice (the skeleton meanwhile) and shows it, or the end state its failure means. */
  async load(): Promise<void> {
    const load = ++this.loads;
    const token = this.tokenValue();
    this.stateValue.set({ kind: 'loading' });
    try {
      const invoice = await firstValueFrom(this.invoices.get(token));
      if (this.stale(load)) {
        return;
      }
      this.show(invoice);
    } catch (error) {
      if (this.stale(load)) {
        return;
      }
      this.end(error);
    }
  }

  /**
   * **Refresh** in the banner: one read at a time; the fresh Invoice shows (the banner goes unless a check saw a newer
   * one). `404` or `410` ends in its card; any other failure keeps the banner and the Invoice.
   */
  async refresh(): Promise<void> {
    if (this.refreshingState()) {
      return;
    }
    this.refreshingState.set(true);
    try {
      await this.reload();
    } finally {
      this.refreshingState.set(false);
    }
  }

  /**
   * Reads the Invoice again with no skeleton: it shows when it comes, `404` or `410` ends in its card, any other
   * failure keeps what is shown. Nothing changes when the page was ended or the token changed meanwhile. Says what it
   * did (`CustomerInvoiceReload`).
   */
  async reload(): Promise<CustomerInvoiceReload> {
    const load = this.loads;
    try {
      const invoice = await firstValueFrom(this.invoices.get(this.tokenValue()));
      // A version check ended the page (404 or 410) while this read was on its way: the card stays.
      if (this.stale(load) || this.stateValue().kind !== 'document') {
        return 'failed';
      }
      this.show(invoice);
      return 'shown';
    } catch (error) {
      if (this.stale(load)) {
        return 'failed';
      }
      if (this.stateValue().kind === 'document' && (isNotFound(error) || isGone(error))) {
        this.end(error);
        return 'ended';
      }
      return 'failed';
    }
  }

  /**
   * Reads the Invoice once, quietly, within `timeoutMs`: the fresh Invoice, or the error the read failed with. Shows
   * nothing.
   */
  async read(timeoutMs?: number): Promise<CustomerInvoiceRead> {
    try {
      const invoice = await firstValueFrom(this.invoices.get(this.tokenValue(), timeoutMs));
      return { kind: 'invoice', invoice };
    } catch (error) {
      return { kind: 'failed', error };
    }
  }

  /** The Payment page shows (Design Note 5.9-T2, decision 4). */
  markPaymentShown(): void {
    this.paymentShown.set(true);
  }

  /** The Invoice page shows: whether the Payment page showed before it, since the last time it asked. */
  takePaymentShown(): boolean {
    const shown = this.paymentShown();
    this.paymentShown.set(false);
    return shown;
  }

  /** The Invoice on screen; the banner stays while a newer version than this one has been seen. */
  show(invoice: PublicInvoiceResponse): void {
    this.updatedState.set(this.latestVersion() > invoice.version);
    this.stateValue.set({ kind: 'document', invoice });
  }

  /** `404` → "This link has expired.", `410` → "This invoice was canceled.", anything else → "Couldn't load.". */
  end(error: unknown): void {
    this.updatedState.set(false);
    this.stateValue.set(
      isGone(error)
        ? { kind: 'canceled' }
        : isNotFound(error)
          ? { kind: 'expired' }
          : { kind: 'error' },
    );
  }

  /** A version check read `version`: above the one shown, the banner. */
  seen(version: number): void {
    this.latestVersion.update((latest) => Math.max(latest, version));
    const invoice = this.invoice();
    if (invoice && version > invoice.version) {
      this.updatedState.set(true);
    }
  }

  /**
   * Pay or Reject of `sentVersion` found the Invoice changed (`409 resource.changed_elsewhere`): a version above it exists, the
   * banner shows. A Refresh that brings a version at least that high takes the banner away.
   */
  markUpdated(sentVersion: number): void {
    if (!this.invoice()) {
      return;
    }
    this.latestVersion.update((latest) => Math.max(latest, sentVersion + 1));
    this.updatedState.set(true);
  }

  /** The read `load` is no longer the last, or the layout has gone. */
  private stale(load: number): boolean {
    return this.destroyRef.destroyed || load !== this.loads;
  }
}
