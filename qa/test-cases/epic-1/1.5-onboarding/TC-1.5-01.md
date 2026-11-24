# TC-1.5-01: After sign-up, the business name and phone are saved with Continue

| Field | Value |
|---|---|
| **ID** | TC-1.5-01 |
| **Title** | After sign-up, the business name and phone are saved with Continue |
| **User story** | #25 · 1.5 Minimal onboarding: business name and phone · task #26, #27 |
| **Covers** | AC1, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Sign up**. Email `qa+ob1@[domain]` isn't registered |
| **Test data** | Email `qa+ob1@[domain]`; password `Plumber2026`; business name `O'Brien & Sons`; phone `(512) 555-0147` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Sign up with the test email and password | "Set up your business" opens: "Your customers see these on your estimates and invoices.", the fields **Your business name** and **Your phone**, **Continue** and **Skip for now**; no tab bar |
| 2 | Enter the business name and phone, tap **Continue** | The **Jobs** tab opens with "Welcome, O'Brien & Sons." and "Start with your first Estimate."; no tour or pop-up |
| 3 | Tap the browser's Back | "Set up your business" doesn't open again |
| 4 | Open **More › Company profile** | Business name `O'Brien & Sons`; phone `(512) 555-0147` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
