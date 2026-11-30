# Design Note: 3.4-T1a. Design: Job screen
**Task:** [3.4-T1a Design: Job screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/229) (Story 3.4: "The Job screen")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-27

**Changed 27 Nov (3.4-T1c, BA decision, variant В):** the header of the eight layouts is now **←**, "Selected job" and **…** (empty on the right where there was no **…**), as on the Customer card, instead of "‹ Jobs", "Job" and **…**. Sections 4 and 5 below are the history of 3.4-T1a. See `design-note-job-screen-build.md`.

## 1. What this touches
**Design only.** Whole-screen 360 px layouts of the Job screen (Job card, Customer, Visits), drawn before the tests (3.4-T1b) and the build (3.4-T1c). Eight states in `layouts/job/`: `job_new`, `job_no_phone_no_address`, `job_five_visits`, `job_canceled`, `job_completed`, `job_loading`, `job_error`, `job_not_found`. Sources: plain HTML artboards in `docs/design/epic3/story4/job-screen/project/`. No code or API changes.

**Not in scope:** Estimate, Invoice, Expenses and Profit (4.2, 5.2, 6.1, 6.2), the … menu and status failures (3.5-T2a), Edit and Delete job (3.6), the Visit sheets (3.3-T2a), the Jobs list (3.7).

## 2. Data flow
1. The Provider saves the New Job form or taps a Job in the list; the screen loads the Job (skeleton, no **…**).
2. It shows the Job card (description in bold, a line, "Created MM/DD/YYYY", status chip), Customer (name, the first (default) phone, email, the Job's address) and Visits (cards earliest first, **Add visit**, hidden at 5).
3. A tap on the phone calls; the name, email and address are plain text.
4. Canceled: red chip, **…**, no **Add visit**. Completed: green chip, no **…**, no **Add visit**. Their Visits are view only.
5. Load error: banner "Couldn't load. Check your signal and try again." with **Try again**. Missing or foreign Job: "This job no longer exists." with "Back to jobs".

Sample data: a 100-character description, a long Customer name and email, 5 Visits with one in the past (today is Wed, 11/25/2026).

## 3. Alternatives

### A. Customer's name, address and email
- **Option A1: plain text, nothing opens.** Pros: as the story and the client's screens; no extra rules. Cons: the Provider opens the Customer card or a map by hand.
- **Option A2: the name opens the Customer card, the address opens maps.** Pros: shortcuts. Cons: not in the story; needs rules (archived Customer, bad address, way back).

### B. Not found
- **Option B1: as on the Customer card: grey message, then the blue link "Back to jobs".** Pros: the same look and code pattern. Cons: plain.
- **Option B2: centered icon and a filled button.** Pros: easier to notice. Cons: a second look for one state.

### C. Visit card
- **Option C1: the card of 25 Nov (day, start and end on the left, line, purpose, ›).** Pros: one card on Home, the Job screen and the New Job form (`epics.md` and DESIGN.md, commit `3cd4ecd`). Cons: differs from the client's screens and from the text of Story 3.3 on GitHub.
- **Option C2: the card of 24 Nov and of the client's screens ("11/23/2026, 8:00 AM–12:00 PM" in bold, the purpose in grey below, ›).** Pros: what the client saw; what Story 3.3 and 3.3-T2a on GitHub describe. Cons: differs from `epics.md` and DESIGN.md of 25 Nov and from the 3.3-T2a layouts.

### D. **…** while there is no Job
- **Option D1: hidden in loading, error and not found.** Pros: the menu depends on the status. Cons: the header changes on load.
- **Option D2: shown but disabled.** Pros: a stable header. Cons: a control that can't be enabled.

## 4. Chosen approach and why
1. **Header:** "‹ Jobs", the title "Job", **…** (48 px, name "More actions"); bottom bar with Jobs active and **Add job** as a word-only pill, no "+" (developer's decision, 27 Nov). **Reason:** the story and EXPERIENCE.md.
2. **Job card:** description 22 px bold, a line, "Created …" grey, the chip (Active light blue, Completed green, Canceled red, always with the word).
3. **A: Option A1.** Name bold, the phone shown is the first (default) one, in blue with a small phone icon; email and address plain, each on its own line and wrapped; a missing phone or address leaves no line. **Reason:** the BA documents; no links (developer's decision, 27 Nov).
4. **C: Option C2.** The date and the time window in bold (a long one wraps after the comma, never inside the time), the purpose in grey below, ›; the same card for upcoming and past Visits; › stays on Completed and Canceled (a tap opens the view-only sheet of 3.3). **Reason:** the client's screens and Story 3.3 on GitHub (developer's decision, 27 Nov).
5. **Loading:** skeleton blocks in the shape of the three parts. **Error:** the shared danger banner. **B: Option B1** for not found. **D: Option D1.** **Reason:** the app's shared patterns.
6. **Differences, recorded here:**
   - **From the client's screens:** no **…** on Completed; no Home in the bar (Story 3.8); the parts below Visits are not drawn.
   - **From `epics.md` and DESIGN.md (BA, 25 Nov) and the 3.3-T2a layouts:** the Visit card (C2).
   - **From `job_created` and `job_visits`:** "‹ Jobs" and **…** instead of the arrow and the bell; no "+" on **Add job**.
   - **From EXPERIENCE.md:** the empty states of Estimate–Profit are "built now with Epic 3", but the task says not to draw them.

## 5. Risks and impact
1. **Two Visit cards in the documents:** `epics.md` and DESIGN.md (25 Nov) describe the card with the day, start and end on the left; Story 3.3 on GitHub (#207, #225), the client's screens and these layouts show the card of 24 Nov. The tests and the build must use one card on all screens.
2. **Long values:** a 100-character description wraps to 4 lines; with 5 Visits the screen is 1100 px tall and scrolls; the build checks 200% text.
3. **Add job without "+"** differs from the 3.1 layouts; one look must be used everywhere.
4. **Parts added later** below Visits change the length of the screen.
5. **Not found** is the same for another Provider's Job (NFR8).

## 6. Technologies
- Plain HTML artboards, 360 px wide; Google Chrome headless for the PNG export (`--force-device-scale-factor=1`), as in 3.2-T2a.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
- **Requirements:** a Customer archived after the Job was created: show anything on the Job screen? Proposed: nothing.
- **Requirements:** which Visit card is final: the date and time window in bold with the purpose below (Story 3.3 on GitHub, the client's screens, these layouts) or the one with the day, start and end on the left (`epics.md`, DESIGN.md of 25 Nov, the 3.3-T2a layouts)? The documents and the layouts must match.

## 8. Estimate
1 Hour.

- design note – 15 min;
- base screen, Customer and Visits – 25 min;
- eight states, changes after review and PNG export – 20 min.
