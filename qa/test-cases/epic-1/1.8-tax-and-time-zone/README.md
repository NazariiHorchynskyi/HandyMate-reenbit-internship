# Test cases: Story 1.8 tax settings and time zone

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Each case links the task that built the behaviour: #42 the endpoint, #43 the screen design, #44 the screen build.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the screen, AC2 tax name, AC3 tax rate, AC4 both required, AC5 0%, AC6 earlier Documents keep their tax, AC7 time zone from the phone and outside the US, AC8 change the time zone.
- **Test accounts:** A `qa+1@[domain]`; for TC-1.8-06 an account signed up with the phone outside the US and never saved on this screen (`qa+ob7@[domain]` from TC-1.5-06, or a new one). Password `Plumber2026`.
- **The tax rate field has no error for a wrong key:** a key that would make the rate above 100 or add a fourth decimal is just not typed (AC3). TC-1.8-02 checks what the field shows after each key.
- **The time zone banner** is at the top of the screen. It shows until the time zone is saved once; after that it never comes back.
- **Not tested:** AC4 "applied to new Estimates and Invoices" and AC6 (earlier Documents keep their tax): they need Estimates and Invoices (Epics 4 and 5); AC8 times shown in the time zone: there are no Visits yet.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-1.8-01](TC-1.8-01.md) | The tax name and rate are saved | AC1, AC4 | High |
| [TC-1.8-02](TC-1.8-02.md) | The tax rate field takes only 0–100 with up to 3 decimal places | AC3 | High |
| [TC-1.8-03](TC-1.8-03.md) | The tax rate and the tax name are required to save | AC4 | Medium |
| [TC-1.8-04](TC-1.8-04.md) | The tax name takes up to 30 letters and no digits | AC2 | Medium |
| [TC-1.8-05](TC-1.8-05.md) | At 0% the tax name can't be filled in | AC5 | Medium |
| [TC-1.8-06](TC-1.8-06.md) | The time zone can be changed to any US time zone | AC7, AC8 | Medium |
| [TC-1.8-07](TC-1.8-07.md) | Without a connection, Save keeps what was typed and can be tried again | R4 | Medium |
