/** The navigation state of **Pay $X**: the Payment page was opened by the Invoice page, so Back returns to it. */
export const FROM_INVOICE_STATE = { fromInvoice: true } as const;

/** The navigation state `state` is `FROM_INVOICE_STATE`'s: the Invoice page opened the Payment page. */
export function isFromInvoice(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as { fromInvoice?: unknown }).fromInvoice === FROM_INVOICE_STATE.fromInvoice
  );
}
