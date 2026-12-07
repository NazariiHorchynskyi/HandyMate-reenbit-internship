# Design Note: 4.11-T2. Revise form with the Customer's comment
**Task:** [4.11-T2 Revise form with the Customer's comment](https://github.com/Reenbit/camp-2026-mmartsinko/issues/416) (Story 4.11: "Revise a Rejected Estimate")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-07

## 1. What this touches
The client side of Revise. On a Rejected (Not approved) Estimate the **Revise** button in the Estimate screen's footer, today a "Coming soon" stub, opens the 4.4 edit form in a new Revise mode: the Customer's comment pinned on top, no Delete, **Cancel** and **Save**, with Save always active. Save sends `POST /api/estimates/{id}/revise` (built in 4.11-T1) and the Estimate screen then shows Pending with the same number and date, no comment, and "The link works until <date>" with Copy link. The Customer's page, the answer (4.8, 4.9) and the link (4.6) don't change. **Order of work:** this note, then the layouts in `layouts/estimate-revise/` (redrawn from `Story4.11_Mockups_2026.12.01.pdf` at 360 px, plus the 200% text screen, which the PDF does not have), then the failing Vitest tests with a stubbed estimates service, then the build.

- **Client:**
  - `estimates.routes.ts`: a route `:id/revise` (full screen, like `:id/edit`) that loads the same `EstimateFormPage`;
  - `EstimateFormPage`: a third mode, **revise**, next to new and edit;
  - `EstimateService.revise(id, items, version)` on `reviseEstimate`;
  - `estimate-page.ts`: **Revise** goes to the new route instead of the "Coming soon" toast;
  - `EstimateComment` is reused on the form.
- **Layouts:** `layouts/estimate-revise/` (the form, the Pending screen after Save, the Customer's page after a Revise, 200% text).
- **Docs:** the rules file `.claude/rules/client.md` and the Project Structure, if the task changes them.
- **Server:** nothing; 4.11-T1 is done.

## 2. Data flow
**Opening:**
1. The Provider taps **Revise** on a Rejected Estimate; the screen goes to `/jobs/:jobId/estimates/:id/revise` with its return target in the router state, as **Edit** does.
2. The form reads the Estimate (`GET /api/estimates/{id}`) and the company profile, as in edit mode.
3. It fills the sheet with the saved Line items and the current tax and pins the comment on top: "Linda asked:" and the comment in quotes. There is no status chip and no Delete.

**Save** (always active once the form is read and has at least one Line item, even with no changes):
1. Taxable item with no tax rate set up → the "Set up tax rate" pop-up (4.3-T2), as today.
2. `POST /api/estimates/{id}/revise` with `{ items, version }`, the version as read.
3. `200` → back to the Estimate screen, which reads the Estimate: Pending, the same number and created date, no comment, "The link works until <new date>" and Copy link.

**Close:**
1. **Cancel**, "‹ Job" or Back with changes → "Discard changes?"; with no changes → closes at once.
2. Either way the Estimate stays Rejected, with the comment and **Revise**.

**Failures:**
- no signal → the save-failure banner, the values stay;
- `409 resource.changed_elsewhere` → the conflict banner with Reload;
- `400 estimate.not_revisable` on `id` → the form closes and the Estimate screen reloads (as `estimate.not_draft` does in edit).

**The Customer's page** (4.7-T2): open after a Revise, its version check sees the new version and shows "This estimate was just updated."; after **Refresh** the answer line is gone and **Reject** and **Approve** are back. A second Reject replaces the comment on the server, so the Estimate screen and the Revise form show only the latest one. No code in this task; only tests.

## 3. Alternatives

### A. How the form knows it is in Revise mode
#### Option A: A separate route `:id/revise`
- **Pros:**
  - The mode is visible in the URL, so a reload or Back keeps it.
  - Same pattern as `new` and `:id/edit`.
  - No guessing from the Estimate's status.
- **Cons:**
  - One more route and one more `title`.

#### Option B: The edit route `:id/edit`, mode taken from the Estimate's status
- **Pros:**
  - No new route.
- **Cons:**
  - Edit today refuses a non-Draft (`estimate.not_draft`), so one route would mean two behaviours by the stored status.
  - A stale Draft screen could end up in Revise by accident.

#### Option C: The edit route with a mode flag in the router state
- **Pros:**
  - No new route.
- **Cons:**
  - A reload loses the state and the form falls back to edit.

### B. How Save is made always active
#### Option A: In revise mode `canSave` ignores `dirty`
- **Pros:**
  - One condition changes; the other rules stay (the form is read, at least one Line item).
  - `dirty` still drives "Discard changes?", so closing with no changes is still immediate.
- **Cons:**
  - `canSave` and `dirty` no longer mean the same thing in revise mode.

#### Option B: Treat the form as always changed in revise mode
- **Pros:**
  - No change in `canSave`.
- **Cons:**
  - "Discard changes?" would show even with no changes, against the task.

### C. The comment on the form
#### Option A: Reuse `EstimateComment` as it is
- **Pros:**
  - The task asks for the same component as the Estimate screen (4.8-T2).
  - Already shows the first word of the Customer's name, as the mockup does ("Linda asked:").
- **Cons:**
  - The form must pass the Customer's name and comment from the Estimate it read.

#### Option B: A separate comment block for the form
- **Pros:**
  - Free to style for the form.
- **Cons:**
  - Two blocks to keep the same.

## 4. Chosen approach and why
1. **Mode: Option A, the route `:id/revise`.**  
   **Reason:** it is how the form already tells new from edit, it survives a reload, and edit keeps its `estimate.not_draft` meaning.
2. **Save: Option A, `canSave` ignores `dirty` in revise mode.**  
   **Reason:** the decision is that Save with no changes is allowed (the card's proposal, taken as decided on 2026-12-07 because the tests require it), and the server (4.11-T1) accepts it. "Discard changes?" still follows `dirty`. It also matches the rest of the app: the shared `app-form-footer` has `canSave` on by default and uses `dirty` only for "Discard changes?", and only the Estimate form passes `[canSave]`, so the Job, Visit, Customer and Item forms can be saved with no changes.
3. **Comment: Option A, `EstimateComment`.**  
   **Reason:** the card and the mockup ask for the same block.
4. **`EstimateService.revise` and the `Revise` button.**  
   **Reason:** `reviseEstimate` is already in the generated client. The button replaces the stub and the "Coming soon" toast and its test.
5. **Errors:** `estimate.not_revisable` is handled like `estimate.not_draft`: the form closes with `AppHistoryService.backTo(estimateUrl)` and the screen reloads. The text "This estimate can't be revised any more." is already in `error-messages.ts`.
6. **Statuses:** the screens say "Rejected" and "Pending" (the BA's answer).
7. **Tests:** every point of the card's "Tests", committed failing first; the form's own conditions are added to the existing form specs.
8. **The route key and the comment text (found in the review):** the route `data` key is one constant, `REVISE_DATA_KEY` in `estimate-views.ts`, used by the route and the form page, so a mistyped key cannot quietly open the edit form with Delete. A Customer comment of only spaces is trimmed to nothing, so neither the form nor the Estimate screen shows an empty quote.

## 5. Risks and impact
1. **A large form file:** `estimate-form-page.ts` is about 1,100 lines with many `if (this.editing)` branches. A third mode touches the opening, Save, Delete, the failures and the Back guard; each branch must be checked so edit and new don't change. The existing specs for both stay green.
2. **`canSave` is no longer tied to `dirty`:** Save on an unchanged form re-sends the same price to the Customer and raises the version. That is the decided behaviour; the server accepts it.
3. **A stale form:** a Cancel or a second Revise from another device gives `409` (conflict banner); an Estimate that is no longer Rejected gives `estimate.not_revisable` and the form closes. Neither is repeated by the client.
4. **Existing tests of the stub:** the test that expects "Coming soon" on **Revise** is replaced.
5. **The Customer's open page:** nothing changes in code. It relies on the version check (4.7-T2) and on the server's rule that the comment shows only while `NotApprovedOn` is set (4.11-T1). Both are covered by tests.
6. **Layouts:** the PDF has the form, the Pending screen and the Customer's page but no 200% text screen. It must be drawn and approved before the tests.
7. **Accessibility:** the pinned comment and the footer at 200% text must not hide the totals; check with the 200% layout.

## 6. Technologies
- Angular 22, TypeScript 6, RxJS 7, SCSS.
- Vitest (client tests).
- NSwag 14 generated client (`reviseEstimate`, `ReviseEstimateRequest`), already generated.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** Save in Revise with no changes: allowed (decided by the developer because the tests require it; BA to confirm).
- **Acceptance criteria:** the link date is 7 days from Save, and Save always starts a new 7 days, even if the old link still works (the mockup shows 11/27/2026 for an Estimate created 11/20/2026). Correct?
- **Future considerations:** does the status timeline (UX-DR24) need a "Revised" entry? Only the Customer's answers are recorded today (a question from 4.11-T1).

## 8. Estimate
**About 1 h.**
