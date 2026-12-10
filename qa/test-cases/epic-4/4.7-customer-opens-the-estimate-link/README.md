# Test cases: Story 4.7 Customer opens the Estimate link

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #250.
- AC numbers follow the order of the criteria in `epics.md`: AC1 no sign-in, AC2 the page, AC3 Reject and Approve, AC4 answered, AC5 the update banner, AC6 7 days and deleted, AC7 the answer with no time limit, AC8 Canceled, AC9 back to Active, AC10 can't load.
- **Test account and data:** see [the run plan](../RUN-PLAN-4.1-4.7.md#test-data).
- **Not tested here:** AC6 after 7 days (see TC-4.6 README); the deleted link is checked in TC-4.4-02. AC7 "no 7-day limit" for answered Estimates needs 7 days.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.7-01](TC-4.7-01.md) | The link opens the Estimate with no sign-in; the page shows everything top to bottom; the phone is a call link; Reject and Approve at the bottom | AC1, AC2, AC3 | High |
| [TC-4.7-02](TC-4.7-02.md) | When the Provider changes the Estimate, the open page shows "This estimate was just updated." with Refresh, which shows the latest version | AC5 | High |
| [TC-4.7-03](TC-4.7-03.md) | After the Customer answers the page shows the answer with no buttons; a Canceled Estimate shows "This estimate was canceled."; back to Active shows "This link has expired." until Generate link | AC4, AC7, AC8, AC9 | High |
| [TC-4.7-04](TC-4.7-04.md) | The page can't load: "Couldn't load.", "Check your signal and try again." and Try again | AC10 | Medium |
