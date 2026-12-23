# Test cases: Story 1.5 minimal onboarding

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Each case links the task that built the behaviour: #26 1.5-T1 onboarding and Company profile endpoints (field rules), #27 1.5-T2 onboarding screen.
- AC numbers follow the order of the criteria in `epics.md`: AC1 one screen with two fields, tax 0% and the phone's time zone; AC2 empty phone; AC3 Continue; AC4 Skip for now; AC5 "ready to send".
- **One new account per case.** "Set up your business" opens only right after sign-up, so each case signs up with its own email: `qa+ob1@[domain]` to `qa+ob7@[domain]`, password `Plumber2026`.
- **Time zone (TC-1.5-06):** it is taken from the phone at sign-up. Only US time zones are supported; a phone outside the US (for example in Kyiv) gets Eastern Time with a banner on Home and on Tax & Time zone, which is expected. The banner goes after a save on Tax & Time zone, a sign-out or a page reload.
- **After Continue or Skip the app opens the Jobs tab.** AC3 and AC4 say Home; Home comes with story 3.6, and until then Jobs is the first tab.
- **Texts from the app:** the phone error is "Enter a valid US phone number." (it was "Enter 10 digits." until the fix of [BUG-001](../../../bugs/epic-1/1.5-onboarding/BUG-001.md); the design note of #27 still has an older text).
- **Not tested:** AC5 "ready to send": it only matters when Estimates and Invoices are shared (Epics 4 and 5).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-1.5-01](TC-1.5-01.md) | After sign-up, the business name and phone are saved with Continue | AC1, AC3 | High |
| [TC-1.5-02](TC-1.5-02.md) | Continue with empty fields shows an error under each field | AC2 | High |
| [TC-1.5-03](TC-1.5-03.md) | The phone must be a 10-digit US number | AC2 | Medium |
| [TC-1.5-04](TC-1.5-04.md) | The business name is at most 30 characters | AC1 | Medium |
| [TC-1.5-05](TC-1.5-05.md) | Skip for now opens the app, and the details can be added later | AC4 | High |
| [TC-1.5-06](TC-1.5-06.md) | After onboarding, the tax is 0% and the time zone is the phone's | AC1 | Medium |
