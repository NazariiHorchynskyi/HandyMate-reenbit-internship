import { EstimateStatus } from '../../api/generated/api-client';
import { UNKNOWN_STATUS_LOOK } from '../ui/status-chip/status-chip';
import { ESTIMATE_STATUSES, estimateStatusLook } from './estimate-statuses';

/* The Estimate status registry: four statuses with their word and chip family; any other value is "Status unavailable". */

describe('estimateStatusLook', () => {
  it.each([
    [EstimateStatus.Draft, 'Pending', 'neutral'],
    [EstimateStatus.Approved, 'Approved', 'success'],
    [EstimateStatus.NotApproved, 'Rejected', 'warning'],
    [EstimateStatus.Canceled, 'Canceled', 'danger'],
  ])('%s shows the word %s in the %s family', (status, word, family) => {
    expect(estimateStatusLook(status)).toEqual({ word, family });
  });

  it('has exactly the four statuses', () => {
    expect(Object.keys(ESTIMATE_STATUSES)).toHaveLength(4);
  });

  it.each(['draft', 'Sent', '', 'toString'])(
    'shows the neutral "Status unavailable" for %j, as a value the client does not know',
    (status) => {
      expect(estimateStatusLook(status)).toBe(UNKNOWN_STATUS_LOOK);
      expect(UNKNOWN_STATUS_LOOK).toEqual({ word: 'Status unavailable', family: 'neutral' });
    },
  );
});
