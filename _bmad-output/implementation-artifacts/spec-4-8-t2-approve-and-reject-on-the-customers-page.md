---
title: '4.8-T2 Approve and Reject on the Customer page, and the answer on the Provider screens'
type: 'feature'
created: '2026-12-07'
status: 'done'
baseline_commit: '31bf4f74f02286a0d3dbdac7d90d6c8ea31b602f'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story8/design-note-approve-and-reject-on-the-customers-page.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Customer's page `/e/:token` (4.7-T2) has **Reject** and **Approve** as stubs, no amber line for a rejection, and nothing sends the answer. The server side (4.8-T1: `approvePublicEstimate`, `rejectPublicEstimate`) is ready.

**Approach:** Build the client of design note 4.8-T2 (the note is the source) to the layouts in `layouts/customer-answer/`: **Approve** opens the shared confirm dialog, **Reject** a compact bottom sheet with a comment; both send `{ version[, comment] }` and show the answer from the `200` body. **Tests first:** commit the failing Vitest tests, then the code.

## Boundaries & Constraints

**Always:** Optional additions only to the shared `ConfirmDialog` (a content slot; `text` stays) and `Sheet` (left-aligned title option), so every existing spec passes unchanged. The version sent is the one the page loaded. Dates are formatted from the `YYYY-MM-DD` text (`formatDate`), never through `Date`. The comment is rendered by interpolation only and trimmed before sending. "Rejected" in the client, `NotApproved` stays in the API. The `409 estimate.already_answered` body's `answer` is shown as the saved answer, not as an error. The Provider's comment box keeps line breaks (`white-space: pre-line`).

**Never:** Server, `openapi.json` or generated client changes; the Draft Invoice (5.1), the email to the Provider (4.10), Revise (4.11); changing the Provider's Estimate screen beyond the line-break fix; blocking typing at 1,000 characters; sending on Enter.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Approve | Pending; **Approve** → **Yes, approve** | `POST approve {version}`; busy button, no second send; 200 → green line "You approved this estimate on MM/DD/YYYY.", no buttons | N/A |
| Not yet | Dialog open; **Not yet**, Esc or scrim | Closes, nothing sent, focus back on **Approve** | N/A |
| Reject | **Reject**; non-empty comment; **Send** | `POST reject {version, comment (trimmed)}`; 200 → amber line "You rejected this estimate on MM/DD/YYYY.", no buttons | N/A |
| Empty comment | Empty or spaces | **Send** inactive | N/A |
| Too long | > 1,000 after trim | "This is too long. Please shorten it." under the field; nothing sent | `400 estimate.comment_too_long` / `comment_required` on `comment` → same message under field |
| Sheet closed | ✕, Esc, scrim, swipe | Closes, nothing sent; typed text is back on reopen; focus to **Reject** | N/A |
| Changed meanwhile | `409 resource.changed_elsewhere` | Dialog or sheet closes; banner "This estimate was just updated." with **Refresh** | Refresh reads the latest version |
| Already answered | `409 estimate.already_answered` + `answer` | Page shows that saved answer (green or amber line), no buttons | N/A |
| Gone | `404` / `410` | "This link has expired." / "This estimate was canceled." card only | N/A |
| No signal | status 0, timeout, 5xx | Dialog or sheet stays; "Couldn't send. Check your signal and try again." and **Try again** in place of the main button; comment stays | Try again resends |
| Provider views answer | `Approved` / `NotApproved` | Chips, "Approved on", comment box, no footer (4.6-T2); Job row chip "Approved" / "Rejected" | Specs added, no new code |

</frozen-after-approval>

## Code Map

- `src/client/src/app/features/estimates/customer-estimate.service.ts` -- add `approve(token, version)` and `reject(token, version, comment)` over `PublicEstimatesClient.approvePublicEstimate` / `rejectPublicEstimate` (bodies `ApproveEstimateRequest`, `RejectEstimateRequest`), with `CUSTOMER_REQUEST_TIMEOUT_MS`; spec in `customer-estimate.service.spec.ts`.
- `src/client/src/app/features/estimates/customer-estimate-page/customer-estimate-page.{ts,html,scss,spec.ts}` -- replace the `approve()` / `reject()` stubs (lines ~336–343); `view().approvedLine` gets an amber twin for `notApprovedOn`; `answerable` stays. Reuse `show()`, `end()`, `updatedState`/banner, `latestVersion`, `focusCard`. The `200` body goes through `show()`. The existing spec "a tap on them sends nothing" must be rewritten (tests-first, the only changed expectation).
- `src/client/src/app/shared/ui/confirm-dialog/confirm-dialog.ts` -- optional content slot beside `text`; focus on `keepButton` ("Not yet" via `keepLabel`) already works; spec file next to it.
- `src/client/src/app/shared/ui/sheet/sheet.ts` -- add an optional input for a left-aligned title (used with `compact`); `Send` goes in `appSheetFooter`; `data-sheet-initial-focus` for the text area.
- `src/client/src/app/api/api-errors.ts`, `error-messages.ts` -- `Estimate_already_answered` (reads `problem.answer`), `Resource_changed_elsewhere`, `Estimate_comment_*` codes exist; add small `isAlreadyAnswered` / `isChangedElsewhere` helpers next to `isGone`; add the no-signal text "Couldn't send. Check your signal and try again." beside the other save-error constants.
- `src/client/src/app/features/estimates/estimate-comment/estimate-comment.{scss,spec.ts}` -- `white-space: pre-line` and a spec (risk 10); first-word name unchanged.
- `src/client/src/app/shared/estimates/estimate-statuses.ts` -- already maps `NotApproved` → "Rejected"; do not change. Job row chip: spec only (`features/jobs/…` Estimate row spec).
- `src/client/src/app/features/estimates/estimates.testing.ts` -- `publicEstimate()`, `controlsNamed`, `text`, `TOKEN` for the specs.
- Layouts: `layouts/customer-answer/*.png` (15) and `docs/design/epic4/story8/customer-answer/project/` are the visual source.

## Tasks & Acceptance

**Execution:**
- [x] Specs (failing, committed first): service, page (approve, reject, failures, answered lines, XSS-as-text, double tap), `ConfirmDialog` slot, `Sheet` left title, `estimate-comment` line breaks, Job row chips Approved/Rejected.
- [x] `customer-estimate.service.ts` -- `approve`, `reject`.
- [x] `confirm-dialog.ts`, `sheet.ts` (+ scss) -- optional slot and left-title option.
- [x] `customer-estimate-page.*` -- dialog, sheet, sending, busy, failure handling, amber/green lines, focus return.
- [x] `api-errors.ts`, `error-messages.ts` -- helpers and the no-signal text.
- [x] `estimate-comment.scss` -- `white-space: pre-line`.

**Acceptance Criteria:**
- Given a Pending page, when **Approve** then **Yes, approve** is tapped twice quickly, then exactly one request is sent and the green line shows with no buttons.
- Given a comment of markup, when sent, then it is sent as text and never rendered as HTML.
- Given a rejection answered at 200% text, then the sheet scrolls inside the screen and **Send** stays reachable.
- Given the existing dialogs and sheets, then their specs pass unchanged.

## Implementation Notes

## Spec Change Log

## Review Triage Log

| # | Finding (layer) | Verdict | Evidence / route |
|---|-----------------|---------|------------------|
| 1 | `.content` div breaks `.title-row + .buttons` spacing of the closable dialog (blind) | medium | Confirmed in `confirm-dialog.scss`: only `.title + .content:empty + .buttons` was added. Route: patch. |
| 2 | Closing the sheet or dialog during a pending send is untested (gap) | medium | Guard in `closeReject` / `cancelApprove` has no test. Route: patch (add tests). |
| 3 | `already_answered` with no `answer` shows "Couldn't send" (gap, edge, blind) | low | 4.8-T1 always sends `answer` on that 409; an omitted body is a contract break. Rejected. |
| 4 | `answer` / `errors` read at top level while predicates unwrap `cause` (blind) | false | The generated client throws the plain problem object (service docs); `cause` is only the generic unwrap used by `isNotFound`. |
| 5 | `changed_elsewhere` when state is not `document` (gap, edge) | false | `send` starts only from a `document` state; unreachable. |
| 6 | `answer` with neither date (edge) | false | The server saves exactly one date. |
| 7 | 400 on `version`, 429 on an answer show the signal text (edge, blind) | low | Not reachable by a normal page; fix adds branches. Rejected. |
| 8 | Overlay flags stay true when a version check ends the page (edge) | false | Overlays live inside the `document` case and no path returns from an end card to the document. |
| 9 | Stale `latestVersion` after a 200 (edge) | false | `show()` compares against the body's version; the bump happens only on 409. |
| 10 | Timeout after a saved answer, then retry (edge, blind) | low | The retry gets `409 already_answered` with the answer, which is handled. Rejected. |
| 11 | Esc/scrim ignored while sending (edge) | low | Same as `ConfirmDialog`'s `busy`; intended. Rejected. |
| 12 | "Couldn't send" stays after editing the comment (edge) | low | The spec says Try again stays in place of the main button. Rejected. |
| 13 | Dialog description does not read the projected number and Total (blind) | low | The title names the action and the content stays reachable; fix needs new state in the shared dialog. Rejected. |
| 14 | 1,000 limit: no `maxlength`, UTF-16 count, hint text hardcoded (blind) | low | The note (C, Option B) chose "error after Send". Rejected. |
| 15 | Version poll behind an open overlay (blind) | low | A stale answer gets `409 changed_elsewhere`, which is handled. Rejected. |
| 16 | Focus handling in the 409 branch not asserted (gap, blind) | low | `keepFocus` acts only when the focus fell to `<body>`; no conflict shown. Rejected. |
| 17 | "risk 10" in code comments breaks the identifier rule (blind) | false | The rule is about design notes. |
| 18 | `.content` claim "existing dialogs unchanged" (edge) | false | Existing specs pass; only finding 1 is a real change. |
| 19 | Step 6 docs update not in the diff (blind) | defer | Agent-context files; handled by CLAUDE.md flow step 6, not by this build. |
| 20 | `pre-line` and the Job row spec are unexplained scope (blind) | false | Both are in the spec's Code Map and tasks. |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests and build pass
- `cd src/client && npm run api:generate` -- expected: no change in `src/app/api/generated`

**Manual checks (if no CLI):**
- Open a Pending link: Approve → Yes, approve shows the green line; Reject → type → Send shows the amber line; the Provider's Estimate screen shows the chip and the comment.
