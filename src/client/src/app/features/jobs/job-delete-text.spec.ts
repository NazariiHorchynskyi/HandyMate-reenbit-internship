import { jobDeleteText } from './job-delete-text';

/*
 * The second sentence of "Delete this job?" (Design Note 3.6-T2, decision D1; `layouts/job-edit/delete_job_confirm`).
 * Until Epics 4–6 both flags are always false, so only the first case reaches the app; the other three are pinned here.
 */
describe('jobDeleteText', () => {
  it.each([
    [false, false, null],
    [true, false, 'Its draft documents will be deleted too.'],
    [false, true, 'Its expenses will be deleted too.'],
    [true, true, 'Its draft documents and expenses will be deleted too.'],
  ])('with draft documents %s and expenses %s gives %s', (hasDraftDocuments, hasExpenses, text) => {
    expect(jobDeleteText({ hasDraftDocuments, hasExpenses })).toBe(text);
  });
});
