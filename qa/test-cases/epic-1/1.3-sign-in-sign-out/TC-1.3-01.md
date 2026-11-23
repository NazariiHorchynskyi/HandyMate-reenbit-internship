# TC-1.3-01: A registered user signs in with the right email and password

| Field | Value |
|---|---|
| **ID** | TC-1.3-01 |
| **Title** | A registered user signs in with the right email and password |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed out. Account `mmartsinko@camp.reenbit.com` exists, email confirmed, onboarding done |
| **Test data** | Email `mmartsinko@camp.reenbit.com`; password `Marta2202` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the staging URL | **Sign in** opens: Email and Password fields with labels above them; **Sign in** button |
| 2 | Enter the test email and password, tap **Sign in** | The button shows a spinner and can't be tapped again |
| 3 | Wait for the next screen | The **Jobs** tab opens with the bottom navigation |
| 4 | Tap the browser's Back | **Sign in** doesn't open again; you stay signed in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
