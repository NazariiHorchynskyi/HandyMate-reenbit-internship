import { LINE_ITEMS, JOB_ID } from './estimates.testing';
import { EstimateDraftService } from './estimate-draft.service';

/*
 * The draft kept over the trip to Tax & Time zone (Design Note 4.3-T2 build, decision 4): it comes back only to the
 * form's own history entry (its mark) of the same Job, and any other open of the form drops it, so an old draft never
 * reaches a new Estimate.
 */
describe('EstimateDraftService', () => {
  let drafts: EstimateDraftService;

  beforeEach(() => {
    drafts = new EstimateDraftService();
  });

  it('gives the Line items back once to the entry with its mark, for the same Job', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS);

    expect(drafts.take(JOB_ID, id)).toEqual(LINE_ITEMS);
    expect(drafts.take(JOB_ID, id)).toBeNull();
  });

  it('drops the draft when a new Estimate opens with no mark', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS);

    expect(drafts.take(JOB_ID, undefined)).toBeNull();
    expect(drafts.take(JOB_ID, id)).toBeNull();
  });

  it('drops the draft when the form opens for another Job', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS);

    expect(drafts.take('job-2', id)).toBeNull();
    expect(drafts.take(JOB_ID, id)).toBeNull();
  });

  it('drops the draft when the mark is an older one', () => {
    const old = drafts.keep(JOB_ID, LINE_ITEMS);
    const id = drafts.keep(JOB_ID, LINE_ITEMS.slice(0, 1));

    expect(drafts.take(JOB_ID, old)).toBeNull();
    expect(drafts.take(JOB_ID, id)).toBeNull();
  });

  it('gives nothing back after drop()', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS);

    drafts.drop();

    expect(drafts.take(JOB_ID, id)).toBeNull();
  });

  it('gives each kept draft its own id', () => {
    const first = drafts.keep(JOB_ID, LINE_ITEMS);
    const second = drafts.keep(JOB_ID, LINE_ITEMS);

    expect(second).not.toBe(first);
  });
});
