import { JobListItemResponse } from '../../api/generated/api-client';
import { fold } from '../formatting/fold';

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
