# Design Note: 4.6-T2. Build: the Estimate screen with Generate link and Copy link
**Task:** [4.6-T2 Estimate screen with Generate link and Copy link](https://github.com/Reenbit/camp-2026-mmartsinko/issues/409) (Story 4.6: "Estimate screen and the link", #249)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-05

## 1. What this touches
**Client only**, step 3 of 3 of the card (layouts, failing tests, build). The code that makes the failing tests of `task/estimate-screen-tests-#409` (`956e1b10`, Design Note `design-note-estimate-screen-tests.md`) pass, to the approved layouts (`layouts/estimate-screen/`, Design Note `design-note-estimate-screen-layouts.md`), with the BA's decisions of 4 Dec: "Pending" and "Rejected" on the chip, the Canceled chip red, the hint and the read-only link field only after a refused copy, the first name in the comment, an expired link that looks like no link. No server, API contract or generated client change.

**Built on:** 4.6-T1 (`POST /api/estimates/{id}/link`, `link`, `linkExpiresAt`, `approvedOn`, `customerComment`), 4.4-T2's Estimate screen (`estimate-page`, `estimate-sheet`, `estimate-line`, Edit in the header, the return target), the 4.2-T2 toast, `StickyActionBar`, the save-failure banner as the Job screen shows it, the shell header's worded back and its two-row rule.

**Not in scope:** the Customer's page (4.7), Approve and Reject (4.8, 4.9), Revise itself (4.11), the Estimates list and More active from it (4.13).

## 2. Data flow
1. The screen reads `GET /api/estimates/{id}` once. Under the header: the status chip, the quoted comment (Rejected only), the shared sheet, then the footer in the sticky action bar above the tab bar.
2. The header: the back from the return target ("‹ Job", or "‹ Estimates" in two rows), the title "Estimate E-0001", Edit for Pending only.
3. The footer by status and link: Pending with `link` null → **Generate link**; Pending with `link` → "The link works until MM/DD/YYYY." and **Copy link**; Rejected → **Revise**; Approved, Canceled → none.
4. **Generate link** → `POST /api/estimates/{id}/link` once, the button inactive while it runs → the answer replaces the screen's Estimate. No signal → the danger banner "Couldn't save. Check your signal and try again." with **Try again**; `400 estimate.not_draft` or `409` → `GET` again, no banner.
5. **Copy link** → `ClipboardService.copy(link)` → `true`: the toast "Link copied." with the check for 6 s; `false`: the hint and the read-only field with the link, until the screen is left. Nothing is sent.

## 3. Alternatives

### A. Where the Approved date goes
#### Option A1: an `approvedOn` row inside the totals block (`EstimateTotals` gets an optional input; the sheet passes it)
- **Pros:**
  - The layout: under Total, inside the grey block, with its divider; the Customer's page (4.7) gets it through the same sheet.
- **Cons:**
  - Touches 4.3-T2's totals component (one optional input, the form never sets it).
#### Option A2: a line under the totals block, drawn by the sheet
- **Cons:**
  - Outside the grey block, unlike the layout.

### B. Which failures of Generate link read again
#### Option B1: `400 estimate.not_draft`, `409` and `404` read again; any other failure (no signal, `5xx`) shows the save-failure banner
- **Pros:**
  - The tests' two cases, and a deleted Estimate (`404`) ends in the screen's own load error instead of a Try again that can never work. Every other screen shows the same banner for no signal and a server error.
- **Cons:**
  - `404` is not in a test yet (a new one is added).
#### Option B2: only the two tested cases read again
- **Cons:**
  - A deleted Estimate would show Try again forever.

### C. The time zone of "works until"
#### Option C1: `CurrentUserService.timeZoneId()`, injected optional, the browser's zone without it
- **Pros:**
  - As `provideVisitNow()`: the service lives in the shell, so 4.4-T2's specs, which don't provide it, keep working unchanged.
- **Cons:**
  - Until `GET /api/me` answers the browser's zone is used (the same day for nearly every Provider).
#### Option C2: required inject
- **Cons:**
  - Every existing Estimate spec would need a stub.

## 4. Chosen approach and why
1. **The page.** The page draws the chip (`app-status-chip` with `estimateStatusLook`), then `EstimateComment` (Rejected with a comment), then `app-estimate-sheet`, then `EstimateFooter`, the last child of a column that fills the height so the sticky bar sits at the bottom. **The chip leaves the sheet** (`EstimateSheetHeading.status` goes, with its styles), so the sheet has no Provider-only element and 4.7 uses it as it is. "Approved on" stays inside the sheet's totals (A1), because the Customer sees it too. **Reason:** the card's build (one shared component; the Provider's screen adds the label above and the footer below).
2. **Generate link.** One request: a `generating` signal makes the button `aria-disabled` and `aria-busy` (it stays focusable) and a second tap does nothing; the answer is set into the screen's resource (`estimate.set`), so no second `GET`. Failures as B1; the banner sits above the chip, gets the focus (`announce="alert"`), and its **Try again** sends Generate link again; it goes when a Generate succeeds. **Reason:** the tests, and the Job screen's failure banner.
3. **Copy link.** `ClipboardService.copy`: `navigator.clipboard?.writeText` in a try, `true` when it resolves, `false` when there is no API (outside a secure context) or it rejects. `true` → `ToastService.show('Link copied.')` (the check, 6 s; the outlet already sits above the sticky bar through `--action-bar-height`); `false` → `copyFailed`: above the "works until" line the hint "Press and hold the link to copy it." and a read-only `textarea` (it wraps the whole link; a long press selects it as any text field, and a tap selects all of it); Copy link stays, and a later successful copy keeps the field. **Reason:** the BA's decision; the field is a plain form control, so the phone's own select and copy menu works on it. *Changed in the QA fixes (section 9): the hint and the field are in the page under the sheet, not in the bar.*
4. **"The link works until MM/DD/YYYY."** `formatDate(new Date(linkExpiresAt), zone)` with the zone of C1; a zone the browser doesn't know falls back to the browser's. A link icon before the line, a copy icon before "Copy link" (two new names in the shared `Icon`).
5. **The header.** Title "Estimate E-0001" through `ScreenHeaderService.set` when the Estimate is read (the route and the browser tab stay "Estimate"); the back from `originOf(...)`: "‹ Job" as now, or the return target's label and URL ("‹ Estimates"), with `stacked: true` when it isn't the Job, as the layout `estimate_from_list` (two rows at any width); at 200% text the existing rule stacks "‹ Job" too. Edit only for Pending, as 4.4-T2.
6. **Revise:** the toast "Coming soon" without the check; the screen stays, nothing is sent. 4.11 replaces it.
7. **Shared and other people's code changed:**
   - `shared/estimates/estimate-statuses.ts` (4.1-T2): "Not approved" → **"Rejected"**. The Job screen's Estimate part shows the "Rejected" chip too; nothing else uses the word.
   - `estimate-sheet` (4.1-T2, 4.4-T2): the chip and its styles leave; `heading.status` goes; `approvedOn` is passed to the totals. The form (no status) doesn't change.
   - `estimate-totals` (4.3-T2): optional `approvedOn` row.
   - `estimate-page` (4.4-T2): the title, the back from the return target, the chip, the comment, the footer, Generate and Copy.
   - `shared/ui/icon`: `link` and `copy`.
   - Nothing else in `shared/`; `ClipboardService` is the new file the tests already added.
8. **How to check it by hand.** Now: a Pending Estimate with no link (Generate link), with a link (works until, Copy link and the toast), a refused copy (the clipboard permission denied in the browser), a Rejected chip and a Canceled one (cancel the Job, then Move to Active to put it back: the link is then null, "Generate link"), "‹ Job" and 200% text. **Can't yet:** Approved and Rejected need 4.8 and 4.9 (only the tests cover them); "‹ Estimates" needs 4.13 (only the tests).
9. **PR size.** 4.3-T2 build: +1,163/−106 (code and tests +884/−100). Here: code about 520 (footer 150, page 130, comment 40, sheet and totals 40, clipboard 15, service 5, icons 10, styles about 130), tests from the reviews about 80, this note about 150, the spec, deferred work and progress about 120: **about +870/−60, one PR**, under 1,000. Over about 1,200: two stacked PRs, **1)** the clipboard, the service, the comment, the registry word, the sheet and the totals; **2)** the footer and the page.

## 5. Risks and impact
1. **4.4-T2's and 4.3-T2's code:** the chip moves out of the sheet and the header title changes; their specs were updated in the tests step (the title), and every other test must stay green.
2. **"Rejected" on the Job screen:** the shared registry changes the word everywhere; only the Estimate part shows it.
3. **Clipboard:** refused on HTTP (staging is HTTPS, localhost counts as secure), in some in-app browsers and with the permission denied; the field covers all of them.
4. **A stale screen:** the link can expire while the screen is open; Copy link then copies a dead link. The "works until" date says when; the screen reads again when it is opened again. Deferred: reading again on return to the foreground.
5. **Fake timers:** the 6 s test fakes `setTimeout` after the screen is open; the copy path must need no other timer.
6. **Data isolation:** nothing new; the screen reads only the signed-in Provider's Estimate, and the link is never logged.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Clipboard API (`navigator.clipboard.writeText`).
- Vitest – 5.0.5, jsdom – 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements (open, asked on 4 Dec):** the name in "… asked:" for a business Customer. Built as the tests pin it: the first word of the name ("Maple Grove Townhomes" → "Maple asked:"); it may change after the answer.

## 8. Estimate
1.5 h, compared with the 4.3-T2 build (1.5 h estimated, about 1 h actual, +1,163/−106): about as much code, the tests already written.

- design note – 15 min;
- clipboard, service, comment, registry, sheet and totals – 10 min;
- footer and page – 20 min;
- checks, reviews, fixes – 20 min;
- manual check and handoff – 25 min.

## 9. Progress
### 4.6-T2, step 3 (build)
- **2026-12-05, done** as in section 4, on `task/estimate-screen-build-#409` (from `task/estimate-screen-tests-#409`, `956e1b10`), with `bmad-build` (spec `_bmad-output/implementation-artifacts/spec-4-6-t2-estimate-screen.md`), in one commit with this note.
- **Tests:** the 4.6-T2 tests of `956e1b10` pass with no change to what they expect (`estimate-page-link.spec.ts`, `clipboard.service.spec.ts`, `estimate-comment.spec.ts`, `estimate.service.spec.ts`, the two changed title tests); every other test stays green: 164 files, **3,105 tests** (3,095 at `956e1b10` with 25 red; 10 new). `npm run check` passes (format, lint, tests, build; the two style budget warnings were there before), `npm audit --omit=dev` finds 0, and `openapi.json` and `api/generated/` have no diff.
- **New tests** (new `it`s only): `estimate-page.spec.ts` 9 (a `404` on Generate reads again and ends on the load error; a later successful copy keeps the field; the header stacked from the list and not from the Job; the banner takes the focus; a Rejected Estimate with no comment; Generate stays inactive while the Estimate is read again; after a refused copy the field has the focus with the link selected; after Generate the focus is on Copy link), `estimate-totals.spec.ts` 1 (the "Approved on" row). Andriy's `estimate-page.spec.ts` set-up gained `generateLink` and a `ClipboardService` stub for them.
- **Other people's and shared code changed:** `shared/estimates/estimate-statuses.ts` ("Rejected"; the Job screen's Estimate part shows it too), `estimate-sheet` (the chip and `heading.status` out, `approvedOn` passed to the totals), `estimate-totals` (the optional "Approved on" row), `estimate-page` (4.4-T2), `shared/ui/icon/icon.ts` (`link`, `copy`).
- **Changed by the reviews** (bmad-build's review loop and `bmad-review`): Generate stays inactive while the Estimate is read again; the focus moves to Copy link after Generate and to the link field (selected) after a refused copy, which is also selected on a tap; the banner shows only on a Pending Estimate with no link; `estimate.not_draft` is matched by its code alone; the link field grows with the link (`field-sizing: content`); the footer bar keeps the page's side padding from 1024 px, as My Items and Customers. **Deferred** (`deferred-work.md`): a link that expires while the screen is open; Safari's two-row link field; the shared banner's Try again dropping the focus while busy.
- **Differences from the layouts:** from the Estimates list Jobs stays the active tab (More waits for 4.13, as the tests note says); none otherwise known before the manual check.
- **Manual check:** not done: the Docker stack wasn't running. It needs the checks of decision 8 at 360 px and 200% text.
- **PR size** against `task/estimate-screen-tests-#409`: 21 files, +994 / −81 with this section (code and tests +753 / −76): one PR, under the 1,000 limit.
- **Actual:** about 35 min by the clock (16:41–17:15), with both stops, two review rounds and the handoff; the estimate was 1.5 h (the manual check, 25 min of it, is not done yet).

### 4.6-T2, QA fixes
- **2026-12-05, done** on `task/estimate-screen-build-#409` (from `a37e72f7`), after the QA check (`qa-report-4.6-T2.md`: L2 and R3 failed, A1 failed against the handoff), with the developer's decisions on each point.
- **L2, the header number:** at 200% text the header title broke as "Estimate E-" / "0003" (the browser breaks after a hyphen). `screen-header` now draws each word of the title in an `inline-block` with `max-width: 100%` (as the sheet's phone parts): a word moves whole to the next line and breaks inside only when it alone is wider than the line. **Why there:** the title text must stay "Estimate E-0001" (the tests and the browser tab), so a non-breaking hyphen was out; it is the one place that draws every screen title, and every title gains the same rule.
- **L2, "Not taxable" at 180 px:** the sheet did not lose width in this task (the page and sheet padding are unchanged since 4.4-T2). The 16 px were the desktop scrollbar of the QA window (15 px): in phone mode the sheet is 148 px, as in 4.1-T2, and the chips are whole. The row already stacks as `estimate_large_text` draws it; in that stacked row the chip's side padding is `--spacing-2` instead of `--spacing-3`, so "taxable" fits even with a desktop scrollbar (`estimate-line.scss`).
- **R3, the bar taller than the screen:** the hint "Press and hold the link to copy it." and the read-only field moved out of the sticky bar into a new `estimate-link-field` component, which the page puts right after the sheet; the bar keeps "The link works until …" and Copy link. After a refused copy the field gets the focus with the whole link selected (`preventScroll`), and the component scrolls itself into view (`block: 'nearest'`, with `scroll-margin` for the sticky bar and the tab bar), so the hint and the field show together. **Difference from `estimate_copy_failed`:** the layout draws both inside the bar. **Reason:** at 200% text the hint, a 5-line field, the "works until" line and Copy link made the bar 808 px on an 800 px screen, so the hint and the field were never on screen together; in the page they scroll and the bar stays at its link-state height.
- **O3, the field's font:** `font-family: inherit`, the app's input font as `estimate_copy_failed` draws it (a `textarea` defaults to monospace).
- **The field's height** (the developer's request before the PR): as tall as the link, one row when it fits (at the height of every input), more only when it wraps, no empty row. `rows="1"` with `field-sizing: content`; where the browser doesn't know `field-sizing` (Safari, Firefox) the component sets the height from the link's `scrollHeight` whenever the field's width changes. Checked at 360 × 800 (2 rows; 4 at 200% text) and at 1280 × 800 (1 row at normal and at 200% text), with `field-sizing` and with it switched off.
- **A1, the banner's focus:** no change; the focus goes to the shared banner as on every other screen (its words are read; Try again is the next Tab stop). The handoff was wrong and is fixed; the deferred entry about the banner's Try again says so.
- **Not this task:** O1 (the shared tab bar at 200%), O2 (the "Confirm your email…" banner), O4 (a word wider than its line), OQ-56 (Generate link with an unconfirmed email, a question for the BA).
- **Tests:** 2 new `it`s, no existing expectation changed: `estimate-page.spec.ts` (after a refused copy the hint and the field are after the sheet and outside the sticky bar, the field has the focus, Copy link stays in the bar) and `screen-header.spec.ts` (each title word in its own box, "E-0003" whole, the title text unchanged). `npm run check` passes: 164 files, **3,107 tests**.
- **Browser check** (the local stack, `web` rebuilt; a separate Chrome window with its own profile; the QA Estimate E-0003; the clipboard blocked in that window only, then reset; the link covered on every screenshot):
  - L2: the header reads "Estimate" / "E-0003" at 360 × 800 with 32 px text and at 180 × 400; "Not / taxable" wraps between words at 180 × 400 in both phone and desktop mode. The only words still broken are words wider than their line (O4) and the email banner (O2).
  - R3 at 360 × 800, normal text: the hint and the field just above the bar, the field focused with the link selected, the app's font, no toast.
  - R3 at 200% text: the bar 311 px (phone mode 266 px), never taller than its space; in phone mode the hint and the whole field show together above the bar. In desktop mode the tab bar is 128 px tall (O1), so 346 px are left for 427 px of hint and field: the hint and the top of the field show, and the rest is one scroll away.
- **PR size** against `task/estimate-screen-tests-#409`: 27 files, +1,171 / −87 with this section (code and tests +912 / −82); the QA fixes alone +239 / −68. Over 1,000 but under the 1,200 of decision 9: one PR.
- **Actual:** about 30 min by the clock (about 17:40–18:10), most of it the browser check (the QA window had to be reopened without background throttling to take real taps).
