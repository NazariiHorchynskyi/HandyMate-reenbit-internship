# TC-4.6-01: The Estimate screen is the Customer's page with the status on top; Generate link gives "The link works until" + 7 days and Copy link; Copy link shows "Link copied." and the app sends nothing

| Field | Value |
|---|---|
| **ID** | TC-4.6-01 |
| **Title** | The Estimate screen is the Customer's page with the status on top; Generate link gives "The link works until" + 7 days and Copy link; Copy link shows "Link copied." and the app sends nothing |
| **User story** | #249 · 4.6 Estimate screen and the link |
| **Covers** | AC1, AC2, AC3, AC4, AC5 |
| **Priority** | High |
| **Pre-conditions** | Job J1 has a Pending Estimate with no link |
| **Test data** | Today's date + 7 days |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Estimate | Header: "‹ Job" and "Estimate E-000n"; **Pending** on top; then the company block, "Estimate E-000n", the Job description in bold, "Created MM/DD/YYYY", the For card, the items with the S/M badge (S (Service) amber, M (Material) blue (BA decision, 9 Dec 2026)) and the tax label, Subtotal, tax, Total; no Preview button |
| 2 | Look at the bottom | **Generate link** |
| 3 | Tap **Generate link** | "The link works until MM/DD/YYYY." with today + 7 days, and **Copy link** |
| 4 | Tap **Copy link** | The toast "Link copied." above the buttons, gone after about 6 seconds; nothing is sent to the Customer |
| 5 | Paste into Notes | A link to the Estimate |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS [ ], Safari · Samsung Galaxy A31, Android [ ], Chrome |
| **Status** | Not run |
| **Bug ID** |  |
| **Tested by · Date** |  |
