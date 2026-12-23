# Test cases: Story 1.7 edit the Company profile

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story 1.7 is #34. Each case also links the task that built the behaviour: #37 logo storage, #39 the Company profile screen, #102 the company email field.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the fields, AC2 business name, AC3 phones, AC4 address, AC5 email, AC6 logo, AC7 "Saved." and the preview, AC8 sent Documents keep their details, AC9 save without a connection, AC10 changed on another device, AC11 loading skeleton.
- **Test accounts:** A `qa+1@[domain]` for most cases; a new account `qa+cp5@[domain]` for TC-1.7-05 (the email is pre-filled only on the first opening). Password `Plumber2026`.
- **Texts from the app, not from the AC.** The app shows "Add your business name." and "Add your phone number."; AC2 and AC3 say "Add a business name." and "Add at least one phone number.". The cases expect the app's texts; the BA should align the AC.
- **Logo size.** The app shrinks a big photo itself before it uploads it, so a camera photo over 1 MB is accepted (TC-1.7-06). The message "This picture is too big. Please choose a smaller one." practically can't be reached from the phone.
- **Phone wording:** a wrong phone shows "Enter a valid US phone number.". "Enter 10 digits." for a 10-digit number that isn't a real US number (for example `1111111111`) was [BUG-001](../../../bugs/epic-1/1.5-onboarding/BUG-001.md), fixed and closed.
- **Not tested:** AC8 (sent Documents keep their details: needs Estimates and Invoices, Epics 4 and 5); AC11 (the loading skeleton shows only on a slow connection).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-1.7-01](TC-1.7-01.md) | The Company profile is saved and shown in the document preview | AC1, AC7 | High |
| [TC-1.7-02](TC-1.7-02.md) | The business name is required, at most 30 characters, in Latin letters | AC2 | High |
| [TC-1.7-03](TC-1.7-03.md) | One or two phones; the first phone can't be left empty | AC3 | High |
| [TC-1.7-04](TC-1.7-04.md) | The address is optional, up to 100 characters, in English letters | AC4 | Medium |
| [TC-1.7-05](TC-1.7-05.md) | The company email is pre-filled from sign-up and can be changed or cleared | AC5 | Medium |
| [TC-1.7-06](TC-1.7-06.md) | A JPG or PNG logo can be added, replaced and removed | AC6 | High |
| [TC-1.7-07](TC-1.7-07.md) | Without a connection, Save keeps what was typed and can be tried again | AC9 · R4 | High |
| [TC-1.7-08](TC-1.7-08.md) | Saving over a change made on the other phone asks to reload | AC10 | Medium |
