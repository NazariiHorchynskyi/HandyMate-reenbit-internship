/**
 * How long one call of a Customer's page may take before it counts as failed (a stalled request on a weak signal): the
 * page then shows "Couldn't load." with Try again, and a version check simply lets the next one run (Design Note
 * 4.7-T2). Shared by the Estimate and Invoice links (5.9-T2).
 */
export const CUSTOMER_REQUEST_TIMEOUT_MS = 15_000;
