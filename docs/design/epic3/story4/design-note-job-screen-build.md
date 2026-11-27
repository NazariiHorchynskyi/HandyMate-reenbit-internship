# Design Note: 3.4-T1c. Build the Job screen
**Task:** [3.4-T1c Build the Job screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/232) (Story 3.4: "The Job screen")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-27

## 1. What this touches
**Client only.** Builds `/jobs/:id` so the 3.4-T1b tests pass: `JobPage`, `JobCard`, `JobCustomerPart`, `JobService.get` (`JobsClient.getJob`), the loading, error and not found states and **…** in the header. The Visits part is the existing `VisitsPart`.

**Change first (BA decision, 27 Nov, variant В).** The header is the Customer card's: **←**, the title **"Selected job"**, **…** on the right. The task and the 3.4-T1a layouts have "‹ Jobs", "Job" and **…**. The description stays in the Job card. So before the build:
- the Job screen layouts (8) and the Job status layouts (8, 3.5-T2a) get the new header (HTML and PNG);
- the header tests of `job-page.spec.ts` and `screen-header.spec.ts` change;
- `ScreenHeaderService` loses the stub `back`, keeps `menu` (now drawn) and gets a value to hide the bell.

**Not in this task:** Estimate, Invoice, Expenses, Profit; the **…** menu and the shared status chip (3.5-T2c, 3.6); saving Visits and the Visit sheets (3.3-T3); the Jobs list (3.7); the desktop layout.

## 2. Data flow
1. The router opens `/jobs/:id` (after Save of the New Job form, later from the list).
2. The header shows **←** and "Selected job" (the route `title`, also the browser tab) at once, no bell. `JobPage` calls `JobService.get(id)`; a skeleton shows after 300 ms.
3. Loaded: **…** goes to the header unless the Job is Completed; the page shows the Job card (description, "Created MM/DD/YYYY", status word), Customer (name, first phone as `tel:`, email, the Job's address) and Visits. Completed and Canceled Visits are read only.
4. Failure: "Couldn't load. Check your signal and try again." with **Try again**; a `404` shows "This job no longer exists." with "Back to jobs".
5. **←** uses the history, or goes to the Jobs tab when opened directly (`AppHistoryService`, as the Customer card). Where there is no **…** the right side is empty.
6. On leaving, the page clears what it gave the header.

## 3. Alternatives

### A. Header
- **A1: "‹ Jobs", "Job", …** (T1a layouts). Pros: already in stubs and tests. Cons: a second header look; a worded back in the shell.
- **A2: ←, "Selected job", …** (variant В). Pros: the Customer header; a short title never meets a long description. Cons: the description is only in the card; layouts, tests and documents change.
- **A3: ← and the description as the title** (variant Б). Pros: description always visible. Cons: a long one is cut or takes two lines.

### B. Where **←** goes
- **B1: the history, or the Jobs tab.** Pros: existing `AppHistoryService.back`; after Save the Provider returns to where Add job was tapped. Cons: not always the list.
- **B2: always `/jobs`.** Pros: predictable. Cons: a second kind of back in the shell.

### C. Right side without **…**
- **C1: the bell** (what the shell does now). Pros: no shell change; Story 1.6. Cons: four layouts change.
- **C2: empty.** Pros: as the T1a and 3.5-T2a layouts. Cons: the Job page must hide the bell; the only screen without it.

### D. Title text
- **D1: route `title` "Selected job".** Pros: header and tab agree; no override. Cons: the tab no longer says "Job".
- **D2: route `title` "Job", the page overrides the header.** Pros: tab keeps "Job". Cons: two texts; set and clear.

### E. **Add visit**, Visit cards and **…** before 3.3-T3, 3.5-T2c, 3.6
- **E1: shown, not connected.** Pros: matches layouts and tests. Cons: they do nothing until those tasks.
- **E2: hidden until then.** Pros: nothing that does nothing. Cons: T1b tests fail; screen differs from layouts.

## 4. Chosen approach and why
1. **A2** (BA decision). **Reason:** the same header as the Customer card; the description stays in the card.
2. **B1.** **Reason:** how the Customer card works; no second back. The test "always `/jobs`" becomes "returns to the screen it was opened from, or the Jobs tab".
3. **C2** (developer, 27 Nov). **Reason:** the layouts already have an empty right side, so only the left side changes. `ScreenHeaderService` gets a `bell` value (on by default) that the Job page turns off and clears.
4. **D1.** **Reason:** one text for the header and the tab.
5. **E1.** **Reason:** 3.3-T3 depends on this task and connects **Add visit** and the cards; 3.5-T2c and 3.6 connect **…**. The T1b tests expect them on screen.
6. **Order:** layouts, then tests, then documents (`epics.md`, PRD FR-23, EXPERIENCE.md, `client.md`, `back-header.ts` comment, GitHub #208, #229, #230, #232, 3.5-T2a), then code.
7. **Visit card:** the one in the code and the layouts (date and window in bold, Purpose in grey, ›) is final. `DESIGN.md` and `EXPERIENCE.md` (25 Nov) still describe another one; left for the BA.

## 5. Risks and impact
1. **Wide change:** 16 layouts, two specs and about ten documents for one header; a missed "‹ Jobs" stays behind. Check with `grep "‹ Jobs"`.
2. **Shared header:** `ScreenHeader` serves every screen; the default header and the bell must come back when the Job screen is left (existing test "as before").
3. **No bell on one screen,** although Story 1.6 puts it on every Provider screen.
4. **Controls that do nothing (E1):** the branch must not be released before 3.3-T3, 3.5-T2c and 3.6.
5. **Back after Save:** **←** returns to where Add job was tapped, not the list.
6. **jsdom** does not test colours, line wrap or 200% text: manual check. The status chip is a plain styled word until 3.5-T2c.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2 (`rxResource`, shared `ScreenState`).
- NSwag-generated client (`JobsClient.getJob`) – 14.7.1.
- Vitest – 5.0.5, jsdom – 30.1.3.
- HTML artboards, 360 px; Chrome headless for the PNG export.

## 7. Questions for the BA/QA intern
- **Requirements:** **←** uses the history, not always the Jobs list (EXPERIENCE.md says "‹ Jobs" always opens the list): confirm.
- **Requirements:** the Job screen has no bell (Story 1.6 puts it on every Provider screen): confirm.
- **Requirements:** header and browser title are both "Selected job": confirm.
- **Acceptance criteria:** **Add visit**, Visit cards and **…** do nothing until 3.3-T3, 3.5-T2c and 3.6: confirm.
- **Requirements:** does Home (3.8) keep the other Visit card, and will the BA update `DESIGN.md` and `EXPERIENCE.md`?
- **Requirements:** #234 and #235 (empty Estimate–Profit parts) are closed: dropped or moved to Epics 4–6?
- **Acceptance criteria:** no payment or cancel date on the screen, and nothing extra for a Customer archived later: confirm.

## 8. Estimate
1 Hour.

- header change (layouts, tests, documents) – 25 min;
- header service, page, states and parts – 25 min;
- checks and fixes – 10 min.
