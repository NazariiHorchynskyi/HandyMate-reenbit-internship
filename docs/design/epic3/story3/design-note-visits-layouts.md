# Design Note: 3.3-T2a. Design: Visits part and the Add visit and Edit visit sheets
**Task:** [3.3-T2a Design: Visits part and the Add visit and Edit visit sheets](https://github.com/Reenbit/camp-2026-mmartsinko/issues/225) (Story 3.3: "Visits on a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-25

## 1. What this touches
**Design only.** Whole-screen 360 px layouts of the Visits part (on the New Job form and on the Job screen) and of the Add visit and Edit visit sheets, for the tests and the build (3.3-T2c, T3, T4). Eighteen states, one PNG each, in `layouts/visits/`. The artboards go to a new canvas, `docs/design/epic3/story3/visits/project/`, built from copies of Andriy's New Job artboards (3.1-T2a) and my Choose customer and Item picker artboards; their files stay as they are. No code or API changes.

The card was written on 24 Nov; the BA changed Story 3.3 on 25 Nov (`3cd4ecd`, `760e18e`). Where they differ, this note follows the BA documents (4.7).

**Not in scope:** the full Job screen (3.4, #229; here only a minimal one, as Andriy's `job_created`), the Visit card on Home (3.8), Visits of a Completed or Canceled Job (3.5).

## 2. Data flow
1. **New Job form:** the Visits part lists the Visit cards, earliest first, with **Add visit** below; hidden at 5 Visits.
2. **Add visit** or a tap on a card replaces the content of the New Job sheet with the Add visit or Edit visit form (as the Item picker's Add new item form). Date is today; a tap on Date, Start time or End time opens the phone's own picker; the field shows the value as MM/DD/YYYY or 12-hour.
3. **Save** checks the four fields; on errors a message shows under each field and nothing is saved. An end time earlier than the start is the next day: the End time field and the card show "(next day)". An overlapping Visit that day shows a warning under the time fields; Save still works.
4. On the New Job form **Save** sends nothing: the New Job form comes back with everything kept and the Visit in the list. **Cancel** or ✕ go back to the form too ("Discard changes?" first after changes).
5. **Job screen:** the same form is a sheet over the Job screen; **Save** sends the Visit to the server. No signal or a change on another device shows a danger banner at the top of the sheet, with **Try again** or **Reload**, and the typed values stay.
6. A Visit dated before today opens view only: no Save, no Delete visit.

**Sample data** (today is Wed, 11/25/2026): Andriy's faucet Job and HOA Customer. Visits given out of order: Fri, Nov 27, 1:00–3:30 PM; Today, 8:00 AM–12:00 PM; Thu, Dec 31, 10:00 AM–11:30 PM (the widest window, with a 100-character Purpose); Tomorrow, 10:00 PM–1:00 AM (next day); Mon, Nov 30 for the fifth. The Job screen adds a past Visit, Mon, Nov 23.

## 3. Alternatives

### A. Where "(next day)" sits on the card
#### Option A1: a fourth line in the left column, under the end time, grey
- **Pros:**
  - It sits with the time it explains; the left column keeps its width, the Purpose keeps its room.
- **Cons:**
  - The card is one line taller.
#### Option A2: on the end time's line, "–1:00 AM (next day)"
- **Cons:**
  - Doesn't fit the left column at 360 px (about 96 px): it would wrap anyway or widen the column for every card.
#### Option A3: under the Purpose on the right
- **Cons:**
  - Far from the time; reads as part of the Purpose.

### B. A past Visit card
#### Option B1: the same card as an upcoming one; the day is the date ("Mon, Nov 23")
- **Pros:**
  - DESIGN.md: the past style (subtle fill, grey text) is Release 2. One card, as the BA asked.
- **Cons:**
  - Only the date tells it's past.
#### Option B2: subtle fill and grey text
- **Cons:**
  - Against DESIGN.md (Release 2); grey text is harder to read outdoors.

### C. The view-only sheet
#### Option C1: the values as text (label above, value below, no field border), a line "This visit is over. It can't be changed." and one **Close** button
- **Pros:**
  - Nothing looks tappable that isn't; the line tells why there's no Save.
- **Cons:**
  - A new text (question in 7) and a new look for a sheet.
#### Option C2: disabled fields
- **Cons:**
  - Grey fields look broken and are hard to read; a 60-year-old taps them and nothing happens.

### D. ✕, Back and swiping on the replaced content (New Job form)
#### Option D1: ✕, Cancel, the phone's Back and Esc all do the same: back to the New Job form, "Discard changes?" first after changes; no swipe
- **Pros:**
  - What the Item picker's form does today (its ✕ brings the picker back); one rule, the New Job form is never lost by one tap.
  - The New Job sheet is the default sheet, which has no swipe (only the compact one has it).
- **Cons:**
  - ✕ doesn't close the whole sheet here, unlike ✕ on the New Job form itself.
#### Option D2: ✕ closes the whole New Job sheet (Discard first), Cancel goes back to the form
- **Cons:**
  - Two buttons that look alike do very different things; one slip loses the Job.

### E. Start time and End time
#### Option E1: one under the other, full width
- **Pros:**
  - The errors ("End time must be after the start.") and "(next day)" fit on one line; works at 200%.
- **Cons:**
  - A taller form.
#### Option E2: side by side
- **Cons:**
  - About 156 px each: the error wraps to three lines, "1:00 AM (next day)" doesn't fit.

## 4. Chosen approach and why
1. **The Visit card** (BA, 25 Nov): white, 1 px `border-default`, radius 16 px, min 72 px, the same card on both screens.  
   - Left column, 96 px: the day 16 px semibold blue ("Today", "Tomorrow", "Fri, Nov 27"), the start 18 px bold ("10:00 AM"), the end 16 px grey ("–11:30 PM"). A 1 px vertical line. The Purpose 18 px bold, centred vertically, wraps, never cut. › on the right.
   - **"(next day)": A1**, 16 px grey on a fourth line under the end time. **Reason:** next to the time it explains, no column change. Question in 7.
   - Pressed: `#E8F0FC` fill, as Andriy's rows.
2. **Past card: B1, the same card.** **Reason:** DESIGN.md keeps the past style for Release 2; › stays because a tap opens the view.  
   **View-only sheet: C1.** Title "Visit", ✕; Date, Start time, End time, Purpose as text (16 px label, 18 px value); the info line with a lock icon, as "Only you see the profit."; the footer has one **Close** (outlined, full width). **Reason:** readable and honest; no dead controls.
3. **Sheets.**
   - **On the New Job form:** the content of the same 90% sheet is replaced: title "Add visit" or "Edit visit", ✕, the fields, the footer **Cancel** and **Save** (**Delete visit** above them in Edit visit when the Job has more than one Visit). **D1** for ✕, Back, Esc and swiping. **Reason:** as the Item picker; nothing closes the New Job form by accident. Question in 7.
   - **On the Job screen:** the same form as the shared 90% sheet over the dimmed Job screen; ✕, Cancel, Back and Esc close it ("Discard changes?" first after changes).
4. **Fields: E1, one under the other.**
   - Date, Start time, End time look like text fields (labels with *), show "11/25/2026", "8:00 AM" with a calendar or clock icon on the right, and open the phone's picker on a tap. An empty time shows the grey hint "Choose time".
   - **Next day:** the End time field shows "1:00 AM" and, after it, "(next day)" in grey. **Reason:** the Provider sees it before Save (Nazarii's note, risk 9).
   - **Purpose:** the one-line field that wraps, as Andriy's Job description; Enter blocked.
   - **Pickers:** a generic phone picker over the dimmed sheet, labelled as such on the canvas. Date: a month grid with past days grey and not tappable, today ringed, the chosen day filled blue, Cancel and OK. Time: hour, minute and AM/PM wheels with Cancel and OK (a 12-hour phone).
   - **Errors:** the shared field error (red icon and text) under the field, focus on the first one. **Overlap:** the warning banner (`#FFF4D6`, amber icon) under End time.
5. **States (18):**

   | State | What it shows |
   |---|---|
   | `new_job_visits` | New Job form, 3 Visits sorted (Today, Fri, Nov 27, Thu, Dec 31 with the 100-character Purpose), **Add visit** below |
   | `new_job_visit_next_day` | the same plus Tomorrow 10:00 PM–1:00 AM with "(next day)" |
   | `new_job_five_visits` | 5 Visits, no **Add visit** |
   | `add_visit` | Add visit: Date 11/25/2026, empty times and Purpose |
   | `add_visit_date_picker` | the phone's date picker, days before Nov 25 inactive |
   | `add_visit_time_picker` | the phone's 12-hour time picker |
   | `add_visit_next_day` | Start 10:00 PM, End "1:00 AM (next day)" |
   | `add_visit_errors` | Save on an empty sheet: "Choose a start time.", "Choose an end time.", "Add a purpose." |
   | `add_visit_errors_filled` | 8:00 AM to 8:00 AM: "End time must be after the start."; a 104-character Purpose: "This is too long. Please shorten it." |
   | `add_visit_overlap` | "You have another visit 10:00 AM–12:00 PM that day." under End time, Save active |
   | `edit_visit` | Edit visit filled, **Delete visit** above Cancel and Save |
   | `edit_visit_last` | the only Visit: no **Delete visit** |
   | `delete_visit_confirm` | "Delete this visit?", **Keep visit** (blue, left) and **Delete** (white, red), side by side (UX-DR15) |
   | `visit_discard` | "Discard changes?" with **Keep editing** and **Discard**, Andriy's dialog |
   | `job_visits` | the minimal Job screen (as `job_created`) with Mon, Nov 23 (past), Today, Fri, Nov 27 and **Add visit** |
   | `visit_past_view` | the past Visit, view only, on the Job screen |
   | `visit_save_error` / `visit_conflict` | Edit visit over the Job screen, the danger banner with **Try again** / **Reload** |

6. **Canvas and export:** `canvas.json` with the boards and a Decisions note, `Visits-*-Phone.dc.html` artboards; PNGs at 360×800, scale 1x, headless Chrome as in 2.5-T1a; taller only where the content needs it (the five Visits).
7. **Differences from the card (the BA documents win):**
   - The Visit card look (day, start, end on the left; Purpose on the right), not "date and window in bold, Purpose below".
   - A Visit past midnight is one Visit with "(next day)": new states `new_job_visit_next_day`, `add_visit_next_day`.
   - The sheets have ✕, **Cancel** and **Save**, not only ✕ and Save.
   - "End time must be after the start." is for an equal end; an earlier end isn't an error. Drawn with equal times in the new `add_visit_errors_filled`, with the too-long Purpose.
   - Date and times always as MM/DD/YYYY and 12-hour; a tap opens the phone's picker (the card's "decide" is settled).
   - On the New Job form, Add visit and Edit visit replace the sheet's content, not a sheet on top.
   - No signal and changed on another device apply only on the Job screen (a Visit's Save on the New Job form sends nothing), so both are drawn there.
   - Long Purpose wraps (settled by the BA).
   - **From #275 (Nazarii's 3.1-T1b):** it still has the older text "End time must be different from the start." for `visit.end_not_after_start`; the final text, agreed with Nazarii, is the BA's "End time must be after the start.", and the layouts use it.

## 5. Risks and impact
1. **New Job values:** they must survive the replaced content, Cancel, ✕, Back and the Discard dialog (3.3-T2c).
2. **Picker look varies:** the drawn pickers are generic; the real ones follow the phone. Only the field text (MM/DD/YYYY, 12-hour) is ours, so tests check the field, not the picker.
3. **A slip saves a long Visit:** 2:00 PM to 1:00 PM is a valid 23-hour Visit; "(next day)" in the field is the only hint. A Visit over 23 hours is refused by the server (`visit.duration_too_long`, Nazarii's note), not drawn here.
4. **Midnight:** a form opened before midnight and saved after gets `visit.date_in_past` or `visit.past_locked` (Andriy's note); the texts aren't agreed (question in 7).
5. **Large text:** the 96 px left column at 200% wraps "Thu, Dec 31"; drawn at the default size only, the build checks 200%.
6. **The Job screen is minimal:** 3.4 (#229) designs the full one; the Visits part must fit into it unchanged.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360 px) – current release.
- Google Chrome headless (`--window-size=360,<height> --force-device-scale-factor=1`) for the PNG export, as in 2.5-T1a.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** where "(next day)" sits on the Visit card. Proposed: a fourth line under the end time, grey (4.1).
- **Acceptance criteria:** Back, ✕ and swiping on the Add visit and Edit visit content of the New Job sheet. Proposed: all go back to the New Job form, "Discard changes?" first after changes; the sheet has no swipe (4.3).
- **Requirements:** the line on the view-only sheet (a past Visit). Proposed: "This visit is over. It can't be changed." (4.2).
- **Requirements:** the sentence in "Delete this visit?". Proposed: "It will be removed from this job." (UX-DR15 asks for a title and one sentence; the documents give none).
- **Requirements:** the texts for a Visit saved after midnight: `visit.date_in_past` (Nazarii proposes "Choose today or a later date.") and `visit.past_locked` (proposed: "This visit is over. It can't be changed.", the same line as on the view-only sheet).

## 8. Estimate
1.5 Hours.

Compared with 3.2-T2a (11 Choose customer states, about 55 min including the note and reviews): 18 states, a new card, two pickers and two places for the same sheet; the New Job form, the Job screen, the dialogs and the banners have artboards to copy.

- design note – 25 min;
- canvas, the Visit card and the sheet base – 20 min;
- the 18 states – 35 min;
- PNG export and review – 10 min.

## 9. Progress
- **2026-11-25, done** as in section 4, on `task/visits-design-#225` (from `feature/3.3-visits-on-a-job`):
  - this note (`8aba0dd`): before the commit, "End time must be after the start." became the final text (agreed with Nazarii; #275 still has "…different from the start.") and the view-only line went to the BA questions;
  - the new canvas `docs/design/epic3/story3/visits/project/` (its own `canvas.json` with eighteen boards and a Decisions note, eighteen `Visits-*-Phone.dc.html` artboards built from copied parts of Andriy's New Job and Job artboards and my Choose customer artboards; their files unchanged) and the PNGs in `layouts/visits/` (`bb7c855`): all 360×800 at 1x, `new_job_five_visits_360` 360×1100 and `job_visits_360` 360×1080 so every card shows.
- **Changed during review:** the left column of the Visit card is 96 px, so "Mon, Nov 30" stays on one line; the sentence of "Delete this visit?" went to the BA questions.
- **Export:** Chrome headless, `--window-size=360,<height> --force-device-scale-factor=1`, as in 2.5-T1a.
- **Left for 3.3-T2b/T2c, T3, T4:** the New Job values kept under the replaced content; ✕, Cancel, Back and Esc back to the New Job form; "(next day)" on the card and in the End time field; the view-only sheet with Close; the banners only on the Job screen. **Open:** the five BA questions in section 7.
- **PR size:** 38 files, about +900 lines (this note, `canvas.json`, eighteen artboards, eighteen PNGs).
- **Actual:** about 35 min (2026-11-25, 19:10–19:45), including the reviews; the estimate was 1.5 h.
