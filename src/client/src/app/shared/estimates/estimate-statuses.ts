import { EstimateStatus } from '../../api/generated/api-client';
import { StatusFamily, UNKNOWN_STATUS_LOOK } from '../ui/status-chip/status-chip';

/** How an Estimate status shows: its word and the chip family of its colour (DESIGN.md "Status chip"). */
export interface EstimateStatusLook {
  readonly word: string;
  readonly family: StatusFamily;
}

/**
 * The four Estimate statuses in one place for every screen (Design Note 4.1-T2 build, section 1): Draft (shown as
 * "Pending") neutral, Approved success, Not approved (shown as "Rejected", the BA, 4 Dec) warning, Canceled danger.
 * The Job screen and the Estimate screens show a status the same way. No API calls.
 */
export const ESTIMATE_STATUSES: Readonly<Record<EstimateStatus, EstimateStatusLook>> = {
  [EstimateStatus.Draft]: { word: 'Pending', family: 'neutral' },
  [EstimateStatus.Approved]: { word: 'Approved', family: 'success' },
  [EstimateStatus.NotApproved]: { word: 'Rejected', family: 'warning' },
  [EstimateStatus.Canceled]: { word: 'Canceled', family: 'danger' },
};

/**
 * The look of `status`; any value that is not one of the four (another case, a name every object has such as
 * `toString`) gets `UNKNOWN_STATUS_LOOK`, so a status the client does not know yet never fails a screen.
 */
export function estimateStatusLook(status: string): EstimateStatusLook {
  if (!Object.hasOwn(ESTIMATE_STATUSES, status)) {
    return UNKNOWN_STATUS_LOOK;
  }
  return ESTIMATE_STATUSES[status as EstimateStatus];
}
