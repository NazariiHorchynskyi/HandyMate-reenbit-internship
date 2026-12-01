# Design Note: 3.3-T3. Save Visits on the Job screen
**Task:** [3.3-T3 Save Visits on the Job screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/228) (Story 3.3: "Visits on a Job")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-27

## 1. What this touches
**Client only.** On the Job screen (`/jobs/:id`) the Visit sheet and the Visits part send each change to the server. Tests first, then the code.

- **`JobService`:** `addVisit`, `updateVisit`, `deleteVisit` on `JobsClient` (already generated in 3.3-T1b).
- **`JobPage`:** opens the Visit sheet (Add visit, or a card by its index in `visits`), sends the request, applies the answer to the Job it shows. It provides `VISIT_NOW`, passes `canDelete` (more than one Visit) and `locked` (Completed or Canceled Job), and leaves `unsaved` off, so a Visit that is over is view only.
- **`VisitSheet`:** still sends nothing. It gets from the page: a request is on its way (footer `busy`, `saving`), or it failed (a banner or texts under fields), and has outputs `retried` and `reloaded`. Typed values stay.
- **`visit-errors.ts`** (new): `toVisitError(error)`, as `toJobError` is for Jobs.
- **Layout:** `layouts/visits/visit_conflict` (PNG only) is redrawn with the amber banner.
- **Specs:** `job.service.spec.ts`, `visit-errors.spec.ts`, `visit-sheet.spec.ts`, and a new `job-page-visits.spec.ts` with the flows of the issue.

**Builds on** 3.3-T1b (merged), 3.3-T2c (merged into `feature/3.3-visits-on-a-job`) and 3.4-T1c ([PR 311](https://github.com/Reenbit/camp-2026-mmartsinko/pull/311), open). The branch is cut from `task/build-the-job-screen`; its PR goes to `feature/3.4-the-job-screen`.

**Not in this task:** the overlap warning (3.3-T4), the **…** menu and statuses (3.5), Visits on the New Job form (sent with the Job), Home (3.8). `VisitsPart`, the card, `visit-rules.ts` and the sheet's fields and Discard stay as they are.

## 2. Data flow
1. The Provider taps **Add visit** or a card. The page opens the sheet (view only for a Visit that is over or a Completed or Canceled Job). **Delete visit** only when there is more than one Visit.
2. **Save:** the sheet checks the fields and emits the Visit. The page remembers the attempt (add, update with the Visit's `version`, delete) and calls `JobService`; the footer is busy and nothing closes.
3. **Success:** the page appends (add), replaces (edit) or removes (delete; `404` counts as done) the Visit in the Job. The sheet closes, the part sorts, **Add visit** shows below 5. No toast.
4. **No signal or a server error:** the sheet stays open with the values and the danger banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**, which sends the attempt again.
5. **`409 resource.changed_elsewhere`:** the amber banner "This was changed on another device. Reload to see the latest." with **Reload** (NFR21, UX-DR38; as Company profile and the item form). Reload reads the Job again and closes the sheet; a failed read keeps the sheet with "Couldn't load…" and Try again. *Changed later (Design Note 3.7-T3, section 9): Reload closes the sheet at once, and a failed read is the screen's centred load error.*
6. **`400 validation.failed` with field codes:** each text under its field.
7. **Changed without a `409`** (`400 job.visits_required`, `visit.past_locked`, `job.too_many_visits`): the same amber banner and Reload as in 5. A `404` on add or edit closes the sheet and reloads the Job at once, as the item form does; the screen then shows the Visits without it, or "This job no longer exists.".
8. **Any other code** (`429`, unknown): the danger banner with the code's text, no action.
9. **Close** (✕, Cancel, Esc, Back): at once with no changes, else "Discard changes?" (as on the New Job form). Not while a request is on its way.

## 3. Alternatives

### A. Who sends the request
- **A1: `JobPage` sends; the sheet gets `saving` and `error`.** Pros: the sheet stays shared with the New Job form (nothing sent there); the page owns the Job. Cons: two inputs, two outputs, a small state in the page.
- **A2: the sheet injects `JobService`.** Pros: all in one place. Cons: it needs the Job id and must know which screen it is on.

### B. After a success
- **B1: apply the answer to the Job.** Pros: one request, no flicker or second failure; the answer has the new `version`. Cons: the Job's own `version` is not in the answer, so the page must raise it itself after add and delete (the server does, an edit does not).
- **B2: read the Job again.** Pros: always what the server has. Cons: a second request that can fail after a save that worked; the list jumps.

### C. Changed without a `409` (`visit.past_locked`, `job.visits_required`, `job.too_many_visits`)
- **C1: the same amber banner with Reload.** Pros: one behaviour for "changed on another device" in the whole app; the Provider keeps what they typed until Reload. Cons: the issue says the Job reloads at once; one more tap; the text says "another device" even when the day changed.
- **C2: close the sheet and reload at once, no message.** Pros: as the issue is written; least code. Cons: typed values dropped with no word; unlike every other form.

## 4. Chosen approach and why
1. **A1.** **Reason:** the sheet is shared with the New Job form; the page decides what to call, apply or reload.
2. **B1.** **Reason:** the issue wants the card to show the change; one request does it. The server raises the Job's `version` by one for an add and a delete, so `apply` does the same on the Job on screen (reviewer request, 30 Nov): Cancel job and Move to Active of 3.5 send that `version`, and a stale one would give a false `409`. An edit and a delete that found the Visit gone (`404`) change nothing on the server, so they leave it.
3. **C1** (developer, 27 Nov: consistent with the other screens). **Reason:** the project already protects against changes from two devices with `version`, `409` and the amber banner; these codes mean the same for the Provider. This turns the issue's "reloads the Job" into "reloads on Reload" (question in section 7).
4. **`toVisitError`** returns `fields` (the server's `date`, `startTime`, `endTime`, `purpose` map to the sheet's fields), `network` (status 0, 5xx, `server.unexpected`), `conflict` (`409` and the three `400` codes of C), `gone` (`404`) and `banner`. It reads `code` and `status` without `instanceof`, as `toJobError` does.
5. **Banners** are the shared `app-banner` with the shared texts: danger with **Try again** for no signal, amber with **Reload** for a conflict (developer, 27 Nov). A new banner takes the focus.
6. **Requests in flight:** the footer is busy; Delete closes its dialog first, then the sheet shows busy. A result after the page is left is ignored.
7. **Tests first:** `job-page-visits.spec.ts` follows the issue (add, edit and resort, delete and Add visit back, `404` as done, no Delete on the only Visit, a past Visit view only, no signal and Try again, `409` and Reload, `job.visits_required` and `visit.past_locked` with Reload, field codes, Discard), plus the service and mapper specs.

## 5. Risks and impact
1. **Open PR as base:** #311 is not merged; a change to the Job screen in review can conflict with this branch.
2. **Job `version` kept by hand:** the page raises it by one after add and delete to match the server. If the server rule changes (for example an edit also raises it), `apply` must change too; the tests in `job-page-visits.spec.ts` pin the current rule.
3. **Retry after a lost answer:** Try again can add the same Visit twice (an edit gets `409`, a delete `404`, which is done). Visible and deletable; the server has no idempotency key.
4. **Banner text:** "on another device" also shows when the day changed (`visit.past_locked`). A `404` drops what was typed, as the item form does.
5. **Time zone:** `VISIT_NOW` is the browser's zone until `GET /api/me` answers; the server decides.
6. **Locked Job:** a Job completed on another device gives a locked-Job code, shown as a plain banner until 3.5-T2c.
7. **Shared sheet:** the New Job form's tests must stay green with the new inputs unset. jsdom cannot test colours or phone focus: manual check.

## 6. Technologies
- Angular – 22.2.4 (signals, Signal Forms, OnPush, `rxResource`); TypeScript – 6.0.3; RxJS – 7.8.2.
- NSwag-generated client – 14.7.1.
- Vitest – 5.0.5 with jsdom 30.1.3.
- Shared UI: `sheet`, `form-footer`, `banner`, `confirm-dialog`, `field-error`.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** the issue reloads the Job at once on `job.visits_required` and `visit.past_locked`. Proposed, to match other forms: the amber banner with **Reload**, reloading on the tap (also for a 6th Visit). Confirm.
- **Acceptance criteria:** an edit of a Visit deleted elsewhere (`404`) is not in the issue. Proposed: close the sheet and reload. Confirm.
- **Requirements:** the conflict banner is amber, so the red `visit_conflict` board is redrawn. Confirm.
- **Testing:** a lost answer and Try again can add a Visit twice. Acceptable?

## 8. Estimate
5 Hours.

- design note – 0.5 h;
- tests first – 1.5 h;
- `JobService` and `toVisitError` – 0.5 h;
- Visit sheet (busy, banners, field texts, Try again, Reload) – 1 h;
- Job page wiring – 1 h;
- checks, manual check, review – 0.5 h.
