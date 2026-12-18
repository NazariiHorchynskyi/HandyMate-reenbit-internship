# Test cases

Test cases for the MVP, one folder per epic. Bugs found while running them are in [../bugs/](../bugs/). What each epic covers is listed in [the test plan](../templates/test-plan-simple.md), section 2.1.

| Folder | Epic |
|---|---|
| [epic-1](epic-1/) | Account, onboarding and Company profile |
| [epic-2](epic-2/) | Customers and My Items |
| [epic-3](epic-3/) | Jobs |
| [epic-4](epic-4/) | Estimates |
| [epic-5](epic-5/) | Invoices |
| [epic-6](epic-6/) | Expenses, Job Profit and notifications |
| [epic-7](epic-7/) | Home |
| [epic-8](epic-8/) | Getting paid (simulated) |

## How to add test cases

- One folder per story inside the epic folder: `<story number>-<short-name>/`, e.g. `epic-1/1.3-sign-in-sign-out/`.
- One file per test case, made from [the test case template](../templates/test-case-simple.md), named by its ID: `TC-<story>-<nn>.md`, e.g. `TC-1.3-01.md`.
- A `README.md` in the story folder lists every case with its ID, title, the AC it covers and its priority.
- Tested on phones only: an iPhone with Safari and an Android phone with Chrome.
