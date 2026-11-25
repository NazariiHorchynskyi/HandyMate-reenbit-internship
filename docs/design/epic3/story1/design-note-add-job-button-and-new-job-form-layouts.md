# Design Note: 3.1-T2a. Design: Add job button and New Job form
**Task:** [3.1-T2a Design: Add job button and New Job form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/213) (Story 3.1: "Add Job and New Job Form")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-24

## 1. What this touches
**Design only.** Whole-screen 360 px layouts of the **Add job** item in the bottom bar (on the Jobs screen, still the placeholder, and on every screen with the bar) and of the New Job form, drawn before the tests (3.1-T2b) and the build (3.1-T2c). Eleven states, one PNG each, saved in `layouts/new-job/`: `jobs_add_job`, `jobs_add_job_pressed`, `new_job_empty`, `new_job_filled`, `new_job_no_phone`, `new_job_five_visits`, `new_job_errors`, `new_job_description_too_long` (added), `new_job_discard`, `new_job_save_error`, `job_created`. Sources are in `docs/design/epic3/story1/new-job/project/`. No code or API changes. Not in scope: Choose customer (3.2), the Visits sheets (3.3), the full Job screen (3.4), the Jobs list (3.7).

## 2. Data flow
1. The Provider taps **Add job** in the middle of the bottom bar; the New Job form slides up as a bottom sheet over the dimmed Jobs screen.
2. They choose a Customer, type the Job description and add up to 5 Visits; the Address is pre-filled on the first Customer choice.
3. **Save** is always active. With a required part missing, a message appears under each one and the focus goes to the first. Typing is never cut off: a Job description over 100 characters shows "Use up to 100 characters." under it on Save.
4. With everything filled in, Save creates the Job and opens the Job screen, with no success notification.
5. ✕ and Cancel ask "Discard changes?" on a changed form and close at once on an unchanged one; both return to Jobs.
6. With no signal the form keeps everything and shows "Couldn't save…" with **Try again**.

## 3. Alternatives
### Where Add job sits
- **A: blue pill in the middle of the bottom bar.** Pros: on every screen with the bar; the only way to create a Job is always one tap away (the 24 Nov stories document and the MVP scope). Cons: a fourth item in the bar; the look is open (OQ-62).
- **B: sticky action bar of the Jobs screen.** Pros: as New customer and Add new item. Cons: only on Jobs; takes about 80 px; the first version of these layouts.

### Form: sheet or screen
- **A: bottom sheet.** Pros: as the item and Customer forms ("Add and Edit forms open as a bottom sheet with ✕ and a Save footer"); it covers the tab bar. Cons: long (four parts, up to 5 Visits), so it scrolls; Add visit and New customer are sheets, and sheets never open on top of sheets.
- **B: full screen.** Pros: room for a long form; Choose customer can be a screen with "‹ New Job". Cons: the only create form that is not a sheet; needs a hidden tab bar and a new header.

### Footer of the sheet
- **A: Cancel and Save**, as the item and Customer forms. Pros: one look. Cons: Story 3.1 names only Save.
- **B: Save only.** Pros: as the story. Cons: differs from the other sheets.

### Job description and Address fields
- **A: grow and wrap, Enter blocked.** Pros: all 100 characters visible. Cons: taller.
- **B: one-line input.** Pros: a normal input. Cons: about 30 characters fit.

### Long Customer name and email
- **A: wrap.** Pros: nothing cut. Cons: taller row. **B: cut with "…".** Pros: even rows. Cons: hides the end of the email.

## 4. Chosen approach and why
1. **Add job: A, changed on 25 Nov** (first drawn as B). **Reason:** the developer chose the 24 Nov stories document. The bar shows Jobs, **Add job**, Customers, More; Add job is a filled blue pill (84 × 52 px, darker when pressed) with a plus icon above the label "Add job", so, like every item of the bar, it has an icon and a word. Jobs stays active. The Jobs screen has no button of its own. Redrawn: `jobs_add_job`, `jobs_add_job_pressed` and `job_created` (its bar); the other states show the bar only under the sheet, so their pixels are unchanged.
2. **Form: A, bottom sheet.** **Reason:** consistent with the forms the Provider knows; the sheet covers the tab bar and has the title, ✕ and the sticky footer.
3. **Footer: A, Cancel and Save.** **Reason:** the same as the item and Customer forms.
4. **Fields: A, wrap.** **Reason:** the text never shrinks to fit. The Customer row shows the name in bold, the email in gray and the phone (two lines without a phone).
5. **As in the existing forms.** **Reason:** one look for the Provider:
   - Errors: shared field error under the Customer row and the Visits part; focus on the Customer row.
   - Saving: a spinner in Save, as in the item form (no separate layout).
   - Save failure: shared danger banner with **Try again** at the top of the form.
   - Discard: shared dialog, **Keep editing** (blue, top) and **Discard** (white, red).
6. **`job_created`:** minimal; ← Back and the bell as the shell header shows today; the Job description, "Created" date and Active chip, the Customer (name, phone, email), the Address and the Visits with Add visit.

## 5. Risks and impact
1. **Sheets on a sheet:** Add visit (3.3) and New customer (3.2) are sheets and would open on top of this one, against EXPERIENCE.md; Choose customer is described as a screen with "‹ New Job". These tasks need a decision.
2. **Long sheet:** with 5 Visits and a long Customer the body scrolls; the artboards are taller than 800 px so nothing is cut.
3. **Keyboard:** check the footer above the keyboard at 360 px and 200% zoom.
4. **Wrapping field:** block Enter and remove pasted line breaks; the field has no length stop, so over 100 characters shows the "too long" error on Save (the rule of bug #197).
5. **Texts:** the messages are proposals until agreed.

## 6. Technologies
- Plain HTML artboards, 360 px wide and 800–1330 px high (as tall as the content), rendered to PNG with headless Edge.
- System font stack from DESIGN.md; PNG export for `layouts/`.

## 7. Questions for the BA/QA intern
- **Requirements:** texts under Customer, Job description and Visits (proposed: "Choose a customer.", "Add a Job description.", "Add at least one visit.", and "Use up to 100 characters." as for Notes).
- **Requirements:** is a Visit required to save a Job? Story 3.1 says at least one, but FR24 and the mismatches document question it.
- **Requirements:** where Add job lives, the Jobs screen or the middle of the bottom bar (docs and the story differ).
- **Acceptance criteria:** how Choose customer and the Visits sheets open from a sheet (see Risks, point 1); Cancel next to Save.

## 8. Estimate
1.5 Hours.

- Jobs screen and the empty and filled forms – 45 min;
- other states – 30 min;
- export and review – 15 min.
