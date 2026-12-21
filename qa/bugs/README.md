# Bugs

Bug reports for the MVP, one folder per epic and inside it one folder per story, like [the test cases](../test-cases/): `epic-1/1.7-company-profile/BUG-002.md`.

## How to add a bug

- Make it from [the bug report template](../templates/bug-report-simple.md), one file per bug, named by its ID: `BUG-<nnn>.md` (`BUG-001.md`, `BUG-002.md`…). Numbers run across all epics and are never reused.
- Put it in the folder of the story it breaks, with the same name as in `test-cases` (`epic-1/1.5-onboarding/`…; create the folder if it isn't there yet), and add a row to the epic's `README.md`.
- Before filing: reproduce it twice and check the list for a duplicate (test plan §7).
- File it on GitHub too, as an issue of type **Bug** with the label of the epic, as a sub-issue of the story. Write the issue number in the **ID** field.
- Write the test accounts as `qa+N@[domain]`. No real emails, passwords or names, also in screenshots.
- When the status changes (test plan §7.3), update it in the epic's `README.md`.

| Folder | Epic |
|---|---|
| [epic-1](epic-1/) | Account, onboarding and Company profile |
| [epic-2](epic-2/) | Customers and My Items |
| [epic-3](epic-3/) | Jobs |
| [epic-4](epic-4/) | Estimates |
| [epic-5](epic-5/) | Invoices |
| [epic-6](epic-6/) | Expenses, Job Profit and notifications |

## Bugs filed on GitHub only

These bugs were filed straight on GitHub, with no file in this folder. Their status is kept here.

| ID | GitHub | Summary | Where | Status |
|---|---|---|---|---|
| BUG-029 | #659 | Create buttons and the forms they open are named differently ("Add …" and "New …") | Across the app: Customers, My Items, Jobs, Visits, Expenses | Closed: fixed on 18 Dec 2026 (PR #679); QA checked the "New expense" sheet on staging the same day |
| BUG-030 | #660 | Screens differ from the rest of the app: monospace text fields, "‹ Job" on Edit forms, empty Archived customers, curly quotes | 1.6 (also the Estimate and Invoice forms, Archived customers) | Closed: fixed on 18 Dec 2026 |
| BUG-031 | #663 | The rejection email shows the Customer's comment in curly quotes | 6.6 (also 4.10, 5.10, 6.7) | Closed: fixed on 18 Dec 2026, together with BUG-035 |
