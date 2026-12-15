/**
 * What a page's `send(comment)` made of its request, for `CustomerRejectSheet` (Design Note 5.10-T2, decision 1): the
 * sheet acts on it alone and knows neither the Estimate nor the Invoice.
 * - `done`: the page showed what the answer means (the answer, a saved answer, the "just updated" banner or a card);
 *   the sheet emits `finished`.
 * - `failed`: no signal, a timeout with no answer, `429` or `5xx`; the sheet stays with "Couldn't send…" and
 *   **Try again**.
 * - `invalid`: the server refused the comment (`400` on `comment`); the sheet shows `message` under the field.
 */
export type RejectSendResult =
  | { readonly kind: 'done' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'invalid'; readonly message: string };

/** The page sends its own request with the trimmed comment and says what came of it. */
export type RejectSend = (comment: string) => Promise<RejectSendResult>;
