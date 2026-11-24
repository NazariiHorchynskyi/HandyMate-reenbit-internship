# Design Note: 3.1-T2a. Design: Add job button and New Job form
**Task:** [3.1-T2a Design: Add job button and New Job form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/213) (Story 3.1: "Add Job and New Job Form")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-24

## 1. What this touches
**Design only.** Whole-screen 360 px layouts of the **Add job** button on the Jobs screen (still the placeholder) and of the New Job form, drawn before the tests (3.1-T2b) and the build (3.1-T2c). Ten states, one PNG each, saved in `layouts/new-job/` after approval: `jobs_add_job`, `jobs_add_job_pressed`, `new_job_empty`, `new_job_filled`, `new_job_no_phone`, `new_job_five_visits`, `new_job_errors`, `new_job_discard`, `new_job_save_error`, `job_created`. No code or API changes. Not in scope: Choose customer (3.2), the Visits sheets (3.3), the full Job screen (3.4), the Jobs list (3.7).

## 2. Data flow
1. The Provider taps **Add job** in the sticky action bar of the Jobs screen; the New Job form opens as a full screen.
2. They choose a Customer, type the Job description and add up to 5 Visits; the Address is pre-filled on the first Customer choice.
3. **Save** is always active. With a required part missing, a message appears under each one and the focus goes to the first.
4. With everything filled in, Save creates the Job and opens the Job screen, with no success notification.
5. ✕ asks "Discard changes?" on a changed form and closes at once on an unchanged one; both return to Jobs.
6. With no signal the form keeps everything and shows "Couldn't save…" with **Try again**.

## 3. Alternatives
### Where Add job sits
- **A: sticky action bar.** Pros: as New customer and Add new item; always visible while the list scrolls. Cons: takes about 80 px.
- **B: top of the Jobs screen.** Pros: more room. Cons: scrolls away; against DESIGN.md.

### Form: screen or sheet
- **A: full screen.** Pros: four parts and up to 5 Visits are too long for a sheet; sheets never open on top of sheets (Add visit, New customer). Cons: needs its own header and a hidden tab bar.
- **B: bottom sheet.** Pros: as the item and Customer forms. Cons: Add visit would open over it.

### Tab bar while the form is open
- **A: hidden.** Pros: as the item and Customer forms; more room above the keyboard. Cons: the shell needs a way to hide it for one route.
- **B: shown, Jobs active.** Pros: as the full screens in the shell. Cons: a tab tap skips the Discard question; tab bar and Save take about 136 px.

### Header
- **A: title left, ✕ right, no Back and no bell.** Pros: as the sheet header; ✕ is the only way out. Cons: differs from shell screens.
- **B: ← Back and ✕.** Pros: familiar. Cons: two ways out; Back must ask too.

### Job description field
- **A: grows and wraps, Enter blocked.** Pros: all 100 characters visible. Cons: taller.
- **B: one-line input.** Pros: a normal input. Cons: about 30 characters fit; the rest is hidden.

### Long Customer name and email
- **A: wrap.** Pros: nothing cut, as My Items names. Cons: taller row.
- **B: cut with "…".** Pros: even rows. Cons: hides the end of the email.

## 4. Chosen approach and why
1. **Add job: A.** **Reason:** consistent with the other lists; label "Add job", no "+", filled blue; tab bar shows Jobs, Customers, More with Jobs active.
2. **Form: A, full screen.** **Reason:** too long for a sheet, and sheets must not stack.
3. **Tab bar: A, hidden.** **Reason:** the same as the forms the Provider already knows.
4. **Header: A.** **Reason:** the same as the sheet header; the Discard question cannot be skipped.
5. **Job description: A.** **Reason:** the text never shrinks to fit.
6. **Customer row: A, wrap.** **Reason:** name in bold, email in gray, phone (two lines without a phone).
7. **As in the existing forms.** **Reason:** one look for the Provider:
   - Save: one full-width button in the sticky bar, with a spinner while saving.
   - Errors: shared field error under the Customer row and the Visits part; focus on the Customer row.
   - Save failure: shared danger banner with **Try again** at the top of the form.
   - Discard: shared dialog, **Keep editing** (blue, top) and **Discard** (white, red); the old item_discard layout has them the other way round, the code is followed.
8. **`job_created`:** minimal: "‹ Jobs", title "Job", description, Customer, Address, Visits, Active chip.

## 5. Risks and impact
1. **Hidden tab bar:** only a sheet or a page outside the shell hides it today; 3.1-T2c needs a way for one route.
2. **Header:** ✕ is a new header variant (the action is a text button now); browser Back must ask the same question.
3. **Keyboard:** check Save above the keyboard at 360 px and 200% zoom.
4. **Wrapping field:** block Enter and remove pasted line breaks, as in the item name.
5. **Texts:** the messages are proposals until agreed.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360×800) – current release.
- System font stack from DESIGN.md; PNG export for `layouts/`.

## 7. Questions for the BA/QA intern
- **Requirements:** texts under Customer, Job description and Visits (proposed: "Choose a customer.", "Add a job description.", "Add at least one visit.").
- **Requirements:** keep "Start with your first Estimate." on the Jobs placeholder, though a Job comes first?
- **Acceptance criteria:** which parts the minimal Job screen shows.

## 8. Estimate
1.5 Hours.

- Jobs screen and the empty and filled forms – 45 min;
- other states – 30 min;
- export and review – 15 min.
