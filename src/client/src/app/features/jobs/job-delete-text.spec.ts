import { jobDeleteText } from './job-delete-text';

/*
 * The second sentence of "Delete this job?" (Design Note 3.6-T2, decision D1; `layouts/job-edit/delete_job_confirm`).
 * `hasDraftDocuments` is true while the Job has a Draft Estimate (Story 4.1), so the first two cases reach the app;
 * `hasExpenses` is true while the Job has an Expense (Story 6.1), so all four cases reach the app.
 */
describe('jobDeleteText', () => {
  it.each([
    [false, false, null],
    [true, false, 'Its pending documents will be deleted too.'],
    [false, true, 'Its expenses will be deleted too.'],
    [true, true, 'Its pending documents and expenses will be deleted too.'],
  ])(
    'with pending documents %s and expenses %s gives %s',
    (hasDraftDocuments, hasExpenses, text) => {
      expect(jobDeleteText({ hasDraftDocuments, hasExpenses })).toBe(text);
    },
  );
});
