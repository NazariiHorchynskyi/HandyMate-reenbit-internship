# Design Note: Add the shared US formatting helpers

Story: [Add the shared US formatting helpers](https://github.com/Reenbit/camp-2026-mmartsinko/issues/7)
Author: Andriy Kravchenko Date: 02/11/2026

## 1. What this touches

Only the Angular client (`src/client`); the backend is not touched. New files in a new `src/app/shared/formatting/` folder:

- `currency.ts`: `formatCurrency`.
- `date.ts`: `parseDate`, `formatDate`, plus the shared internals (`wallClock`, `pad`, `dateText`).
- `time.ts`: `formatTimeRange`, `formatDateTime` (uses the internals from `date.ts`).
- `formatting.ts`: a barrel that re-exports the public functions, so screens import from one place.
- `currency.spec.ts`, `date.spec.ts`, `time.spec.ts`: unit tests, run by the existing Vitest setup (`npm test`).

All functions are pure (the same input and time zone always give the same string, no side effects).

No existing file changes. 

## 2. Data flow

1. A component passes a raw value: a number (`1234.5`), a calendar day (`YYYY-MM-DD` string), start and end times (`08:00`, `12:00`), or an instant (a `Date`, e.g. an event time stored in UTC) with the Provider's IANA time zone (NFR6).
2. Currency and instants go through `Intl` for `en-US` (the instant in the given time zone). The functions then fix what `Intl` does not do: the true minus sign (U+2212) and a regular space before AM/PM. Calendar days and `HH:mm` strings are validated and reformatted from their digits, without `Date` or a time zone.
3. It returns the display string (`$1,234.50`, `11/06/2026`, `8:00 AM–12:00 PM`, `11/05/2026, 3:20 PM`) and the component renders it.


## 3. Alternatives

### Option A: Own pure functions on native `Intl` (en-US)
- Pros:
    - No new dependencies.
    - One source of truth, easy to test.
- Cons:
    - True minus sign and time range are assembled manually.

### Option B: Built-in Angular pipes (`currency`, `date`)
- Pros:
    - Nothing to write for basic cases.
- Cons:
    - Templates only.
    - No true minus sign; time range still custom.

## 4. Chosen approach and why
Option A. No new dependencies, and it gives exactly the outputs from the acceptance criteria: `$1,234.50`, `−$45.00`, `11/06/2026`, `8:00 AM–12:00 PM`.

## 5. Risks and impact

- `new Date("2026-11-06")` is parsed as UTC and can shift the day; date-only strings are parsed manually and never through `new Date(string)`.
- `Intl` may output a narrow no-break space before AM/PM; times are built manually, and a test checks for it.
- A calendar day (`YYYY-MM-DD`) ignores the time zone; an instant (`Date`) is shown in the Provider's time zone and can fall on another day than in UTC.
- Invalid input throws `RangeError`, so callers validate it before rendering.
- Every later screen uses these helpers, so tests cover the AC examples and edge cases; `npm run check` must pass.
- The backend may need the same formats (for example in an email subject); the AC examples are the reference values for a future C# implementation.

## 6. Technologies

TypeScript, Angular, Vitest (already configured in the project).

## 7. Questions for the BA/QA intern

None

## 8. Estimate

1 hour: functions and unit tests with edge cases.