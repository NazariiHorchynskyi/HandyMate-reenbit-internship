# Design Note: 3.5-T2a. Design: Job status chips, Cancel Job and Move to Active
**Task:** [3.5-T2a Design: Job status chips, Cancel Job and Move to Active](https://github.com/Reenbit/camp-2026-mmartsinko/issues/238) (Story 3.5: "Job statuses: Active, Completed, Canceled")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-27

**Changed 27 Nov (3.4-T1c, BA decision, variant В):** the header of the eight layouts is now **←**, "Selected job" and **…** (empty on the right on Completed). "‹ Jobs" below is the history of 3.5-T2a. See `design-note-job-screen-build.md` of Story 3.4.

## 1. What this touches
**Design only.** Whole-screen 360 px layouts of the Job screen in each status, of the … menu, of the "Cancel this job?" dialog and of the two failures, drawn before the tests (3.5-T2b) and the build (3.5-T2c). Eight states in `layouts/job-status/`: `job_active`, `job_active_menu`, `job_cancel_confirm`, `job_canceled`, `job_canceled_menu`, `job_completed`, `job_status_save_error`, `job_status_conflict`. Sources: plain HTML artboards in `docs/design/epic3/story5/job-status/project/`. No code or API changes.

The screens are drawn on the Job screen of 3.4-T1a ([#229](https://github.com/Reenbit/camp-2026-mmartsinko/issues/229), PR #297): the same header, Job card, Customer and Visits, and no Estimate, Invoice, Expenses or Profit parts. The menu sheet and the dialog are the ones of My Items (2.4-T4c, 2.4-T7).

**Not in scope:** Edit job and Delete job (3.6, only room is left in the menu), the Jobs list and its tabs (3.7), the Estimate and Invoice parts and their chips.

## 2. Data flow
1. An Active Job shows the light blue Active chip right of "Created MM/DD/YYYY" and **…** in the header.
2. **…** opens a sheet over the dimmed screen: the Job description, **Cancel job**, **Back to job**.
3. **Cancel job** opens "Cancel this job?" with "Its estimate and invoice will be canceled too.". **Keep job** closes it with nothing changed. **Cancel job** makes the Job Canceled at once: the same screen shows the red chip, no banner, and no notification.
4. A Canceled Job has **…**; its sheet has **Move to Active** and **Back to job**. **Move to Active** makes the Job Active at once, with no confirmation.
5. A Completed Job (its Invoice was paid) shows the green chip and has no **…**. Visits of a Completed or Canceled Job are view only, with no **Add visit**.
6. With no signal the Job screen shows the danger banner "Couldn't save. Check your signal and try again." with **Try again**; if another device changed the Job first, the warning banner "This was changed on another device. Reload to see the latest." with **Reload**.

Sample data: Active states use the Job of 3.4 (a 100-character description, a long Customer name, 3 Visits); Canceled and Completed use a shorter Job with 3 past Visits.

## 3. Alternatives

### A. The look of Move to Active
- **Option A1: blue, filled.** Pros: the one forward action of the menu, as Edit on My Items; next to the outlined **Back to job** it is clear which button does what. Cons: one tap with no confirmation.
- **Option A2: outlined, like Back to job.** Pros: less likely to be tapped by chance. Cons: two equal outlined buttons; the menu has no main action.

### B. Where the Provider is after Cancel job or Move to Active
- **Option B1: on the same Job screen, the chip changes.** Pros: the Provider sees the result and, after a mistake, the way back (**…**). Cons: the Job is no longer in the list the Provider came from.
- **Option B2: back to the Jobs list.** Pros: the Job is gone from the Active tab at once. Cons: after a mistake the Provider must find the Job in the Canceled tab.

### C. Where the failures appear
- **Option C1: a banner at the top of the Job screen, as on My Items.** Pros: the shared banners exist; the screen stays usable. Cons: the screen scrolls to the top on a failure.
- **Option C2: a toast.** Pros: short. Cons: disappears before an older Provider has read it.

## 4. Chosen approach and why
1. **Base:** the Job screen of 3.4-T1a, as the task says. Screens without a sheet are as tall as the content; sheet and dialog screens are 360×800, scrolled to the top.
2. **Chips:** a pill with the word, 16/600; Active light blue, Completed green, Canceled red. **Reason:** the story and DESIGN.md; the colour is never the only signal.
3. **Menu of an Active Job:** handle, the Job description as the title (wraps up to 3 lines), **Cancel job** (white, red text and border), **Back to job** (outlined); buttons 52 px, 12 px apart, as My Items. The sheet grows upward, so **Edit** (blue), **Delete job** and the other buttons of 3.6 are added above in the order of DESIGN.md without moving these two. No placeholders are drawn.
4. **A: Option A1, Move to Active is blue.** **Reason:** the one forward action; the missing confirmation is a rule of the story.
5. **Dialog:** the confirm dialog of 2.4-T7: **Keep job** blue on top, **Cancel job** white with red text and border below.
6. **B: Option B1, the same screen.** The Canceled screen is `job_canceled`; the Job moves to the Canceled tab of the list behind it (3.7). **Reason:** the story shows no notification, so the screen itself must show the result.
7. **Canceled and Completed:** the same Job screen with the chip changed; Visit cards keep ›, a tap opens the view-only sheet of 3.3; no **Add visit**. Canceled has **…**, Completed has none.
8. **C: Option C1, banners at the top.** Danger banner with **Try again**, warning banner with **Reload**, both as on My Items; the Job keeps its old status and chip. **Try again** repeats the last action (Cancel job or Move to Active); **Reload** loads the Job again.
9. **Differences, recorded here:**
   - **From the client's screens:** no **…** on Completed (the story and DESIGN.md say so); Estimate, Invoice, Expenses and Profit are not drawn. The Visit card is the same as theirs.
   - **From the first version of these layouts:** the Job screen of 3.4-T1a replaced the client's full screen; the Visit card of the client's screens (the date and time window in bold, the purpose in grey below, ›); Visit rows keep ›; **Add job** has no "+".

## 5. Risks and impact
1. **"Its estimate and invoice will be canceled too"** is only in the dialog: the Estimate and Invoice parts are not on the screen yet (4.2, 5.2), so their Canceled chips are not shown here.
2. **Move to Active without confirmation:** one tap returns the Estimate and Invoice to Draft and drops the Customer's earlier approval. The tests (3.5-T2b) must pin it.
3. **Long Job description in the sheet:** up to 100 characters, the title wraps to 3 lines and the sheet grows; the build checks 200% text size.
4. **Header buttons:** "‹ Jobs" and **…** keep a 48 px target at 360 px and large text.
5. **Statuses in one place:** the story asks for the statuses and their colours to be defined once; the layouts use one chip shape.

## 6. Technologies
- Plain HTML artboards, 360 px wide; Google Chrome headless for the PNG export (`--force-device-scale-factor=1`), as in 3.2-T2a.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** after Cancel job or Move to Active, does the Provider stay on the Job screen (proposed) or go back to the Jobs list?
- **Testing:** does **Try again** after a failed cancel repeat it without asking again? Proposed: yes.

## 8. Estimate
1 Hour.

- design note – 15 min;
- the eight states on the 3.4 base – 30 min;
- PNG export and review – 15 min.
