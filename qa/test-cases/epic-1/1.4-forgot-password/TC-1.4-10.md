# TC-1.4-10: A reset link older than 60 minutes says it has expired

| Field | Value |
|---|---|
| **ID** | TC-1.4-10 |
| **Title** | A reset link older than 60 minutes says it has expired |
| **User story** | #22 · 1.4 Reset a forgotten password · task #23 |
| **Covers** | AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Signed out. Account C exists. Nothing else is done with account C during the test: another reset or a Resend of the confirmation email cancels its link early |
| **Test data** | Email `qa+3@[domain]` (account C) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Request a reset for the email; note the time the email arrives | "Reset your password" arrives |
| 2 | Don't open the link. Wait 61 minutes, then open it | A red banner reads "This link has expired. Request a new one." with **Request a new link**; no password fields |

Run other cases while you wait.

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
