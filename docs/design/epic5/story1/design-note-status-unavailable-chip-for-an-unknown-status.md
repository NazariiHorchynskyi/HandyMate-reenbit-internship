# Design Note: Status unavailable chip for an unknown status
**Task:** [Show a neutral "Status unavailable" chip for an unknown Estimate, Invoice or Job status](https://github.com/Reenbit/camp-2026-mmartsinko/pull/491#discussion_r4844458597) (follow-up of the review of 5.1-T2, Story 5.1: "Invoice created automatically when the Estimate is approved")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-09

## 1. What this touches
**Client only.** The three status registries (`estimateStatusLook`, `invoiceStatusLook`, `jobStatusLook`) throw `Unknown … status` for a value they do not know. They are called from a `computed`, so one unknown status makes the **whole Job screen fail to render**. This happens when an older cached client (the service worker serves it until the Provider taps Reload or reopens the app) meets a status that a newer server added. The task replaces the throw with a neutral grey chip with the text **"Status unavailable"** (BA decision; not the raw word, not "Unknown").

Where the registries are called: `JobCard` (the Job screen), `EstimatePart` and `InvoicePart` (the Job screen), and `EstimatePage` (the Estimate screen). `JobRow` (the Jobs list) calls `jobStatusLook` only for Completed and Canceled, so an unknown Job status never reaches the throw there; the Jobs list needs no change.

**Not in scope:** any message or banner asking the Provider to update the app (decided not to add it; the existing "A new version is ready." banner stays as it is); server changes; new statuses; the words and colours of the known statuses; showing an unknown Job status in the Jobs list (see section 7).

## 2. Data flow
1. The server sends a status the client does not know, for example `PartiallyPaid` in `InvoiceSummaryResponse.status`.
2. The component calls the registry function (`invoiceStatusLook(status)`) inside its `computed`.
3. The registry finds no entry (`Object.hasOwn`, so a name every object has, such as `toString`, is also unknown) and returns the shared fallback look `{ word: 'Status unavailable', family: 'neutral' }` instead of throwing.
4. The chip shows "Status unavailable" in the neutral family; the row's accessible name ends with the same words ("Invoice I-0001, Created 12/08/2026, $282.43, Status unavailable"). The rest of the screen works as usual.

Known statuses take the same path as today and return their own look.

## 3. Alternatives

### A. Where the fallback lives
#### Option A: one shared constant, used by the three registries
- **Pros:**
  - The word is written once, so the three registries cannot drift apart.
  - `shared/ui/status-chip/` already owns `StatusFamily`; the registries already import from it.
- **Cons:**
  - A small addition to a shared UI file.

#### Option B: each registry has its own fallback
- **Pros:**
  - Nothing new is shared.
- **Cons:**
  - The same word is written three times; a later change to the text needs three edits.

### B. What the registry function returns for an unknown value
#### Option A: the fallback look, with the same signature
- **Pros:**
  - No caller changes; `JobCard`, `EstimatePart`, `InvoicePart` and `EstimatePage` keep working as they are.
  - The function stays pure, with no state.
- **Cons:**
  - A caller cannot tell a real status from the fallback (nothing needs to today).

#### Option B: return `undefined` and let each caller handle it
- **Pros:**
  - The caller decides what to show.
- **Cons:**
  - Four callers change, each with its own `@if` or `??`; the same fallback is written four times.

### C. Logging the unknown value
#### Option A: no log
- **Pros:**
  - The registries stay pure; a `computed` can run many times, so a log would repeat.
  - The project has no log collection to read it.
- **Cons:**
  - A developer does not see that a status is missing from the client.

#### Option B: `console.warn` with the value
- **Pros:**
  - A developer who opens the console sees which value is missing.
- **Cons:**
  - Repeated lines; nobody reads a Provider's console in production.

### D. The row at 360 px
The longer text makes the Invoice (and Estimate) row tighter. On a 360 px phone the number "Invoice I-0001" wraps to two lines and the date to two lines (the BA saw this on the mockup).

#### Option A: accept the wrap
- **Pros:**
  - No CSS change; the row stays readable and the Total, chip and › are in place.
  - It is a rare, short-lived state (until the Provider updates the app).
  - At large text the row already stacks (`document-row` container query).
- **Cons:**
  - The row looks less tidy than with a known status.

#### Option B: change the row for this case (for example stack the Total and the chip under the number)
- **Pros:**
  - The number stays on one line.
- **Cons:**
  - The row needs to know the status is unknown, so the shared row mixin or the two parts get a new state and new tests, for a state that is rare.

## 4. Chosen approach and why
1. **Decision A: Option A (one shared constant).**  
   **Reason:** One word, one place. The constant is `UNKNOWN_STATUS_LOOK` in `shared/ui/status-chip/status-chip.ts`, next to `StatusFamily`; the three registries import it.

2. **Decision B: Option A (the fallback look, same signature).**  
   **Reason:** No caller changes and no new branches in four components. The doc comments of the three functions change from "throws" to "returns the fallback".

3. **Decision C: Option A (no log).**  
   **Reason:** Pure functions inside a `computed`, and nobody reads the log. A missing status is found when the new status is added to the client, as it is today.

4. **Decision D: Option A (accept the wrap).**  
   **Reason:** The state is rare and short, the content stays readable, and the BA saw the mockup with this wrap. The 360 px and large-text layouts are checked by hand (section 5).

## 5. Risks and impact
1. **Existing tests that pin the throw:** two registry specs (`invoice-statuses.spec.ts` and `job-statuses.spec.ts`) expect `toThrow`. They change to expect the fallback, and keep the cases `pending` (another case), `''` and `toString`. The Estimate registry has no spec today, so one is added (`estimate-statuses.spec.ts`: the four known looks and the fallback).
2. **A real status silently shown as "Status unavailable":** a typo in a registry key, or a status added on the server and not on the client, now shows a grey chip instead of an error. The registry specs still check that every enum value has its own look, so a missing enum value is caught when the client is regenerated.
3. **Logic that depends on a status:** the Job screen and the Estimate screen branch on a known status (the Estimate footer's `switch`, the Job menu). For an unknown value those branches take their default. This task only guarantees that the screen opens and the chip shows; it does not define what an unknown status can do.
4. **Layout at 360 px and at large text:** see decision D; check the Invoice and Estimate rows with the fallback at 360 px and at 150% text.
5. **Accessibility:** the chip word is the accessible name, so "Status unavailable" is read out; colour is never the only signal (the chip always has its word).
6. **No effect on the server, API contract, security or deployment.**

## 6. Technologies
- Angular – 22.2.4 (standalone components, signals, `computed`).
- TypeScript – 6.0.3.
- Vitest – 5.0.5 with jsdom 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** None for this task.
- **Acceptance criteria:** None.
- **Testing:** How can QA see an unknown status by hand? The server sends only known statuses, so it needs a mocked response (for example the browser tools' network override). The developer will describe the manual check in the PR.
- **Future considerations:** A Job with an unknown **Job** status shows in no tab of the Jobs list (the tabs filter by Active, Completed and Canceled). Should it show somewhere? A separate task, if the BA wants it.

## 8. Estimate
1 hour.

- `UNKNOWN_STATUS_LOOK`, the three registries and their specs - 0.5 hour;
- component tests, manual check at 360 px, `npm run check`, docs - 0.5 hour.
