import { Injectable } from '@angular/core';
import { DocumentLineItem } from './document-views';
import { JobChoice } from './job-choice';

/** The key of the draft mark in the new Estimate form's own history entry (`history.state`): the kept draft's id. */
export const ESTIMATE_DRAFT_KEY = 'estimateDraft';

/** The unsaved Line items of a new Estimate, kept while the Provider sets up the tax rate in Settings. */
export interface DocumentDraft {
  /** Tells this draft from any other: the form's history entry carries it as its draft mark. */
  readonly id: number;
  /** The Job of the form's URL; empty for the form opened from the Estimates list. */
  readonly jobId: string;
  readonly items: readonly DocumentLineItem[];
  /** The form opened from the Estimates list (Design Note 4.14-T1): the Job chosen there, or `null`. */
  readonly chosen?: { readonly job: JobChoice | null };
}

/** What the form opened from the Estimates list gets back: its Line items and the chosen Job. */
export interface ChosenDraft {
  readonly items: readonly DocumentLineItem[];
  readonly job: JobChoice | null;
}

/**
 * The one draft of a new Estimate kept over the trip to Tax & Time zone (Design Note 4.3-T2 build, decision 4, A1).
 * **Kept** on Go to Settings, with its id written as the draft mark on the form's own history entry; **taken** by the
 * form when it opens again on an entry with that mark for the same Job. Any other open of the form (a new Estimate has
 * a new entry, with no mark), Save, Cancel, Discard and "‹ Job" drop it, so an old draft never reaches a new
 * Estimate; left on Tax & Time zone by another way, it stays until one of those or Sign out.
 *
 * The form opened from the Estimates list (Design Note 4.14-T1) has no Job in its URL: it keeps the chosen Job with
 * the Line items (`keepChosen`) and finds its draft by the mark alone (`takeChosen`). The two kinds never meet: a Job's
 * form never takes a list draft, and the list form never takes a Job's draft.
 *
 * Provided by `ProviderShell` (and so destroyed with it on Sign out), like the Company profile and the Tax & Time zone
 * drafts.
 */
@Injectable()
export class DocumentDraftService {
  private draft: DocumentDraft | null = null;
  private nextId = 1;

  /** Keeps the Line items of the form of `jobId` in place of any draft kept before; returns the draft's id. */
  keep(jobId: string, items: readonly DocumentLineItem[]): number {
    const id = this.nextId++;
    this.draft = { id, jobId, items: [...items] };
    return id;
  }

  /**
   * Keeps the Line items and the chosen Job of the form opened from the Estimates list, in place of any draft kept
   * before; returns the draft's id.
   */
  keepChosen(job: JobChoice | null, items: readonly DocumentLineItem[]): number {
    const id = this.nextId++;
    this.draft = { id, jobId: '', items: [...items], chosen: { job } };
    return id;
  }

  /**
   * The Line items of the kept draft when it is the one marked `id` and of the Job `jobId`, else `null`. Either way
   * nothing is kept afterwards.
   */
  take(jobId: string, id: unknown): readonly DocumentLineItem[] | null {
    const draft = this.draft;
    this.draft = null;
    return draft && !draft.chosen && draft.id === id && draft.jobId === jobId ? draft.items : null;
  }

  /**
   * The Line items and the chosen Job of the kept draft of the form opened from the Estimates list when it is the one
   * marked `id`, else `null`. Either way nothing is kept afterwards.
   */
  takeChosen(id: unknown): ChosenDraft | null {
    const draft = this.draft;
    this.draft = null;
    return draft?.chosen && draft.id === id ? { items: draft.items, job: draft.chosen.job } : null;
  }

  drop(): void {
    this.draft = null;
  }
}
