# Design Note: 3.2-T2a. Design: Choose customer screen and New customer from it
**Task:** [3.2-T2a Design: Choose customer screen and New customer from it](https://github.com/Reenbit/camp-2026-mmartsinko/issues/220) (Story 3.2: "Choose or add a Customer for a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-24

## 1. What this touches
**Design only.** Whole-screen 360 px layouts of Choose customer, opened from the Customer row of the New Job sheet (3.1-T2a), and of the New customer sheet opened from it, drawn before the tests (3.2-T2b) and the build (3.2-T2c). Eleven states, one PNG each, in `layouts/choose-customer/`: the card's ten (`choose_customer_list`, `choose_customer_scrolled`, `choose_customer_search`, `choose_customer_search_phone`, `choose_customer_no_findings`, `choose_customer_empty`, `choose_customer_loading`, `choose_customer_error`, `choose_customer_new_prefilled`, `new_job_customer_chosen`) and `choose_customer_new_duplicate` for the duplicate phone decision. The artboards go to a new canvas, `docs/design/epic3/story2/choose-customer/project/`, built from copies of Andriy's New Job artboards, the Item picker artboards and the Customer form artboards; their files stay as they are. No code or API changes.

**Not in scope:** the New Job form itself (3.1), the Customer form's fields and rules (2.1), search by email (section 7), and the chosen Customer marked when Choose customer opens again from a filled form (not in the card).

## 2. Data flow
1. On the New Job sheet the Provider taps the Customer row ("Choose customer", or the chosen Customer with its ›). The Choose customer screen opens over it as a whole screen; the New Job form keeps its values.
2. The screen shows "‹ New Job", the title "Choose customer", **Search customers** and the active Customers A–Z, each row with the name, the email, the phone when there is one, and ›. **New customer** sits in the sticky action bar.
3. Typing filters the rows in the browser, as on the Customers tab: part of a name, or phone digits. No match: "No one called 'Lin'." and "Check the spelling or add a new customer.". No active Customers: no Search field, "No customers yet." and "Add your first customer.".
4. A tap on a row closes the screen; the New Job form shows that Customer in its Customer row and, on the first choice, the Customer's first Address.
5. "‹ New Job" closes the screen with nothing changed.
6. **New customer** opens the existing New customer sheet over the screen, with Name filled in from the search text, if any. Save shows the "Customer saved." toast and goes back to the New Job form with the new Customer chosen and the Address filled. ✕ or Cancel go back to Choose customer with the search text kept ("Discard changes?" first on a changed form).
7. A phone that another Customer already has shows the duplicate banner with **Choose {name}** and **Save anyway** (4.7).
8. While the list loads: skeleton rows after 300 ms. If it fails: the danger banner "Couldn't load. Check your signal and try again." with **Try again**.

Sample data: 11 Customers with made-up names A–Z, a long HOA name with a long email, two Customers without a phone; no name contains "lin", so the no-findings search is real.

## 3. Alternatives

### A. How Choose customer opens from the New Job sheet
#### Option A1: a whole screen over the sheet, "‹ New Job" on the left (the card)
- **Pros:**
  - What the card asks for; room for a long list and a sticky action bar like the Customers tab.
  - New customer is then a sheet over a screen, not a sheet on a sheet (EXPERIENCE.md "Bottom sheet").
- **Cons:**
  - The New Job form must keep its values while the screen and the New customer sheet are open (Risks 1).
  - A header with a text back button that no other screen has yet.
#### Option A2: the New Job sheet swaps its content, as the Item picker and its Add new item form (2.5-T2c)
- **Pros:**
  - One sheet, one scrim, the same height; the pattern is built and tested.
- **Cons:**
  - Not what the card asks for; the list gets only the sheet's 90%, and New customer would be a third content in the same sheet.

### B. The row: where the phone goes
#### Option B1: the phone on a third line
- **Pros:**
  - One fact per line; the same three lines as the Customer row of Andriy's New Job form, so the chosen Customer looks the same on both screens.
  - A long email never pushes the phone to an odd place.
- **Cons:**
  - Taller rows: about 6 rows on the first screen instead of 7.
#### Option B2: the phone on the email's line ("email · phone")
- **Pros:**
  - Shorter rows.
- **Cons:**
  - At 360 px most emails fill the line, so the phone wraps anyway, somewhere different on each row; hard to scan.

### C. Long names and emails
#### Option C1: wrap
- **Pros:**
  - Nothing is cut: the end of an email ("…@willowbrook-heights-hoa.example.com") is often what tells two Customers apart. As on the Customers tab and Andriy's New Job row.
- **Cons:**
  - Rows of different heights.
#### Option C2: cut with "…"
- **Pros:**
  - Even rows.
- **Cons:**
  - Hides the part that may matter; against DESIGN.md (text never shrinks or hides).

### D. The duplicate phone banner in New customer
#### Option D1: its link becomes **Choose {name}**: it chooses the existing Customer and goes back to the New Job form
- **Pros:**
  - Keeps the New Job flow; the Provider most likely wanted that Customer anyway.
  - The same banner, the same place, one changed label and action.
- **Cons:**
  - What was typed in the form is dropped (the existing Customer is used as saved).
#### Option D2: keep **Open existing customer**
- **Cons:**
  - Opens the Customer card and leaves the New Job flow; the Provider has to find the way back.
#### Option D3: only **Save anyway**
- **Cons:**
  - Invites a duplicate Customer, which is what the banner is there to prevent.

## 4. Chosen approach and why
1. **A: Option A1, a whole screen, as the card says.** The header: "‹ New Job" (blue text button with the chevron, 48 px high) on the first row, and the title "Choose customer" (22 px bold) under it; no bell. No tab bar: the New Job sheet already covers it, and tabs here would let the Provider leave the flow with an unsaved Job.  
   **Reason:** the card decides it. Two header rows keep "‹ New Job" and the title readable at large text; one row would squeeze both at 360 px.
2. **Back: "‹ New Job"** closes the screen with the New Job values kept; the phone's back gesture does the same.
3. **The screen:** a single column with 16 px margins. The visible label **Search customers**, placeholder "Name or phone", the search icon, as on the Customers tab; the counter "11 customers" / "2 customers found" (`role="status"`, as on the Customers tab, so the search is announced); rows A–Z. No archived Customers and no "Archived (N)".
4. **New customer in the sticky action bar:** full width, 56 px, filled blue, no "+", the same button as on the Customers tab.  
   **Reason:** the card; one look for the same action.
5. **The row:** name 18 px bold, email 16 px gray, phone 16 px gray, › on the right, the card look of the Customers tab rows.
   - **B: Option B1, the phone on a third line.** **Reason:** one fact per line and the same row as on the New Job form.
   - **No phone:** two lines, name and email, with no placeholder text. **Reason:** an empty "No phone" line is noise; the row is simply shorter, as Andriy's `new_job_no_phone`.
   - **C: Option C1, wrap** (`overflow-wrap: anywhere`). **Reason:** nothing is cut, and the end of an email matters.
   - **Pressed:** light blue fill (#E8F0FC) and a 2 px blue border, as the pressed rows on My Items and the New Job form.
   - The phone is the first one, or the one that matched the search, as on the Customers tab.
6. **Search, no findings, empty:** name and phone, the same rule as the Customers tab; the email is shown but not searched (question in 7). The texts are the card's: "No one called 'Lin'." with "Check the spelling or add a new customer.", and "No customers yet." with "Add your first customer." (the customers icon above, no Search field). In both, **New customer** stays at the bottom and is the only action.
7. **New customer sheet:** the existing Customer form, unchanged ("New customer", ✕, Cancel and Save), as the shared 90% sheet over the dimmed Choose customer screen. With a search text, Name starts with it ("Lin"), as "Add 'Greg'…" does on the Customers tab.
   - **After Save:** the "Customer saved." toast, then the New Job form with the new Customer chosen and the Address filled with its first Address (empty if it has none). No Customer card. **Reason:** it tells the Provider the Customer is saved in their Customers list, not only on this Job. Not the form's usual "Saved.": shown over the New Job form, it would read as if the Job was saved, and the Job save shows no toast (3.1-T2a).
   - **✕ or Cancel:** back to Choose customer with the search text kept.
   - **D: Option D1, the duplicate banner says "Choose {name}"**, e.g. "Choose Dorothy Klein"; **Save anyway** stays. **Reason:** it keeps the flow and leads to the Customer the Provider most likely meant; the label names the person, so the result of the tap is clear.
8. **Address when the Customer changes (proposal, question in 7):** if the Address is empty or still the previous Customer's first Address, it becomes the new Customer's first Address (empty if none); if the Provider has typed their own Address, it is kept.
9. **Loading and error:** the shared states of the Customers tab, drawn as their own layouts because the card lists them: the Search field stays, skeleton rows under it; the error shows the danger banner with **Try again** (no Refresh, no Archived). **New customer** stays in both.
10. **Differences, recorded here:**
    - **From the task prompt:** the card's state list (ten) replaces the prompt's seven; `choose_customer_change` is dropped, the chosen mark is out of scope; the whole screen replaces the sheet that swaps its content.
    - **From the Customers tab:** no-findings shows "No one called 'Lin'." with "Check the spelling or add a new customer." and no **Add 'Lin'…** button (the tab has the button); empty says "No customers yet." with a full stop and has no Search field; rows show the email and the phone on its own line; no Archived (N), no tab bar; after Save the Provider goes back to New Job, not to the card.
    - **From the Customer form:** the duplicate banner's link is "Choose {name}" here, not "Open existing customer"; the toast after Save is "Customer saved.", not "Saved.".
    - **From EXPERIENCE.md "Customer picker":** New customer is in the action bar, not the first row; it opens the Customer form, not the Customer card (P-10).
    - **From EXPERIENCE.md "Bottom sheet"** ("longer forms get a full screen"): the Customer form stays a sheet, as everywhere else (2.1).
    - **From Andriy's New Job Customer row:** the same three lines and ›; nothing else changes.

## 5. Risks and impact
1. **New Job values:** they must survive while Choose customer and the New customer sheet are open, and after "‹ New Job", ✕ or Cancel (for 3.2-T2c); a screen over a sheet means the sheet must not be destroyed by the navigation.
2. **Focus:** after the screen closes, the focus goes back to the Customer row of New Job; after the sheet closes, to New customer (3.2-T2c).
3. **No tab bar on this screen:** the shell needs a way to hide it for a screen over a sheet (3.2-T2c).
4. **A Customer saved, the Job discarded:** the new Customer stays in the Customers list; the "Customer saved." toast makes that visible. The form shows "Saved." today, so 3.2-T2c needs a way to give it this text in the New Job flow, without changing the Customers tab.
5. **Choose {name}:** the typed form values are dropped without "Discard changes?"; the banner's text makes the choice explicit. The tests (3.2-T2b) must pin it.
6. **Address overwrite:** without a rule the Provider's own Address could be lost on a Customer change (4.8, question in 7).
7. **Shared search:** if the email search is added, it should change the Customers tab too (one `searchCustomers`); 3.2-T1 deferred the row mapping to this story.
8. **Large text:** long names and emails wrap to 3–4 lines; drawn only at the default size, the build checks 200%.

## 6. Technologies
- Design canvas (`.dc.html` artboards, 360 px) – current release.
- Google Chrome headless (`--window-size=360,800 --force-device-scale-factor=1`) for the PNG export, as in 2.5-T1a; taller only where the content needs it.
- System font stack from DESIGN.md.

## 7. Questions for the BA/QA intern
- **Requirements:** should Search match the email too (open from 3.2-T1)? If yes, on both Choose customer and the Customers tab, with the placeholder "Name, phone or email". Not blocking: the layouts don't change.
- **Requirements:** when the Provider changes the Customer on a New Job, what happens to the Address? The card says nothing; proposal in 4.8.
- **Acceptance criteria:** the duplicate banner's "Choose {name}" (4.7, 3.2-T2c Open): agree on the label and that the typed values are dropped.

## 8. Estimate
1.5 Hours.

Compared with 2.5-T1a (6 Item picker layouts, about 50 min including the note and reviews): almost twice the states (11), a new header with "‹ New Job", and this note rewritten after the card; the sheet, the search, the rows, the action bar and the Customer form all have artboards or PNGs to copy.

- design note, with the rewrite after the card – 30 min;
- new canvas and the Choose customer base – 20 min;
- the eleven states – 30 min;
- PNG export and review – 10 min.

## 9. Progress
- **2026-11-24, done** as in section 4, on `task/choose-customer-design-#220` (from `feature/3.2-choose-or-add-customer`):
  - this note (`a95e015`), rewritten after the card #220 before the commit: a whole screen with "‹ New Job" instead of the sheet that swaps its content, New customer filled in the action bar, the card's texts and its ten states plus `choose_customer_new_duplicate`;
  - the new canvas `docs/design/epic3/story2/choose-customer/project/` (its own `canvas.json` with eleven boards and a Decisions note, eleven `.dc.html` artboards built from copied parts of the New Job, Item picker and Customer form artboards; their files unchanged) and the PNGs in `layouts/choose-customer/` (`c804a25`), all 360×800 at 1x, `choose_customer_new_duplicate_360` 360×860.
- **Changed during review:** the toast on `new_job_customer_chosen` is "Customer saved.", not "Saved.", which read as if the Job was saved (4.7); the HOA got a phone that matches "010-44", so the long name and email show in `choose_customer_search_phone`.
- **Export:** Chrome headless, `--window-size=360,<height> --force-device-scale-factor=1`, as in 2.5-T1a.
- **Left for 3.2-T2b/T2c:** the New Job values kept under the screen and the sheet, no tab bar on the screen, "Choose {name}" in the duplicate banner, "Customer saved." in this flow only, the focus after each close (section 5). **Open:** the two BA questions in section 7.
- **PR size:** 24 files, +634 lines (this note, `canvas.json`, eleven artboards, eleven PNGs).
- **Actual:** about 55 min (2026-11-24, 18:45–19:40), including about 20 min waiting for the card; the estimate was 1.5 h.
