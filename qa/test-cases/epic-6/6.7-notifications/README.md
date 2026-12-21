# Test cases: Story 6.7 Notifications in the app

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: add the number. Tasks: 6.7-T1 #621 (the model, creation, endpoints and tab news); 6.7-T2 (the screens): add the number.
- AC numbers follow the order of the criteria in `epics.md`: AC1 created with the email; AC2 the red dot on the bell; AC3 the bell opens Notifications; AC4 the cards; AC5 opening marks them read; AC6 a card can't be tapped; AC7 read ones are gone after leaving; AC8 no new notifications; AC9 the list can't load; AC10 See all estimates & invoices pinned; AC11 where See all goes; AC12 the dots on the Estimates and Invoices tabs (if there is time); AC13 no notification for the Provider's own actions; AC14 another Provider's.
- **Test data, accounts and the Customer side:** see [Epic 6 test data](../README.md#test-data).
- **Jobs**, each with the standard document shared: `Tune up AC` (Estimate) for TC-6.7-02 and 03; `Fix dryer vent` (Estimate), `Seal window` (Invoice added in the Job) and `Replace outlet` (Invoice) for TC-6.7-03; `Patch drywall` (Estimate) for TC-6.7-08; `Hang shelves` (Invoice) for TC-6.7-09. TC-6.7-07 uses the Jobs of TC-6.7-03 after it.
- **Before TC-6.7-01** open the bell once and leave the screen, so there are no new notifications (Story 6.6 runs create them too).
- **The long comment:** `Can you do $150? Also please come on Saturday morning, I work until six on weekdays.`
- **"Yesterday, h:mm AM"** shows for a notification left unread until the next day; check it on the next day of the run if one is left.
- The card can't be tapped, and the "Notifications" screen replaces the "Coming soon" message (Notifications mockups approved by the client, 15 Dec 2026).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-6.7-01](TC-6.7-01.md) | With no new notifications the screen shows the bell icon, "No new notifications." and See all estimates & invoices | AC3, AC8, AC10 | Medium |
| [TC-6.7-02](TC-6.7-02.md) | A Customer's answer puts a red dot with no number on the bell of every tab screen | AC1, AC2 | High |
| [TC-6.7-03](TC-6.7-03.md) | Notifications lists the new ones, newest first, with the sentence and amount, the Job title, the comment start and the time | AC3, AC4 | High |
| [TC-6.7-04](TC-6.7-04.md) | Opening the list marks all as read; a card can't be tapped; after leaving, the read ones are gone | AC5, AC6, AC7, AC8 | High |
| [TC-6.7-05](TC-6.7-05.md) | See all estimates & invoices opens Estimates & Invoices on the Estimates tab with "‹ More" | AC10, AC11 | Medium |
| [TC-6.7-06](TC-6.7-06.md) | When the list can't load it shows "Couldn't load." with Try again; See all stays | AC9, AC10 | Low |
| [TC-6.7-07](TC-6.7-07.md) | The Provider's own actions create no notification | AC13 | Medium |
| [TC-6.7-08](TC-6.7-08.md) | Another Provider never sees Provider A's notifications | AC14 | Medium |
| [TC-6.7-09](TC-6.7-09.md) | If built: a red dot on the Invoices tab after a status change; it goes away when the tab is opened | AC12 | Low |
| [TC-6.7-10](TC-6.7-10.md) | The bell is only on the tab screens, and Back on Notifications returns to the screen it came from | AC2, AC3 | Medium |
