# Design Note: 3.8-T2. Home screen: layouts
**Task:** [3.8-T2 Home screen: upcoming visits](https://github.com/Reenbit/camp-2026-mmartsinko/issues/319) (Story 3.8: "Home: upcoming visits")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-30

## 1. What this touches
**Design only**, step 1 of 3 of the card (layouts, then failing tests, then the build). Whole-screen 360 px layouts of Home, redrawn from the BA's mockup of 30 Nov attached to #243, with the BA decisions of 30 Nov: no next-day mark, and the "Overnight" day label. Nine PNGs in `layouts/home/`: `home_more_than_fit`, `home_all_fit`, `home_no_visits`, `home_no_jobs`, `home_error`, `home_long_name`, `home_large_text`, `home_overnight`, `home_job_from_home`. Sources: plain HTML artboards in `docs/design/epic3/story8/home/project/`, copied from the Job screen artboards (3.4-T1a). No code or API changes.

**Not in scope:** the Paid card (3.8-T3, Could), the phone status bar of the mockup, the calendar, weekly or monthly profit.

## 2. Data flow
1. Home opens (or comes back to the foreground) and gets `GET /api/home` (3.8-T1): `today`, `businessName`, `hasJobs` and the Visits of Active Jobs in the 3-day window that are not over (date, start and end time, purpose, customer name, address or null, job description).
2. The header shows `today` as "Mon, Nov 23"; the greeting comes from `hasJobs` and `businessName`.
3. Each Visit gets a day label against `today` and becomes a Home Visit card; as many whole cards as fit are shown, with "N of M".
4. No Visits: the empty texts of `hasJobs`; load failure: only the date and the error.
5. A tap on a card opens `/jobs/{jobId}` with "‹ Home"; See all jobs opens Jobs on the Active tab.

Sample data (made up): business "Green Lawn Care" and a long one; today Mon, 11/23/2026; Visits 10:00 PM–1:00 AM tonight with a long purpose and job name, then Tomorrow 9:00–11:00 AM and 1:00–2:30 PM, then Wed, Nov 25.

## 3. Alternatives

### A. "‹ Home" on the Job screen
- **Option A1: "‹ Home" (chevron and word, blue) in place of ← on the same row, then the title and **…**.** Pros: the header keeps its height; only the back control changes. Cons: the Job screen has two back looks (← from Jobs, "‹ Home" from Home).
- **Option A2: the two-row back header of 3.2-T2a ("‹ Home" above the title).** Pros: an existing component (`back-header`). Cons: a taller header only when opened from Home; the … button must be fitted into it.

### B. The Home Visit card at 200% text
- **Option B1: the card stacks when the left side doesn't leave room: the day and time on top, a thin horizontal line, then the purpose, "customer · address" and the job.** Pros: the time stays on one line, as the card asks; the right side doesn't shrink to a few letters per line. Cons: a second shape of the card.
- **Option B2: always two columns.** Pros: one shape. Cons: at 200% "10:00 PM–1:00 AM" alone takes the card's width, so the right side has no room.

### C. The error state
- **Option C1: centered "Couldn't load.", "Check your signal and try again." and a secondary Try again button, as in the mockup and the card.** Pros: Home has nothing else to show, so the message is the screen. Cons: differs from the danger banner of Customers, My Items and the Job screen.
- **Option C2: the shared danger banner.** Pros: one look. Cons: not what the card and the mockup describe.

## 4. Chosen approach and why
1. **The screen.** Header: white, 64 px, only the date "Mon, Nov 23" as the title (22 px bold, the shell's one title size), no bell, no back. Greeting on the grey background: "Here's what's next," (or "Welcome,") in 16 px grey, the business name under it in 28 px bold (DESIGN.md headline, "Home only"), up to 2 lines, then "…" (BA, Marta, 30 Nov 2026); without a name only the first word, without the comma. Then the heading "Visits in the next 3 days" (16 px semibold grey) with the count "3 of 5" at the right (16 px semibold ink), the cards 8 px apart, and See all jobs 24 px below the last card: light blue (`#E8F0FC`, blue 18 px semibold text), as wide as the cards, 48 px, radius 10. Margins 16 px. Bottom bar as on `main` after BUG-007: Home, Jobs, Add job, Customers, More; Home active (blue icon and label, heavier icon line, nothing behind the icon); Add job a 48 px blue pill with only its label. **Reason:** the card, Story 3.8 and DESIGN.md; the bar as built on `main`.
2. **The Home Visit card.** White, 1 px border, radius 16, 12 px padding. Left: the day label in blue (16 px semibold), the time window under it on one line (16 px semibold ink), "8:00 AM–12:00 PM", and "10:00 PM–1:00 AM" past midnight with no mark (BA, 30 Nov). A thin vertical line (1 px, `#E1E5EA`). Right: the purpose (18 px semibold, wraps, never cut), "customer name · address" (16 px grey, wraps; only the name when the address is null), the job name (18 px semibold ink, one line, "…"). No ›: the whole card is the tap target. **Shared with the Job screen's card:** the white card, border and radius, the time formatter ("8:00 AM–12:00 PM", no next-day mark), the whole card tappable. **Different:** a day label instead of the date, the left column and line, the Customer and job lines, no ›. **Reason:** the card and Story 3.8 (BA decision of 30 Nov makes them two cards).
3. **Day labels:** "Today", "Tomorrow", then "Wed, Nov 25"; **"Overnight"** for a Visit dated yesterday that is still going on (BA, 30 Nov, 17:45). **Reason:** the BA decisions win over the card.
4. **"3 of 5":** only whole cards, never a cut one, at least one (the card's `fitCards`); See all jobs stays under the last shown card. The count is drawn from the real heights of the artboard: with a long first card, 3 cards fit on 360×800 and the 4th doesn't. **B: Option B1** at 200% text (all rem sizes doubled, the header and the bar too); the vertical card is **our proposal**, not in the card or DESIGN.md. The 800 px screen then has room for less than one card, so the rule gives **"1 of 5"** and the screen scrolls to show that one card whole; the PNG is taller than 800 px and drawn honestly as it comes out (developer's decision, 30 Nov: the card's "2 of 5" was only an example of the rule).
5. **States:** `home_no_visits`: the greeting, the heading without a count, centered "No visits in the next 3 days." (18 px semibold) and "Tap Add job below to plan one." (16 px grey), See all jobs. `home_no_jobs`: "Welcome," and the name, the heading without a count, "No jobs yet." and "Tap Add job below to create your first one.", no See all jobs. `home_error`: **C: Option C1**, only the date in the header, no greeting and no heading. `home_long_name`: the longest allowed name (30 characters, BusinessNameMaxLength), "Green Valley Lawn & Garden Pro", fills 2 lines with no "…" at normal text; "…" shows only when a name needs a third line, as at 200% (`home_large_text`) (BA, Marta, 30 Nov 2026). `home_overnight`: at 12:30 AM the first card "Overnight", "10:00 PM–1:00 AM". `home_job_from_home`: **A: Option A1** on a copy of `job_new`: "‹ Home", the title "Job" and **…**, as in the BA's Job screen mockup of 30 Nov ("‹ Jobs", "Job"); the bar keeps Jobs active, as the URL is `/jobs/{id}` (developer's decision, 30 Nov).
6. **Differences, recorded here:**
   - **Card vs BA (30 Nov):** the card's "10:00 PM", then "–1:00 AM next day" → one line, no mark (BA). "Overnight" is in neither the card's list nor the Story → added as `home_overnight` (BA).
   - **DESIGN.md Home card vs the card, Story 3.8 and the mockup:** DESIGN.md has the start and end on two lines, › at the right and the job description in blue → one line, no ›, the job name in ink bold (the card, Story 3.8, mockup; blue means "tap this", and the whole card is the tap target).
   - **DESIGN.md "headline on Home" vs the shell:** the date title uses the shell's 22 px title; the 28 px headline goes to the business name, as in the mockup.
   - **Mockup:** the count is blue → ink (not tappable); the Paid card and the "9:41" status bar are not drawn (3.8-T3; no other layout has a status bar); the "next day" line is dropped (BA).
   - **Large text (information):** the card's "2 of 5" is an example; the fitting rule gives "1 of 5" at 200% on a 360×800 phone, with scrolling (item 4).
   - **Job screen back:** the built Job screen shows ← and "Selected job" (3.4-T1c, 27 Nov); the BA's Job screen mockup of 30 Nov shows "‹ Jobs" and "Job", so the card's rule stands: "‹ Home" from Home, "‹ Jobs" otherwise. Only the "‹ Home" case is drawn; the Job screen layouts of 3.4 are not changed.
   - **Bar:** the older Visits and Job layouts show a tint behind the active icon and "+" on Add job → drawn as on `main` (BUG-007, DESIGN.md "No '+' on buttons").
   - **Endpoint:** the card's "job name" is `jobDescription`.

## 5. Risks and impact
1. **Fitting depends on real heights:** fonts differ by phone (Segoe here, Roboto or SF on phones), so "3 of 5" in the PNG is an example; the tests stub `fitCards`.
2. **Narrow right side:** the left column takes about 140 px, so the purpose wraps to several lines on a 360 px phone; long texts make the card tall and fewer cards fit.
3. **Two card shapes** (B1) at large text need a width rule in the build.
4. **The Job screen header changes** in the build ("‹ Home" or "‹ Jobs" and "Job" instead of ← and "Selected job"); the 3.4 layouts and tests still show the old header.
5. **Data isolation** is the endpoint's job (3.8-T1); the layouts show only one Provider's data.

## 6. Technologies
- Plain HTML artboards, 360 px wide, system font stack from DESIGN.md.
- Google Chrome headless (`--window-size=360,800 --force-device-scale-factor=1`) for the PNG export, as in 2.5 Item picker layouts; taller only for large text.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1 Hour 15 min (earlier layout tasks of 6 to 7 screens took about 50 min; this one has 9 screens and a new card).

- design note – 20 min;
- base screen, Home Visit card and the bar – 25 min;
- eight more states, Job screen copy, PNG export – 20 min;
- changes after review – 10 min.

## 9. Progress
### 3.8-T2, step 1 (layouts)
- **2026-11-30, done** as in section 4, on `task/home-screen-layouts-#319` (from `feature/3.8-home-upcoming-visits`): this note (`d50d226`), nine HTML artboards in `docs/design/epic3/story8/home/project/` (the Job screen one copied from `job_new.html`; the 3.4 files unchanged) and the PNGs in `layouts/home/` (`0f8af52`): `home_more_than_fit`, `home_all_fit`, `home_no_visits`, `home_no_jobs`, `home_error`, `home_long_name`, `home_overnight` at 360×800; `home_large_text` at 360×1417 (it scrolls; 360×1347 before the business name took 2 lines); `home_job_from_home` at 360×909, as `job_new`.
- **Counts checked on the artboards:** three cards with the long first one fill 800 px exactly, and a fourth makes it 908 px, so "3 of 5" is real; at 200% not even one card fits, so "1 of 5" with scrolling.
- **Changed during review:** "Job" is centred in the Job screen header, with "‹ Home" on the left and **…** on the right (BA's Job screen mockup of 30 Nov); without a business name "Here's what's next" is a grey 16 px line, as in the mockup; the sample texts were shortened so three cards fit.
- **Changed after review (BA, Marta, 30 Nov 2026):** the business name wraps to up to 2 lines, then "…", as built. Redrawn: `home_long_name` (the longest allowed name (30 characters, BusinessNameMaxLength), "Green Valley Lawn & Garden Pro", on 2 lines with no "…"; still "3 of 3" at 800 px) and `home_large_text` (the sample name "Green Valley Lawn Care" on 2 lines, then "…"; still "1 of 5", 360×1417). The other artboards have the short "Green Lawn Care", which fits on one line, so they are unchanged.
- **Known problem, not fixed here:** the shared bottom bar (`main-nav`) at 200% text: in five equal columns the labels break inside words ("Ho/me", "Cus/to/mers") and Add job wraps; drawn as it is built in `home_large_text`. A separate bug for `main-nav`. At normal text five equal 72 px columns are also narrower than Add job (84 px) and "Customers", so the layouts draw each item as wide as its words.
- **Left for the build (3.8-T2, step 3):** the Job screen title changes from "Selected job" to "Job", centred, with "‹ Home" from Home and "‹ Jobs" otherwise instead of ←; the vertical Home Visit card at large text (our proposal). **Open:** none.
- **Export:** Chrome headless at 360 px wide, scale 1, the height from the artboard's `data-h`.
- **Actual:** about 20 min (2026-11-30, 18:01–18:20), including the reviews and this note; the estimate was 1 h 15 min.
