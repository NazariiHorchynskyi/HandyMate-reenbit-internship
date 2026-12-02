import { Injectable } from '@angular/core';
import { CreateEstimateItemRequest } from '../../api/generated/api-client';

/** The key of the draft mark in the new Estimate form's own history entry (`history.state`): the kept draft's id. */
export const ESTIMATE_DRAFT_KEY = 'estimateDraft';

/** The unsaved Line items of a new Estimate, kept while the Provider sets up the tax rate in Settings. */
export interface EstimateDraft {
  /** Tells this draft from any other: the form's history entry carries it as its draft mark. */
  readonly id: number;
  readonly jobId: string;
  readonly items: readonly CreateEstimateItemRequest[];
}

/**
 * The one draft of a new Estimate kept over the trip to Tax & Time zone (Design Note 4.3-T2 build, decision 4, A1).
 * **Kept** on Go to Settings, with its id written as the draft mark on the form's own history entry; **taken** by the
 * form when it opens again on an entry with that mark for the same Job. Any other open of the form (a new Estimate has
 * a new entry, with no mark), Save, Cancel, Discard and "‹ Job" drop it, so an old draft never reaches a new
 * Estimate; left on Tax & Time zone by another way, it stays until one of those or Sign out.
 *
 * Provided by `ProviderShell` (and so destroyed with it on Sign out), like the Company profile and the Tax & Time zone
 * drafts.
 */
@Injectable()
export class EstimateDraftService {
  private draft: EstimateDraft | null = null;
  private nextId = 1;

  /** Keeps the Line items of the form of `jobId` in place of any draft kept before; returns the draft's id. */
  keep(jobId: string, items: readonly CreateEstimateItemRequest[]): number {
    const id = this.nextId++;
    this.draft = { id, jobId, items: [...items] };
    return id;
  }

  /**
   * The Line items of the kept draft when it is the one marked `id` and of the Job `jobId`, else `null`. Either way
   * nothing is kept afterwards.
   */
  take(jobId: string, id: unknown): readonly CreateEstimateItemRequest[] | null {
    const draft = this.draft;
    this.draft = null;
    return draft && draft.id === id && draft.jobId === jobId ? draft.items : null;
  }

  drop(): void {
    this.draft = null;
  }
}
