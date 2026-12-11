import { JobListItemResponse, JobResponse } from '../../api/generated/api-client';
import { canAddEstimate } from '../estimates/estimate-rules';
import { canAddInvoice } from '../invoices/invoice-rules';
import { fold } from '../formatting/fold';
import { DocumentKind } from './document-views';

/**
 * The Job chosen on the new Estimate or Invoice form opened from the Estimates or the Invoices list (Design Note 4.14-T1,
 * data flow 5; Design Note 5.6-T1): what the form shows (the Job field, the title and the For card) and the id Save
 * sends, all from the Jobs list item.
 */
export interface JobChoice {
  readonly id: string;
  readonly description: string;
  readonly customerName: string;
  /** None when the Job has no address. */
  readonly address?: string;
  /** The Customer's first phone, 10 digits; none when the Customer has no phone. */
  readonly firstPhone?: string;
}

/**
 * The Jobs Choose job lists: those that take a new document of `kind` (Active, no Estimate, no Invoice), in the
 * server's order, each by its own rule (`canAddEstimate` or `canAddInvoice`, the one the form uses as its gate).
 */
export function jobsToChoose(
  items: readonly JobListItemResponse[],
  kind: DocumentKind = 'estimate',
): JobListItemResponse[] {
  const takes = kind === 'invoice' ? canAddInvoice : canAddEstimate;
  return items.filter((item) => takes(item.status, item.hasEstimate, item.hasInvoice));
}

/**
 * The Jobs whose title, Customer's name and address together contain every word of `text` (any order, case and
 * accents ignored), in the order given. An empty text keeps them all.
 */
export function searchJobs(
  items: readonly JobListItemResponse[],
  text: string,
): JobListItemResponse[] {
  const words = fold(text.trim())
    .split(/\s+/)
    .filter((word) => word !== '');
  if (words.length === 0) {
    return [...items];
  }
  return items.filter((item) => {
    const haystack = fold(`${item.description} ${item.customerName} ${item.address ?? ''}`);
    return words.every((word) => haystack.includes(word));
  });
}

/** The chosen Job as the form keeps it, from its Jobs list item (Choose job). */
export function jobChoiceOf(item: JobListItemResponse): JobChoice {
  return {
    id: item.id,
    description: item.description,
    customerName: item.customerName,
    address: item.address ?? undefined,
    firstPhone: item.customerPhones[0],
  };
}

/** The chosen Job as the form keeps it, from the Job as read again (`GET /api/jobs/{id}`). */
export function jobChoiceFromJob(job: JobResponse): JobChoice {
  return {
    id: job.id,
    description: job.description,
    customerName: job.customer.name,
    address: job.address ?? undefined,
    firstPhone: job.customer.phone ?? undefined,
  };
}
