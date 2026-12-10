# Test cases: Story 4.6 Estimate screen and the link

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #249.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the screen, AC2 the header, AC3 Generate link, AC4 the 7 days, AC5 Copy link, AC6 one link, AC7 after 7 days, AC8 Approved, AC9 Rejected, AC10 Canceled.
- **Test account and data:** see [the run plan](../RUN-PLAN-4.1-4.7.md#test-data).
- **Not tested here:** AC7 (after 7 days **Generate link** shows again and the same link works for 7 more days): can't wait 7 days on staging; ask the developers whether they can move the date for a test Estimate. "‹ Estimates" in the header (AC2): Story 4.13, tested later, separately.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.6-01](TC-4.6-01.md) | The Estimate screen is the Customer's page with the status on top; Generate link gives "The link works until" + 7 days and Copy link; Copy link shows "Link copied." and the app sends nothing | AC1, AC2, AC3, AC4, AC5 | High |
| [TC-4.6-02](TC-4.6-02.md) | One link per Estimate: after Edit the same link shows the latest version; an Approved Estimate shows "Approved on" and no buttons; a Rejected one shows the comment and Revise; a Canceled one has no buttons | AC6, AC8, AC9, AC10 | Medium |
