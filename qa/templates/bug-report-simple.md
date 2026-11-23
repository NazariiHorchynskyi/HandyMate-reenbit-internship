# Bug report

| Field | Value |
|---|---|
| **ID** | BUG-[nnn] (on GitHub: the issue number) |
| **Summary** | [What is wrong, where, when. One line] |
| **Pre-conditions** | [State before step 1: signed in or not, which test account, which screen] |

**Steps**

1. [ ]
2. [ ]
3. [ ]
4. [ ]

| Field | Value |
|---|---|
| **Expected result** | [What should happen. Rule: AC / TC-ID] |
| **Actual result** | [What happened instead. Exact message in quotes] |
| **Environment** | Staging · build [ ] · [iPhone model], iOS [ ], Safari / [Android model], Android [ ], Chrome. The phone where you saw it, or both |
| **Severity** | Critical / Major / Minor |
| **Priority** | High / Medium / Low |
| **Attachment** | [Screenshot or screen recording. No real passwords or personal data] |
| **Found by · Date** | [Role, e.g. QA-2] · [YYYY-MM-DD] |

---

## Example

| Field | Value |
|---|---|
| **ID** | BUG-001 |
| **Summary** | Sign-up accepts a password with no digit |
| **Pre-conditions** | Signed out. Email `qa+0106@[test domain]` isn't registered |

**Steps**

1. Open the staging URL and go to **Sign up**.
2. Enter email `qa+0106@[test domain]` and password `Plumbers`.
3. Tap **Create account**.

| Field | Value |
|---|---|
| **Expected result** | Sign-up is refused; an error shows under the password field (TC-1.2-06) |
| **Actual result** | The account is created and the app opens with "Confirm your email to send documents." |
| **Environment** | Staging · build 0.1.23 · iPhone [model], iOS [version], Safari |
| **Severity** | Major |
| **Priority** | High |
| **Attachment** | signup-no-digit.mp4 |
| **Found by · Date** | QA-1 · 2026-11-05 |
