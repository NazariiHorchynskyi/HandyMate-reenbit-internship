---
title: '3.4-T1c Build the Job screen'
type: 'feature'
created: '2026-11-27'
status: 'done'
baseline_commit: '76fa1bf5fd075178be8acb894d62474198250ada'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic3/story4/design-note-job-screen-build.md'
  - '{project-root}/docs/design/epic3/story4/design-note-job-screen-layouts.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-3-context.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `/jobs/:id` is an empty stub. The Provider cannot see a Job after Save. The 3.4-T1b tests wait for the build, and a BA decision (27 Nov, variant В) changes the header from "‹ Jobs", "Job", **…** to **←**, "Selected job", **…**.

**Approach:** As the approved design note says, in this order: new header in the 16 layouts (HTML and PNG); the header tests; the documents; then the code: `JobPage`, `JobCard`, `JobCustomerPart`, `JobService.get`, the states, **…** drawn by `ScreenHeader`, a `bell` value on `ScreenHeaderService`.

## Boundaries & Constraints

**Always:**
- Header: **←** (the shell's Back: history, or the Jobs tab when opened directly), the route `title` "Selected job" (also the browser tab), **…** (name "More actions") only for a loaded Active or Canceled Job. No bell on this screen in any state; where there is no **…** the right side is empty.
- `ScreenHeaderService`: no `back`; keeps `menu`; gets `bell` (on by default) that the page turns off and `clear()` turns on.
- The Job card shows the whole description, "Created MM/DD/YYYY" and the status as a plain styled word. Customer shows name, first phone (`tel:+1…`, formatted), email, the Job's own address; no line for a missing phone or address.
- Visits are the existing `VisitsPart`, `readOnly` for Completed and Canceled. **Add visit**, Visit cards and **…** are shown but not connected (E1).
- Load failure: "Couldn't load. Check your signal and try again." with **Try again**; `404` (problem body or bare): "This job no longer exists." with "Back to jobs" to `/jobs`. Skeleton after 300 ms (shared `ScreenState`).
- Copy the Customer card pattern (`rxResource`, `screenStateOf`, `isNotFound`, header set and cleared in `effect` and `onDestroy`). Use design tokens and US formats; no real names.

**Never:**
- No Estimate, Invoice, Expenses or Profit parts, no **…** menu content, no status chip component, no saving of Visits, no desktop layout, no payment or cancel date on screen.
- Don't edit `_bmad/`, `.claude/skills/` or generated API code. Don't edit GitHub issues (#208, #229, #230, #232, 3.5-T2a): listed for the developer.
- Don't release the branch before 3.3-T3, 3.5-T2c and 3.6 (controls that do nothing).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Active Job | `/jobs/{id}` | **←**, "Selected job", **…**; Job card, Customer, Visits, **Add visit** | — |
| Completed | status Completed | no **…**, no **Add visit**, Visits shown | — |
| No phone / address | both undefined | no phone line, no `tel:` link, no address line | — |
| Loading | read pending | **←**, title, no bell, no part; skeleton after 300 ms | — |
| Server error | `500` or no connection | banner, **Try again** reads again | no part, no **…** |
| Missing Job | `404` | "This job no longer exists.", "Back to jobs" | no part, no **…** |
| Left | navigate away | default title, **←** rule and bell back | `clear()` |

</frozen-after-approval>

## Code Map

- `docs/design/epic3/story4/job-screen/project/*.html` (8) and `docs/design/epic3/story5/job-status/project/*.html` (8) -- the header is one line (`<header …>`: worded back button, `<h1>Job</h1>`, **…** span; the not-found, error and loading files may lack **…**). Matching PNGs in `layouts/job/` and `layouts/job-status/` (`*_360.png`), exported with Chrome headless, `--force-device-scale-factor=1`, 360 px wide; the page sets `data-h` to its height.
- `src/client/src/app/layout/provider-shell/screen-header/screen-header.ts`, `.service.ts`, `.scss`, `.spec.ts` -- `HeaderBack` and `back` go; `menu` is drawn (`icon-button`, 3 dots, end margin like `.bell`); add `bell` and `setBell`. Reuse `.icon-button`.
- `src/client/src/app/features/jobs/job-page/job-page.ts` (+ new `.html`, `.scss`), `job-card/job-card.ts`, `job-customer-part/job-customer-part.ts` -- stubs with inputs fixed by the tests: build them.
- `src/client/src/app/features/jobs/job.service.ts` -- `get(id)` returns `this.client.getJob(id)`; `jobs.routes.ts` -- route title becomes "Selected job".
- `src/client/src/app/features/customers/customer-page/customer-page.{ts,html,scss}` -- the pattern to copy; `shared/ui/screen-state/screen-state.ts`; `shared/formatting` (`formatDate`, `formatPhone`); `features/jobs/visits-part/visits-part.ts` (`visits`, `readOnly`; accepts `VisitResponse` as `CreateVisitRequest`); `jobs.testing.ts`.
- `features/jobs/job-page/job-page.spec.ts` (header tests: "Job" → "Selected job", "‹ Jobs" → **←** named "Back" returning to the screen it came from or the Jobs tab, no "Notifications" in any state, `bell()` restored on leaving, no `back()`), `screen-header.spec.ts` (replace the `back` tests with `bell` hidden and restored; keep `menu` and "as before").
- Documents with "‹ Jobs" / "Job": `epics.md:1502`, PRD `prd.md:409` (FR-23), `EXPERIENCE.md:97`, `.claude/rules/client.md:113`, `shared/ui/back-header/back-header.ts:8`, design notes `job-screen-layouts`, `job-screen-tests`, `job-status-layouts` (a short "Changed 27 Nov" line, not a rewrite).

## Tasks & Acceptance

**Execution:**
- [x] 16 layout HTML files -- header: ← icon button, `<h1>Selected job</h1>` left, **…** right where it was; empty right side where there was none; re-export the 16 PNGs -- variant В
- [x] `job-page.spec.ts`, `screen-header.spec.ts` -- header tests as in the Code Map -- decision A2, B1, C2, D1
- [x] the documents listed in the Code Map -- new header text; `grep "‹ Jobs"` finds only history and "Changed" lines
- [x] `screen-header.service.ts`, `screen-header.ts`, `.scss` -- drop `back`; draw `menu`; `bell` signal
- [x] `job.service.ts`, `jobs.routes.ts` -- `get`, title
- [x] `job-card`, `job-customer-part`, `job-page` (ts, html, scss) -- build as above; `JobPage` sets `bell` off, the menu for Active and Canceled (run does nothing yet), clears on destroy

**Acceptance Criteria:**
- Given the specs, when `npm run check` runs in `src/client`, then format, lint, tests and build pass, except the tests that wait for 3.3-T3 if any (none expected).
- Given the 16 layouts, when they are opened, then none shows "‹ Jobs" and all show **←** and "Selected job".
- Given a Job is open from another screen, when **←** is tapped, then the Provider returns to that screen; opened directly, to the Jobs tab.

## Implementation Notes

- 16 layouts (HTML and PNG) now have **←** and "Selected job"; the **…** dots keep the layouts' blue while the real `icon-button` is ink-coloured (small mismatch).
- `ScreenHeaderService`: `back` and `HeaderBack` removed, `bell` and `setBell` added. `ScreenHeader` draws **…** (`icon-button menu`, `more` icon) and the bell only while `bell()` is on.
- `JobPage`, `JobCard`, `JobCustomerPart` built with `.html` and `.scss`; **…** has `run: () => undefined` until 3.5-T2c and 3.6. Tests: a `JobService.get` test and "opened directly, ← opens the Jobs tab" were added; the browser Back test uses a `settleAfterBack` helper (router reacts to popstate in a `setTimeout`).
- Documents: `client.md`, the `back-header.ts` comment and three design notes. At the developer's request (27 Nov), `epics.md`, the PRD (FR-23) and `EXPERIENCE.md` are not updated; they keep "‹ Jobs" and "Job" until the BA changes them. Older specs and `design-note-choose-customer-build.md` keep "‹ Jobs" as history.
- Checks: `npm run check` passes; the 4 spec files of the Job screen and the header (32 tests) re-run by the orchestrator and pass. Manual 360 px check not done.

## Spec Change Log

## Review Triage Log

| # | Layer | Location | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | blind | review diff left out the new templates | false | My diff command excluded `*.html`, so the three new templates were not in it; they exist on disk and the edge-case and gap reviewers read them. | reject |
| 2 | blind + edge | **…**, **Add visit** and Visit cards do nothing | false | Intended by the design note (E1) and the spec's Always rules; connected in 3.3-T3, 3.5-T2c, 3.6. | reject |
| 3 | blind + edge | `tel:+1` + phone assumes 10 digits | false | `JobCustomerResponse.phone` is documented as 10 digits; the Customer card builds the link the same way. | reject |
| 4 | blind + edge | status class built from the enum value | false | `JobStatus` values are the strings "Active", "Completed", "Canceled" (generated client); an unknown value would need a server change. | reject |
| 5 | blind | contrast of status colours, raw px in SCSS, `.back` negative margin | low | Tokens come from the design system and the sizes follow the layouts; a fix is more than a direct correction. | reject |
| 6 | blind + gap | `settleAfterBack`, service 404 test, `classList` assertion in header spec | low | `settleAfterBack` follows the pattern of `screen-header.spec.ts`; the 404 shapes are tested at page level and read from the generated code; the rest is style. | reject |
| 7 | blind + gap | Job A to Job B in the same page not tested | low | `id` is a signal over `paramMap` but no test pinned it. | patch (test added: "reads the other Job when the URL changes…") |
| 8 | blind + gap + edge | `clear()` by another screen, Customer card to Job screen handoff | maybe-false | Angular deactivates the old outlet before it activates the new one, and the Customer card clears the same way; no caller clears while the Job page is alive. | reject |
| 9 | blind | other places with "‹ Jobs" or "Job" | false | The grep finds only history, alternatives and "Changed 27 Nov" notes; live statements were updated. | reject |
| 10 | blind | same "Selected job" title for every Job; Cyrillic "В"; epics lacks a source | false | BA decision of 27 Nov (design note, section 4); "variant В" is the developer's own term. | reject |
| 11 | blind + edge | `BackHeader` `backLink` has no user now | low | Removing it touches a shared component and its tests; the comment says it is unused. | reject |
| 12 | edge | `200` with an empty body shows a blank screen | low | The server always returns the Job; the Customer card has the same shape. | reject |
| 13 | edge | non-10-digit phone, unknown status | false | See rows 3 and 4. | reject |
| 14 | gap | precedence action over menu over bell not tested | low | No screen sets both. | reject |

## Design Notes

The spec follows the approved design note; its sections 3 to 5 hold the alternatives and risks. Open for the BA (note section 7), not blocking the build: **←** by history, no bell, "Selected job" tab title, controls without action, Visit card in `DESIGN.md`, #234 and #235.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: pass
- `grep -rn "‹ Jobs" . --exclude-dir=node_modules --exclude-dir=.git` -- expected: only history lines and the "Changed 27 Nov" notes

**Manual checks (if no CLI):**
- Open a Job in the browser at 360 px: **←**, "Selected job", **…** on Active and Canceled, nothing on the right for Completed, no bell.
