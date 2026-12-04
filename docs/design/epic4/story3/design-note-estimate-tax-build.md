# Design Note: 4.3-T2. Build: Tax line, totals and "Set up tax rate" on the Estimate form
**Task:** [4.3-T2 Tax line, totals and "Set up tax rate" on the Estimate form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/381) (Story 4.3: "Tax and totals on an Estimate", #246)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-02

## 1. What this touches
**Client only**, step 3 of 3 of the card: the code that makes the failing tests of step 2 pass (`design-note-estimate-tax-tests.md`) and matches the layouts of step 1 (`layouts/estimate-tax/`, `design-note-estimate-tax-layouts.md`). The tests are the contract: what they expect does not change.

**Base.** `task/estimate-tax-build-#381` from `task/estimate-tax-tests-#381`; `origin/feature/4.3-tax-and-totals-on-an-estimate` had no new commits, so nothing was merged.

**Built:** `estimateTotals`; the totals block with the tax line; the sheet working the totals out live on the form and showing the stored ones on the Estimate screen; the "Set up tax rate" pop-up on the shared `ConfirmDialog`; the Settings round trip (the draft kept, "‹ Estimate" on Tax & Time zone, the profile read again on return).

**Not in this task:** the Line item stepper and removing a row, and the **Choose items** label (4.2-T3); renaming the Settings title (#382); Edit and Delete (4.4); the Customer's page (4.6/4.7); the server.

## 2. Data flow
1. The form opens: the Job and the Company profile are read, as in 4.1-T2. The profile's `taxName` and `taxRate` are the tax settings. If the form's history entry carries the draft mark and the kept draft is for this Job, its Line items are put back; any other kept draft is dropped.
2. Every change of the Line items: `estimateTotals(items, rate)` gives Subtotal, tax and Total in whole cents; the sheet hands the block the formatted amounts and the tax line (none with no tax).
3. Save with a Taxable item and the rate 0: nothing is sent, the pop-up opens. Else `POST` as before; a `400 validation.failed` with `estimate.tax_rate_required` on `items` opens the same pop-up, with no banner.
4. ✕, Esc or the scrim: the pop-up closes, the form is as it was.
5. **Go to Settings:** the draft (Job id and Line items) goes to the kept-draft service, the form's own history entry gets the draft mark, and `/more/tax-and-time-zone` opens with the return target `{ label: 'Estimate', url: form URL }` in the router state; no "Discard changes?".
6. Tax & Time zone reads the return target and shows "‹ Estimate" (two rows). After Save there, "‹ Estimate" goes back through the history to the form's entry: step 1 again, so the profile is read again and the new tax line shows.
7. The Estimate screen shows the stored `subtotal`, `taxName`, `taxRate`, `tax`, `total` of the answer; nothing is worked out again. The Job screen's row shows the stored `total` (already built in 4.3-T1).

## 3. Alternatives

### A. Where the draft lives over the Settings trip
#### Option A1: a kept-draft service provided in `ProviderShell`, plus a draft mark in the form's own history entry
- **Pros:**
  - The card's "service" and the pattern of the Company profile and Tax & Time zone drafts (provided in the shell, gone on Sign out).
  - The mark makes "is this the same form coming back?" exact: only a return to that history entry restores; a new Estimate is a new entry, with no mark, so an old draft can't show on it.
- **Cons:**
  - Two pieces (the service and one `replaceState` on the form's entry).
#### Option A2: the service alone, restored whenever its Job matches
- **Cons:**
  - Settings → Home → Add estimate on the same Job would show the old items; it needs every way out of Settings to drop it, and Settings can't import the Estimates feature.
#### Option A3: the Line items in the history entry's state alone
- **Cons:**
  - Not the card's service; the items would stay in the browser's history after Sign out.

### B. The Estimate screen's totals
#### Option B1: a sheet input `stored` (the five stored values); the sheet shows them as they are
- **Pros:**
  - The screen shows what the server stored (risk 4 of the tests note); a later change of the rule never splits the screen from the PDF and the Customer's page.
- **Cons:**
  - One more sheet input.
#### Option B2: pass the stored name and rate as `taxSettings` and work them out again
- **Cons:**
  - Two places compute the stored Estimate's money; they only agree while the rules stay equal.

### C. The two-row header of Tax & Time zone
#### Option C1: a `stacked` flag on `HeaderBack`: the worded back on its own row, the title under it on the left, at any width
- **Pros:**
  - The layout (`tax_settings_from_estimate`) at 360 px with normal text; reuses the large-text rule of 4.1-T2 as it is; other screens don't pass it, so they don't change.
- **Cons:**
  - A screen chooses, rather than the header measuring.
#### Option C2: the header measures whether the back and the title fit
- **Cons:**
  - Measuring in a `ResizeObserver` for one screen; jsdom can't test it.

## 4. Chosen approach and why
1. **`estimateTotals` (`features/estimates/estimate-money.ts`).** Whole cents: Subtotal = Σ round(unit price × 100) × quantity; the taxable cents the same over the Taxable items; the rate as thousandths of a percent (`round(rate × 1000)`, at most 3 decimals, `TaxRules.RateMaxDecimalPlaces`); tax = taxable cents × rate thousandths ÷ 100,000, rounded half-up, in `BigInt` so no amount the limits allow loses precision; `tax` null with no Taxable item or a rate of 0; Total = Subtotal + tax. **The server's rule:** `EstimateRules.CalculateTax` = `Math.Round(ratePercent / 100m * taxableSum, 2, MidpointRounding.AwayFromZero)`, in `decimal`, so exact as here. The card's cases agree: $90 × 8.25% = 7.425 → 743¢; $10 → 0.825 → 83¢; $1 × 0.5% = 0.005 → 1¢; $0.06 × 8.25% = 0.00495 → 0¢ (and the three extra 4.3-T1 cases of the spec).  
   **Reason:** the same exact arithmetic as the server's `decimal`; floats would round 0.825 down.
2. **The totals block (`EstimateTotals`).** Subtotal; the tax line "Sales tax (8.25%)" (or "Tax (8.25%)" with no name; the rate as `String(rate)`, so 8.250 → "8.25", 8.000 → "8") and its amount, only when `taxLine` is set; then Total. No "from Settings", nothing to tap. The "Tax $0.00" placeholder row and the `tax` input go (see 7). At large text the name wraps on the left, the amount keeps its column (layout `estimate_tax_large_text`). **The sheet** works the amounts out live from `items` and `taxSettings` (the form passes the profile's) or shows `stored` (B1, the Estimate screen). One block, reused by the Estimate screen and later the Customer's page.  
   **Reason:** the card's build, the layouts, B1.
3. **The pop-up: `closable` on the shared `ConfirmDialog`.** With `closable`, the keep button is not drawn; ✕ "Close" (24 px icon, 48 px target) sits on the title's row; the focus goes to the main button **Go to Settings**; ✕, Esc and the scrim emit `cancelled` as before. The focus target is one internal reference (keep button, or the main button with `closable`), so the focus trap and the return of the focus work the same. **Other dialogs:** `closable` is `false` by default and every branch is behind it, so their markup, focus and order don't change (the dialog's own spec stays green, and gets tests for `closable`).  
   **Reason:** C1 of the tests note; the card's "one main button and a close control".
4. **The draft over the Settings trip: A1.** `EstimateDraftService` (`features/estimates/`, provided in `ProviderShell` like `TaxAndTimeZoneService`, so Sign out drops it) holds one draft: `{ jobId, items }`. **Written** on Go to Settings, after the form gives back its overlay entry (`OverlayHistory.exit()`, the same path as Save, so no "Discard changes?"), with the mark added to the form's own history entry (`Location.replaceState` keeping the state it has). **Taken** by the form when it opens on an entry with the mark and the draft's Job is this Job; **dropped** on every other open (a new Estimate, another Job), on Save and on Discard / Cancel / "‹ Job". The guard works as before everywhere else: the restored items go through the same `onItemsChange`, which holds the overlay entry again.  
   **Reason:** the card's service, and an old draft can never reach a new Estimate.
5. **The return target.** The form opens Settings with `state: { [RETURN_TARGET_KEY]: { label: 'Estimate', url } }`; `returnTargetOf` (shared) checks the shape. Tax & Time zone reads it from the navigation that opened it and, when there is one, calls `ScreenHeaderService.setBack({ label, url, stacked: true })` (C1), clearing it when it is left; the worded back goes back through the history (as "‹ Job"). Opened from More, from a link or after a reload with no state, it keeps ← Back. The route stays under More, so More is active in the bottom bar.  
   **Reason:** the card; C1 for the layout's header.
6. **Tax settings:** read with the profile when the form opens; the form is a new page on the return, so the profile is read again then (the tests count two reads). Nothing is cached.
7. **Shared code changed and what other screens see:**
   - `ConfirmDialog` (`closable`): nothing, off by default.
   - `ScreenHeaderService` / `ScreenHeader` (`HeaderBack.stacked`): nothing; only Tax & Time zone passes it.
   - `shared/history/return-target.ts` (`returnTargetOf` built): new, read only by Tax & Time zone.
   - `ProviderShell`: one more provider (`EstimateDraftService`).
   - `TaxAndTimeZonePage`: "‹ Estimate" only with a return target.
   - **Test files changed, with no expectation changes (the developer's decision, 2 Dec 2026):** `estimate-totals.spec.ts` loses the host's `[tax]` binding, so the unused `tax` input goes from `EstimateTotals`; `estimates.testing.ts` gets `EstimateDraftService` as a provider of the 4.1-T2 stand-in host `EstimatesHost`, if the form needs it there.
8. **How to check it by hand.** Now: the tax line on a new Estimate whose items come from the picker (4.2-T2's Add item), the rounding, the no-tax case, the pop-up (✕, Esc, outside) with the rate 0, Go to Settings, "‹ Estimate" in two rows, the round trip with the items kept, Settings from More with ←, the Estimate screen's stored values, the Job row's Total, 360 px and 200% text. **Waits for 4.2-T3:** changing a quantity and removing a row by hand (the live update is covered by the tests through the sheet's `items`).
9. **PR size.** 4.2-T2 build: +630/−121 in 19 files. Here: about +750/−60 (code about 380, the dialog's new tests about 80, this note about 150, the spec, deferred work and the handoff-free rest about 140): **one PR**, under 1,000. If it goes over about 1,200, two stacked PRs: **1)** `estimateTotals`, the block, the sheet, the Estimate screen and the pop-up; **2)** the Settings round trip (the draft, the return target, the header).

## 5. Risks and impact
1. **Draft mark and the browser:** `replaceState` keeps the state that `AppHistoryService` and `OverlayHistory` put in the entry, or ← Back and "Discard changes?" break; the round-trip test and the 4.1-T2 specs pin both.
2. **Reload on Settings:** the state may survive a reload, so "‹ Estimate" can still show, but the shell (and the draft) is new: "‹ Estimate" opens an empty form. Acceptable (the items were not saved).
3. **The tests' 4.1-T2 stand-in host** does not provide the shell's services; it gets the draft service as a provider (a harness line, no expectation changes; section 4.7).
4. **Rounding split:** if the server's rule changes, `estimateTotals` must follow; the shared cases in both test suites catch it.
5. **4.2-T3 in parallel:** it changes the sheet's rows and button; this task changes only the totals part of the sheet's template and its inputs, so a merge touches different lines.
6. **Data isolation:** nothing new; the draft is one Provider's, dies with the shell.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Vitest – 5.0.5, jsdom – 30.1.3.
- NSwag-generated client with 4.3-T1's fields. No new packages.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1.5 h, compared with the 4.1-T2 build (2 h estimated, about 1 h 10 min actual) and the 4.2-T2 build (1.5 h estimated, about 30 min actual): about as much code as 4.1-T2, plus a round trip across two features.

- design note – 15 min;
- `estimateTotals`, block, sheet, Estimate screen – 15 min;
- pop-up (`closable`), Save failures – 15 min;
- draft, return target, header – 20 min;
- checks, reviews, fixes – 20 min;
- manual check and handoff – 15 min.

## 9. Progress
### 4.3-T2, step 3 (build)
- **2026-12-02, done** as in section 4, on `task/estimate-tax-build-#381` (from `task/estimate-tax-tests-#381`; `origin/feature/4.3-tax-and-totals-on-an-estimate` had no new commits): this note (`96a90b6`); the tax line and the stored totals (`88721ac`); `closable` on the confirm dialog (`5650fc0`); the pop-up and the Settings round trip (`ecad434`); the spec and deferred work (`4222667`); the review fixes (`68deae1`); the fixes from the manual check (`f19cb9b`).
- **Tests:** all 4.3-T2 tests pass with no expectation changed; 157 files, 2,970 tests green; `npm audit --omit=dev` 0 (the full `npm audit --audit-level=high` reports 1 critical and 9 moderate in dev dependencies, with `package-lock.json` unchanged by this task).
- **Test files changed (section 4.7, no expectation changed):** `estimate-totals.spec.ts` lost the host's `[tax]` binding; `estimates.testing.ts` gives `EstimateDraftService` to `EstimatesHost`. **Tests added from the reviews** (new `it`s or files only): `estimate-page.spec.ts` (stored totals that differ from the items; a saved Estimate with no tax), `estimate-form-tax.spec.ts` (Back after the round trip asks "Discard changes?"; Back closes the pop-up; a new Estimate after an unfinished trip is empty; "‹ Estimate" stacked with no bell, not from More), `estimate-money.spec.ts` (`formatRate`), new `estimate-draft.service.spec.ts`, `return-target.spec.ts`, and four `closable` tests in `confirm-dialog.spec.ts`.
- **Changed during the build:** Back over the pop-up closes it (it opened "Discard changes?" on top); a failed Go to Settings drops the draft and its mark and shows the pop-up again; Go to Settings waits for a running Reload; `formatRate` reads the rate to 3 decimals; `returnTargetOf` takes only an app path; Tax & Time zone from the Estimate has no bell (the layout); at 200% text the tax line wraps as Subtotal (the amount under the name) instead of keeping its column, since with every rem padding doubled the name had about 50 px and broke inside words.
- **Manual check** (Chrome at 360 px and 200% text, local stack): the six layout states, the saved Estimate's stored totals and the Job row after rebuilding the API with 4.3-T1. Line items were put on the form through the sheet's `items` (Add item opens nothing until 4.2-T3). The account's tax rate was set back to "Sales tax" 6% afterwards.
- **Deferred** (`deferred-work.md`): keeping the draft over a reload; the shell importing feature draft services; one shared helper for the navigation state read.
- **PR size:** +1,145/−102 against `task/estimate-tax-tests-#381` (code and tests +884/−100, the rest this note, the spec, the epic context and deferred work): one PR, under the 1,200 split line.
- **Actual:** about 1 h (2026-12-02, from about 19:05 to 20:05 by the clock), including the three stops, two reviews, the manual check and the handoff; the estimate was 1.5 h.
