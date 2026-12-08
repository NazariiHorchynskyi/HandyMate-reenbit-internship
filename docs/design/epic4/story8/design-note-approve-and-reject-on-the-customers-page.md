# Design Note: 4.8-T2. Approve and Reject on the Customer's page, and the answer on the Provider's screens
**Task:** [4.8-T2 Approve and Reject on the Customer's page, and the answer on the Provider's screens](https://github.com/Reenbit/camp-2026-mmartsinko/issues/413) (Story 4.8: "Customer approves the Estimate", [#251](https://github.com/Reenbit/camp-2026-mmartsinko/issues/251); Story 4.9: "Customer rejects the Estimate", [#252](https://github.com/Reenbit/camp-2026-mmartsinko/issues/252))  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-07

## 1. What this touches
The client side of Stories 4.8 and 4.9, in three steps: layouts, then failing Vitest tests, then the build.

- **The Customer's page** (4.7-T2, route `/e/:token`): its footer gets two working buttons. **Approve** opens the shared confirm dialog (**Yes, approve** and **Not yet**); **Reject** opens a bottom sheet with a text area and **Send**. A Pending page shows both; an answered page shows the answer line on top (green with a check icon, "You approved this estimate on MM/DD/YYYY."; amber, "You rejected this estimate on MM/DD/YYYY.") and no buttons. 4.7-T2 already has the page, the bar with **Reject** and **Approve** (stubs `approve()` and `reject()`), the green line for `approvedOn` and `answerable` (no `approvedOn` and no `notApprovedOn`); this task replaces the stubs, adds the amber line for `notApprovedOn` and sends the answers through `PublicEstimatesClient.approvePublicEstimate` and `rejectPublicEstimate` (new methods on `CustomerEstimateService`).
- **The Provider's Estimate screen** (4.6-T2): already built and tested there. The "Approved on" row under Total, the Approved and Rejected chips, the comment box ("Dana asked:", the first word of the Customer's name, as the BA answered on 4 Dec), **Revise** (a stub) and no Edit, Delete or link buttons on an answered Estimate are in `estimate-page`, with specs in `estimate-page-link.spec.ts` and `estimate-comment.spec.ts`. Nothing to build here except what the check found missing (section 5, risk 10).
- **The Job's Estimate row** (4.5-T1) already shows the chip through `estimateStatusLook` ("Rejected" for `NotApproved`); this task only adds a spec for Approved and Rejected rows.
- **Server:** no change. 4.8-T1 (#412) already has `POST /api/public/estimates/{token}/approve` and `/reject`, the `answer` body on `409 estimate.already_answered`, and `approvedOn`, `notApprovedOn` and `customerComment` on the Estimate; it is merged into `feature/4.8` (#445, #446).

**Layouts (step 1, drawn with this note):** 15 whole-screen 360 px artboards. The Customer's page is drawn on the frame of the 4.7-T2 layouts (`layouts/customer-estimate/`: grey page, the shared sheet in a white card, phones as call links, the sticky bar), with the made-up data of 4.6-T2. The dialog, the sheet and the answers are redrawn from the BA's mockups `Story4.8_Mockups_2026.12.01` (screens 1–5) and `Story4.9_Mockups_2026.12.01` (screens 1–3) and from the card's list. HTML sources in `docs/design/epic4/story8/customer-answer/project/`, PNGs in `layouts/customer-answer/`. The provider screens and the Job screen are copies of the 4.6-T2 and 4.1-T2 artboards (those files stay as they are).

**Depends on:** 4.8-T1 (in this branch), 4.6-T2 (in this branch), 4.5-T1 (the Job row and chip, in this branch) and 4.7-T2 (the Customer's page, built and merged into `feature/4.7-customer-opens-the-estimate-link`, **not in this branch yet**). The tests and the build for the Customer's page start once `feature/4.7` is merged into this branch.

**Not in scope** (the card): the Draft Invoice (5.1), the email to the Provider (4.10), Revise itself (4.11, a stub), the Customer's page itself and its errors "This link has expired." and "This estimate was canceled." (4.7-T2; here only their use after an answer).

## 2. Data flow
**Approve** (Customer's page, Pending):
1. The Customer taps **Approve** → the confirm dialog opens over the page: "Approve this estimate?", the number, the business name and the Total; the focus starts on **Not yet**.
2. **Not yet**, Esc or a tap outside → the dialog closes, nothing is sent.
3. **Yes, approve** → `POST /api/public/estimates/{token}/approve` with `{ version }` (the version of the page the Customer is looking at). The button shows a spinner and cannot be tapped twice.
4. `200` → the body is the Customer's view with `approvedOn`; the page shows "You approved this estimate on MM/DD/YYYY." with the check icon and both buttons are gone.

**Reject** (Customer's page, Pending):
1. The Customer taps **Reject** → the bottom sheet opens: "What would you like changed?", ✕, a text area, "Required · up to 1,000 characters" and **Send**. **Send** is inactive while the field is empty or has only spaces.
2. **✕** (or Esc, a tap outside, a swipe down) → the sheet closes, nothing is sent; the typed text stays if the sheet opens again.
3. **Send** → the comment is trimmed; over 1,000 characters (after trimming) → the error "This is too long. Please shorten it." under the field, nothing is sent; otherwise `POST /api/public/estimates/{token}/reject` with `{ version, comment }`.
4. `200` → "You rejected this estimate on MM/DD/YYYY." and no buttons.

**Failures** (both answers):
1. `409 resource.changed_elsewhere` (the Provider edited the Estimate after the page loaded) → the dialog or sheet closes and the banner "This estimate was just updated." with **Refresh** shows; **Refresh** loads the latest version and the Customer answers again.
2. `409 estimate.already_answered` → the problem body carries `answer`; the page shows that saved answer and no buttons.
3. `404` → only "This link has expired."; `410` → only "This estimate was canceled." (4.7-T2's screens).
4. No signal (the request cannot be made) → the dialog or sheet stays, with "Couldn't send. Check your signal and try again." and **Try again** in place of the main button; the comment stays.
5. `400` with `estimate.comment_required` or `estimate.comment_too_long` on `comment` (a Customer who got past the page's own check) → the same message under the field.

**Provider:**
1. The Estimate screen reads `GET /api/estimates/{id}`: `status`, `approvedOn`, `customerComment`, `customerName` (the copy kept on the Estimate).
2. **Approved** → the green chip "Approved", "Approved on MM/DD/YYYY" under Total, no footer (no Generate link, Copy link, Edit or Delete).
3. **Rejected** (API `NotApproved`) → the amber chip "Rejected", the comment box on top ("Dana asked:", the first word of `customerName`, and the comment in quotes, plain text), **Revise** (a stub until 4.11); no Edit or Delete.
4. The Job's Estimate row reads the status from the Job's `estimate` summary and shows the same chip. All four steps are built already (4.6-T2); they are listed so the tests and the manual check cover them.

## 3. Alternatives

### A. The sentence in the confirm dialog
The shared `ConfirmDialog` takes one plain `text` string. The BA's mockup shows two lines: "Estimate E-0001 from …" and a bold "Total $282.43"; at 200% text "E-0001" must not break after the hyphen.
#### Option A: Add a content slot to the shared dialog (the sentence is projected markup), keep `text` for the existing dialogs
- **Pros:**
  - Draws the mockup: bold Total on its own line, the number never breaks.
  - The existing dialogs are unchanged (the slot is optional).
- **Cons:**
  - A change to a shared component and its tests.
#### Option B: One plain sentence "Estimate E-0001 from Green Lawn Care, total $282.43."
- **Pros:**
  - No change to the shared dialog.
- **Cons:**
  - Not the mockup; the Total is not easy to find; the number can break at 200% text.

### B. The Reject sheet
`Sheet` has a default form (90% of the screen high, title on the left, ✕) and a `compact` form (as high as its content, a grab handle, a centred title).
#### Option A: The `compact` sheet with the title on the left, **Send** in the sheet footer
- **Pros:**
  - The mockup: short sheet, handle, title on the left, ✕.
  - **Send** stays in view when the on-screen keyboard is open and at 200% text (the footer never scrolls away).
- **Cons:**
  - The compact sheet centres its title today; a left-aligned title needs a small option on the shared sheet.
  - A hairline above **Send** (the sheet footer's border) that the mockup does not have.
#### Option B: The default 90% sheet
- **Pros:**
  - No change to the shared sheet.
- **Cons:**
  - Covers almost the whole page for one text field; not the mockup.

### C. A comment over 1,000 characters
#### Option A: Block typing at 1,000 (the story's wording)
- **Pros:**
  - The Customer can never send too much.
- **Cons:**
  - Pasted text is cut without a word; every other text field of the app lets the user type and shows an error after Save.
#### Option B: Let the Customer type, show the error under the field when **Send** is tapped (the team rule)
- **Pros:**
  - Same as every field in the app (the Job description, the Customer's notes); the server refuses the same case with `estimate.comment_too_long`, so the page and the server agree.
- **Cons:**
  - The Customer finds out only on **Send**.

### D. The name in "… asked:"
#### Option A: The first word of `customerName`
- **Pros:**
  - Short, as in the BA's mockup and as the BA answered on 4 Dec ("Linda asked:", the name only; for a person it is the first name).
- **Cons:**
  - A business Customer such as "Smith Plumbing LLC" would read "Smith asked:"; 4.6-T2 already built it this way (`estimate-comment.ts`); the BA's answer did not cover a business, and that question is still open from 4.6-T2.
#### Option B: The whole `customerName`, as the Estimate copied it
- **Pros:**
  - Right for a person and for a business; no rule to guess; it is the same name the "For" card shows on the same screen.
- **Cons:**
  - Not what the BA answered (the first name only); the 4.6-T2 component and its tests change.

### E. The word "Rejected"
#### Option A: Show "Rejected" in the client, keep `NotApproved` in the API
- **Pros:**
  - No server, `openapi.json` or data change; 4.6-T2 already maps it in `ESTIMATE_STATUSES`.
- **Cons:**
  - Two words for one status in the code.
#### Option B: Rename `NotApproved` to `Rejected` on the server
- **Pros:**
  - One word everywhere.
- **Cons:**
  - Touches the enum, `openapi.json`, the generated client, tests and stored data; a task of its own.

## 4. Chosen approach and why
1. **A: Option A, a content slot in the confirm dialog.**  
   **Reason:** it is the BA's mockup and keeps "E-0001" whole at 200% text; the slot is optional, so the other dialogs do not change.
2. **B: Option A, the compact sheet with the title on the left and Send in the footer.**  
   **Reason:** a short sheet as in the mockup, with **Send** always in view; the left title is one small option on the shared sheet.
3. **C: Option B, an error under the field after Send (the team's decision, 7 Dec).**  
   **Reason:** the same behaviour as every other field of the app, and it matches the server's `estimate.comment_too_long`. The text is the server's own, from `error-messages.ts` ("This is too long. Please shorten it."); the hint "Required · up to 1,000 characters" always shows. **Send** stays active for any non-empty text.
4. **D: Option A, the first word of `customerName` (the BA, 4 Dec; the team, 7 Dec).**  
   **Reason:** it is the BA's answer and the mockup, and 4.6-T2 already builds it, so this task changes nothing here. A business Customer would read "Smith asked:"; the BA already has that question from 4.6-T2.
5. **E: Option A, "Rejected" in the client only (the word: the BA, 4 Dec; the client-only mapping: the team, 7 Dec).**  
   **Reason:** Story 4.9 and the epics say "Rejected"; the client keeps one map for every screen (`shared/estimates/estimate-statuses.ts`). The API names (`NotApproved`, `notApprovedOn`) stay.
6. **After an answer the page uses the `200` body** (the Customer's view with the answer), not a second `GET`. **Reason:** it is the same body the server returns on a reload; one request fewer on a weak signal.
7. **Dates are shown as the server sends them.** `approvedOn` and `notApprovedOn` are `DateOnly` in the Provider's time zone (4.8-T1), so the client formats the `YYYY-MM-DD` text to `MM/DD/YYYY` without making a `Date` (that would shift the day). The Customer and the Provider read the same date on both screens.
8. **Layouts drawn (15), with the names:**
   - Customer, Approve: `approve_confirm`, `approve_confirm_failed` (no signal), `approve_confirm_large_text` (200%).
   - Customer, answered: `approved_customer`, `rejected_customer` (the card's `not_approved_customer`, renamed after the word).
   - Customer, Reject: `reject_sheet`, `reject_sheet_empty` (**Send** inactive), `reject_sheet_too_long` (error under the field), `reject_sheet_failed` (no signal, **Try again**), `reject_sheet_large_text` (200%, with the error).
   - Customer, changed while open: `answer_changed` (the "This estimate was just updated." banner with **Refresh**).
   - Provider: `provider_approved`, `provider_rejected` (the card's `provider_not_approved`, renamed), `job_estimate_approved`, `job_estimate_rejected`.
9. **Differences from the mockups and the card, with the choice:**
   - **The word:** "Not approved" in the card → "Rejected" (item 5).
   - **Sample data:** the mockups' business and prices → the made-up data of 4.6-T2 (Green Lawn Care, Total $282.43), so every screen of Epic 4 reads the same.
   - **The Job screen** (mockup 4.8 screen 5) also shows a Draft Invoice row and the Profit block: not drawn here (Draft Invoice is 5.1); only the Estimate row with the new chip.
   - **Added to the card's list:** `approve_confirm_failed` and `reject_sheet_failed` (the card's tests ask for the no-signal message, its layout list does not have it), `approve_confirm_large_text` (the card says "200% text"; both overlays are drawn at 200%), `job_estimate_approved` and `job_estimate_rejected` (the card's "the Job row").
   - **At 200% text** the sheet's body and the dialog scroll inside the screen, and **Send**, **Try again** and the dialog buttons stay reachable; the title of the sheet takes five lines.
   - **The Customer's page** is drawn on the 4.7-T2 frame (grey page, the sheet in a white card, call links, the bar with **Reject** and **Approve** side by side, stacked with **Reject** on top at 200% text), not the BA's mockup (a white page with no card): 4.7-T2 chose the shared sheet as 4.6-T2 leaves it. The answer line is its green block with a check icon (the card writes "✓" as a character); the amber line for a rejection has the left edge of the BA's mockup 4.9. Only the sample data differs: the Customer is "Dana Pryor" and the Estimate was created 11/20/2026, as on the 4.6-T2 screens (4.7-T2's layouts use a business Customer and 12/01/2026).

## 5. Risks and impact
1. **4.7-T2 is not in this branch yet:** the Customer's page, its stubs and its specs come with `feature/4.7-customer-opens-the-estimate-link` (a merge conflict is expected only in `deferred-work.md`); the tests and the build of the Customer's page wait for it. 4.8-T1 and 4.6-T2 are in.
2. **Shared components:** the confirm dialog gets a content slot and the sheet a left-aligned title option. Both are optional, so the existing dialogs and sheets must not change; their tests must still pass.
3. **The name of a business Customer:** "… asked:" shows the first word of `customerName`, so "Smith Plumbing LLC" reads "Smith asked:"; the BA has not answered this (open since 4.6-T2); the layouts and the tests follow the BA's answer for a person.
4. **Double tap and lost answers:** a second tap on **Yes, approve** must not send twice (the button is busy); if two answers race, the server returns `409 estimate.already_answered` with the saved answer, and the page must show it, not an error.
5. **A stale page:** the Customer may answer a version the Provider has just changed; the server refuses with `409 resource.changed_elsewhere`, and the banner with **Refresh** is the only way on. The version is sent exactly as the page loaded it.
6. **Plain text only:** the comment must never be rendered as HTML (Angular interpolation, never `innerHTML`); a test sends markup and expects it as text.
7. **Dates and time zones:** a `Date` made from the `YYYY-MM-DD` text would show the previous day west of UTC; the formatting must stay text-based.
8. **Privacy of the link:** the token is in the URL; nothing new is logged or sent as a referrer (4.7-T2's rules apply to the new requests too).
9. **Focus and keyboard:** the dialog's focus starts on **Not yet**; the sheet returns the focus to **Reject** on close; the text area keeps its text while the sheet is closed and reopened (the page keeps it, the sheet does not).
10. **Line breaks in the comment:** the server keeps the line breaks of the comment ("line breaks allowed"), and the Provider's comment box (`estimate-comment`) shows them as spaces. The build adds `white-space: pre-line` to the comment and a spec; the Customer's text area keeps Enter as a new line, so **Send** is by the button only.

## 6. Technologies
- Angular – 22, TypeScript – 6, RxJS – 7, SCSS (the client in `src/client`).
- The shared `ConfirmDialog` and `Sheet` (`shared/ui`), the Estimate screen components of 4.6-T2 (`features/estimates`), the Estimate status map (`shared/estimates/estimate-statuses.ts`).
- The typed API client generated by NSwag 14 from `openapi.json` (the approve and reject calls come with 4.8-T1).
- Vitest – the client tests, with a stubbed public estimates service and a stubbed estimates service.
- Layouts: plain HTML artboards at 360 px, Google Chrome headless for the PNGs (as 4.6-T2).

## 7. Questions for the BA/QA intern
- **Requirements:** None new. The name of a business Customer in "… asked:" is still open with the BA from 4.6-T2.
- **Requirements (decided by the team, to confirm):** dates on both screens use the Provider's time zone, so the Customer and the Provider read the same day.
- **Acceptance criteria:** the mockup of Story 4.8 (screen 5) shows the Draft Invoice row on the Job; it is not drawn until Story 5.1. Confirm that this is expected.
- **Testing:** the word is "Rejected" on every screen; the server and the API keep `NotApproved`. Confirm that the BA does not expect the API to say "Rejected".
- **Future considerations:** the Customer does not see their own comment after sending it (the page shows only the date); confirm that this is wanted, or ask for the comment under the answer line.

## 8. Estimate
2 hours.

- layouts (15 artboards, copied from 4.1-T2, 4.6-T2 and the mockups) – 0.25 hours;
- failing tests (the dialog, the sheet, the failures and the answers on the Customer's page; for the Provider only the Job row and the line breaks, the rest exists from 4.6-T2) – 0.5 hours;
- build (the two answers on the Customer's page, the dialog slot, the sheet, the amber line, the comment's line breaks) – 1 hour;
- review fixes and the manual check – 0.25 hours.
