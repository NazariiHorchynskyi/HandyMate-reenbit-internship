import { LINE_ITEMS, JOB_ID } from './documents.testing';
import { DocumentDraftService } from './document-draft.service';

/*
 * The draft kept over the trip to Tax & Time zone (Design Note 4.3-T2 build, decision 4): it comes back only to the
 * form's own history entry (its mark) of the same Job, and any other open of the form drops it, so an old draft never
 * reaches a new Estimate.
 */
describe('DocumentDraftService', () => {
  let drafts: DocumentDraftService;

  beforeEach(() => {
    drafts = new DocumentDraftService();
  });

  it('gives the Line items back once to the entry with its mark, for the same Job', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');

    expect(drafts.take(JOB_ID, id, 'estimate')).toEqual(LINE_ITEMS);
    expect(drafts.take(JOB_ID, id, 'estimate')).toBeNull();
  });

  it('drops the draft when a new Estimate opens with no mark', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');

    expect(drafts.take(JOB_ID, undefined, 'estimate')).toBeNull();
    expect(drafts.take(JOB_ID, id, 'estimate')).toBeNull();
  });

  it('drops the draft when the form opens for another Job', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');

    expect(drafts.take('job-2', id, 'estimate')).toBeNull();
    expect(drafts.take(JOB_ID, id, 'estimate')).toBeNull();
  });

  it('drops the draft when the mark is an older one', () => {
    const old = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');
    const id = drafts.keep(JOB_ID, LINE_ITEMS.slice(0, 1), 'estimate');

    expect(drafts.take(JOB_ID, old, 'estimate')).toBeNull();
    expect(drafts.take(JOB_ID, id, 'estimate')).toBeNull();
  });

  it('gives nothing back after drop()', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');

    drafts.drop();

    expect(drafts.take(JOB_ID, id, 'estimate')).toBeNull();
  });

  // Design Note 4.14-T1: the form opened from the Estimates list keeps the chosen Job with the Line items.
  describe('the form from the Estimates list', () => {
    const CHOSEN = {
      id: 'j-ducts',
      description: 'Duct cleaning, upstairs unit',
      customerName: 'Dana Pryor',
      address: '14 Oak St, Austin, TX 78701',
      firstPhone: '5125550187',
    };

    it('gives the Line items and the chosen Job back once to the entry with its mark', () => {
      const id = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'estimate');

      expect(drafts.takeChosen(id, 'estimate')).toEqual({ items: LINE_ITEMS, job: CHOSEN });
      expect(drafts.takeChosen(id, 'estimate')).toBeNull();
    });

    it('drops the draft when the form opens with no mark or an older one', () => {
      const old = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'estimate');
      expect(drafts.takeChosen(undefined, 'estimate')).toBeNull();
      expect(drafts.takeChosen(old, 'estimate')).toBeNull();

      const first = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'estimate');
      const id = drafts.keepChosen(null, LINE_ITEMS, 'estimate');
      expect(drafts.takeChosen(first, 'estimate')).toBeNull();
      expect(drafts.takeChosen(id, 'estimate')).toBeNull();
    });

    it("never gives a list draft to a Job's form, nor a Job's draft to the list form", () => {
      const listDraft = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'estimate');
      expect(drafts.take(CHOSEN.id, listDraft, 'estimate')).toBeNull();
      expect(drafts.take('', listDraft, 'estimate')).toBeNull();

      const jobDraft = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');
      expect(drafts.takeChosen(jobDraft, 'estimate')).toBeNull();
      expect(drafts.take(JOB_ID, jobDraft, 'estimate')).toBeNull();
    });
  });

  it('gives each kept draft its own id', () => {
    const first = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');
    const second = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');

    expect(second).not.toBe(first);
  });

  // Design Note 5.2-T2, decision 4: a draft carries its document.
  it('gives an Invoice draft back only to the Invoice form, never to the Estimate form of the same Job', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS, 'invoice');

    expect(drafts.take(JOB_ID, id, 'estimate')).toBeNull();
    expect(drafts.take(JOB_ID, id, 'invoice')).toBeNull();

    const again = drafts.keep(JOB_ID, LINE_ITEMS, 'invoice');
    expect(drafts.take(JOB_ID, again, 'invoice')).toEqual(LINE_ITEMS);
  });

  it('never gives an Estimate draft to the Invoice form of the same Job', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS, 'estimate');

    expect(drafts.take(JOB_ID, id, 'invoice')).toBeNull();
    expect(drafts.take(JOB_ID, id, 'estimate')).toBeNull();
  });

  it('takeChosen gives nothing for a kept draft that is not a list draft of its kind', () => {
    const id = drafts.keep(JOB_ID, LINE_ITEMS, 'invoice');

    expect(drafts.takeChosen(id, 'estimate')).toBeNull();
    expect(drafts.takeChosen(id, 'invoice')).toBeNull();
  });

  // Design Note 5.6-T1, decision F1: the form from the Invoices list keeps its draft as an Invoice draft.
  describe('the form from the Invoices list', () => {
    const CHOSEN = {
      id: 'j-ducts',
      description: 'Duct cleaning, upstairs unit',
      customerName: 'Dana Pryor',
      address: '14 Oak St, Austin, TX 78701',
      firstPhone: '5125550187',
    };

    it('gives the Line items and the chosen Job back once to the Invoice form with the mark', () => {
      const id = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'invoice');

      expect(drafts.takeChosen(id, 'invoice')).toEqual({ items: LINE_ITEMS, job: CHOSEN });
      expect(drafts.takeChosen(id, 'invoice')).toBeNull();
    });

    it('keeps no Job when none was chosen, and brings the Line items back', () => {
      const id = drafts.keepChosen(null, LINE_ITEMS, 'invoice');

      expect(drafts.takeChosen(id, 'invoice')).toEqual({ items: LINE_ITEMS, job: null });
    });

    it('never gives an Invoice list draft to the Estimate list form', () => {
      const id = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'invoice');

      expect(drafts.takeChosen(id, 'estimate')).toBeNull();
      expect(drafts.takeChosen(id, 'invoice')).toBeNull();
    });

    it('never gives an Estimate list draft to the Invoice list form', () => {
      const id = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'estimate');

      expect(drafts.takeChosen(id, 'invoice')).toBeNull();
      expect(drafts.takeChosen(id, 'estimate')).toBeNull();
    });

    it("never gives a list draft to a Job's Invoice form, nor a Job's Invoice draft to the list form", () => {
      const listDraft = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'invoice');
      expect(drafts.take(CHOSEN.id, listDraft, 'invoice')).toBeNull();
      expect(drafts.take('', listDraft, 'invoice')).toBeNull();

      const jobDraft = drafts.keep(JOB_ID, LINE_ITEMS, 'invoice');
      expect(drafts.takeChosen(jobDraft, 'invoice')).toBeNull();
      expect(drafts.take(JOB_ID, jobDraft, 'invoice')).toBeNull();
    });

    it('drops the draft when the form opens with no mark or an older one', () => {
      const old = drafts.keepChosen(CHOSEN, LINE_ITEMS, 'invoice');
      expect(drafts.takeChosen(undefined, 'invoice')).toBeNull();
      expect(drafts.takeChosen(old, 'invoice')).toBeNull();
    });
  });
});
