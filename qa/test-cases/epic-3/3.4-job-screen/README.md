# Test cases: Story 3.4 The Job screen

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

**⋯** in the cases is the button with three dots at the top right of the Job screen; it opens the Job menu.

- Story: 3.4 The Job screen · task #232 (the Job screen build). The status chip and the **⋯** menu come from Story 3.5 (task #240).
- AC numbers follow the order of the criteria in `epics.md`: AC1 the screen opens, its header and the order of the parts; AC2 the Job card; AC3 no "This job is canceled" banner; AC4 the Customer part and tap-to-call; AC5 the Visits part; AC6 no Estimate; AC7 an Estimate; AC8 no Invoice; AC9 an Invoice; AC10 no Expenses; AC11 Expenses; AC12 Add expense in every status; AC13 Profit without an Invoice; AC14 Profit with an Invoice, a loss, a Canceled Job; AC15 Estimate, Invoice and Expenses only after the Job is created, their empty states built with Epic 3; AC16 another Provider's Job.
- **Test accounts:** A `qa+j1@[domain]`; B `qa+5@[domain]` for data isolation (test plan §4.3). Password `Plumber2026`. The time zone in Settings is the phone's.
- **Test data** (created in account A before TC-3.4-01): Customer `QA Customer A`, phones `(512) 555-0147` and `(512) 555-0199`, email `qa+custa@[domain]`, Address `14 Oak St, Austin, TX 78701`; Customer `QA Customer B`, no phone, email `qa+custb@[domain]`, no Address.
- **Header.** As in AC1: "‹ Jobs", the title "Job" and **⋯**. "‹ Jobs" always opens Jobs. When the Job is opened from a Visit card on Home, the back reads "‹ Home" and goes back to Home (Story 3.8, task 3.8-T2, commit 581a3b0). The "←" and "Selected job" of the #232 design note were replaced by it.
- **The bell isn't checked.** Whether the header shows the notification bell isn't a bug either way (agreed on 2 Dec 2026).
- **Checked in other stories:** AC3 (no "This job is canceled" banner) in TC-3.5-03; the menu behind **⋯** in Stories 3.5 and 3.6.
- **No Estimate, Invoice, Expenses or Profit parts yet.** They are shown on the Job screen only when their features are built (Epics 4–6), not as empty parts now, though AC15 says their empty states come with Epic 3 (team decision, 2 Dec 2026). Their absence is not a bug.
- **Not tested here:** AC5 (the Visits part, Story 3.3); AC6–AC15 (the Estimate, Invoice, Expenses and Profit parts): not built yet. Opening the Job from the Jobs list (AC1) is in TC-3.7-03.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-3.4-01](TC-3.4-01.md) | After Save of the New Job form, the Job screen opens with "‹ Jobs", "Job", ⋯ and the parts in order | AC1 | High |
| [TC-3.4-02](TC-3.4-02.md) | The Job card shows the whole description, "Created MM/DD/YYYY" and the Active chip | AC2 | High |
| [TC-3.4-03](TC-3.4-03.md) | The Customer part shows the name, the first phone (a tap starts a call), the email and the Job's address | AC4 | High |
| [TC-3.4-04](TC-3.4-04.md) | With no phone and no Job address, those lines aren't shown | AC4 | Medium |
| [TC-3.4-05](TC-3.4-05.md) | "‹ Jobs" always opens Jobs; from a Home card the back reads "‹ Home" and opens Home | AC1 | Medium |
| [TC-3.4-06](TC-3.4-06.md) | Without a connection the Job screen shows "Couldn't load…" with Try again | — (design note of #232) | Medium |
| [TC-3.4-07](TC-3.4-07.md) | Another Provider's Job link shows "This job no longer exists." | AC16 | High |

## Test run notes

- Run in one sitting where possible: the staging database pauses after 15 minutes without activity and has a monthly free limit.
- **Run on 2026-12-02** by QA-2 on both phones: all cases Passed, no bugs.
