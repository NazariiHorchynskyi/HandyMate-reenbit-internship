# Design Note: 1.8-T3. Build the Tax and time zone screen (P-23)
**Task:** [1.8-T3 Build the Tax and time zone screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/44) (Story 1.8 "Tax settings and time zone", #41)  
**Author:** Roman Melnychuk  
**Date:** 2026-11-13  
**Status:** approved by Roman on 2026-11-13, with one change: no test reads `TimeZoneRules.cs`; the client test checks the exact 11 ids, and both lists have a "keep equal to" comment (section 1). Estimate 2.5 h. Branch `task/tax-and-time-zone-screen-#44` from `origin/task/tax-and-time-zone-design-#43` (a542b5f; it contains `feature/1.8-tax-and-time-zone` with the 1.8-T1 server). The PR goes into `feature/1.8-tax-and-time-zone`.
**Progress:** done. Built: the 11 US time zones with the offset matching, the rate and name rules, the rate input that ignores a change breaking the rule, the service with the draft kept on Back (provided in the shell), the page (Cards, loading, Couldn't load, field errors after the first Save, 0% hiding the name, Couldn't save, 429, the 409 banner with Reload, the info banner for a zone outside the list, "Saved."), the route below More and the More row; the "keep equal to" comment in `TimeZoneRules.cs`. After the manual check: the name placeholder became "e.g. Sales tax" (with a regression test of the sequence that showed it), and Save sits right under the cards on desktop. Checks on 2026-11-13: `npm run check` (format, lint, 58 test files with 1074 tests, build with no budget warning; the page is a lazy chunk of about 16.7 kB), `npm audit --omit=dev` (0 vulnerabilities), `dotnet format --verify-no-changes` after the comment in `TimeZoneRules.cs`. Docker Compose `camp16` (`WEB_PORT=4300`), the migrator applied `AddTaxSettings` (existing Providers read rate 0 and no name). Browser check by Roman on 2026-11-13: 360 px steps 1–5 passed, including the 409 with two tabs (banner, typed values kept, Reload shows the other tab's values); 768 px the cards centred (640 px at most), the tab bar at the bottom and Save sticking above it; 1280 px the rail on the left and Save right under the cards: OK. The 404 on `/config.json` is expected locally (`runtime-config.ts` falls back to the build-time API URL). No server change; no QA session (client only). After Nazarii's review on 2026-11-16: the reason under the disabled name at 0%, "Tax name is unavailable when the tax rate is 0%." (text agreed with the BAs, Marta and Tanya; `field-hint`, linked by `aria-describedby`, with a page test), and the time zone select with its own chevron and spacing (`field-select` in `_fields.scss`, native arrow in forced colors); section 6. Checks on 2026-11-16: `npm run check` (format, lint, 58 test files with 1075 tests, build with no budget warning). **Change after QA (2026-11-23, TC-1.8-02, iPhone with the Ukraine region):** the Tax rate field takes a decimal comma as a decimal point (section 2, section 7); built on 2026-11-24 in `rate-input.ts` only, with new tests in `rate-input.spec.ts` and the page spec. Checks on 2026-11-24: `npm run check` (format, lint, 86 test files with 1578 tests, build; the only warning is the existing Company profile form style budget, not this screen).

Sources: the 1.8-T2 Design Note (`design-note-tax-and-time-zone-screen.md`, the UX of this screen; referred to below as "T2 4.x") and its mock-up; the 1.8-T1 Design Note (the contract); `TimeZoneRules.cs`, `TaxRules.cs`; the onboarding page (1.5-T2) as the form pattern; Roman's answers on 2026-11-13 (the header and the draft, see "Deviations").

This note has only the code decisions. What the screen shows and says is in T2.

## Deviations from the 1.8-T2 Design Note
1. **No own header row (T2 4.1).** T2 planned a page header with Back until the shared header of Story 1.6 lands. It has landed: `ProviderShell` shows `ScreenHeader` (the title from the route `title`, ← Back on a screen below a tab, the bell), as on Account. The page sets only `title: 'Tax and time zone'` on its route; an own row would give two Back buttons and two `<h1>` (Roman, 2026-11-13).
2. **The draft service is provided in `ProviderShell`, not `providedIn: 'root'` (T2 4.1).** Everything that belongs to the signed-in user lives in the shell (`CurrentUserService`, `ToastService`), so it is destroyed on Sign out. The draft does the same: one line in `provider-shell.ts` `providers` (Roman's OK, 2026-11-13). Sign out then drops the draft with no code of its own.

## 1. Files and components
New `features/tax-and-time-zone/`:
- `us-time-zones.ts`: `US_TIME_ZONES` (the 11 ids and labels of T2 4.5, in the T2 order, Eastern first), `DEFAULT_TIME_ZONE_ID = 'America/New_York'` and `matchTimeZone` (section 4). This is the client copy of the list.
- `tax-rules.ts`: the rate and name rules (sections 2, 3) and the Signal Forms schema.
- `tax-and-time-zone-errors.ts`: maps what `updateTaxAndTimeZone` throws to the screen (section 6).
- `tax-and-time-zone.service.ts`: `TaxAndTimeZoneService`, the save and the kept draft (section 5).
- `tax-and-time-zone-page/` (`.ts`, `.html`, `.scss`): the page.
- `tax-and-time-zone.routes.ts`: `{ path: '', component: TaxAndTimeZonePage }`.

Changed:
- `features/more/more.routes.ts`: the child route `tax-and-time-zone` with `title: 'Tax and time zone'`, lazy, like `account`.
- `features/more/more-page/more-page.ts`: one row `{ label: 'Tax and time zone', path: '/more/tax-and-time-zone' }` in the existing "Settings" section, above Account (the comment there already plans it). Only this section changes; a small conflict with the Company profile row is expected.
- `layout/provider-shell/provider-shell.ts`: `TaxAndTimeZoneService` in `providers` (deviation 2).
- `src/server/ServiceProvider.Domain/Providers/TimeZoneRules.cs`: the "keep equal to" comment only (below); no code change.

**The list kept equal to `TimeZoneRules`** (Roman, 2026-11-13): no test reads the server file (the spec `tsconfig` has no Node types, and no package or workaround is added for it). Instead:
- `us-time-zones.spec.ts` checks the exact 11 ids (as a set; the order may differ: the server starts with Puerto Rico);
- both lists get a comment "keep equal to …" with the path of the other file: `us-time-zones.ts` → `src/server/ServiceProvider.Domain/Providers/TimeZoneRules.cs`, and `TimeZoneRules.cs` (Nazarii's file; only this comment, nothing else) → `src/client/src/app/features/tax-and-time-zone/us-time-zones.ts`. A change on one side then shows the other file to the author and the reviewer.

## 2. The rate field
- The model keeps the rate as **text**, as typed (`taxRate: string`). A number is made only when sending.
- `isRateText(text)`: `/^\d*(\.\d{0,3})?$/` (ASCII digits, one `.`, up to 3 decimals) and, when it has a digit, `Number(text) <= 100`. The empty text and a lone `.` are accepted (the user is clearing or starting `.5`).
- **The decimal comma** (changed on 2026-11-23 after QA TC-1.8-02; T2 4.3): the model never holds a comma, so `isRateText`, `normalizeRate` and `rateValue` stay as they are (`isRateText` still refuses `,`). The directive does the conversion, as its first step: it reads `selectionEnd`, and if `el.value` has a `,` it writes the text back with every `,` turned into `.` and puts the caret at the same place (setting `value` moves it to the end; the length does not change, so the position is the same). Only then does the check below run, on the converted text: `8,25` becomes `8.25` and passes; `8.,` becomes `8..` and is refused like any other bad change. It works on the resulting `input` value, so a typed `,` from the phone keypad, a paste (`1,5` → `1.5`) and an autocorrection are all handled the same way. The conversion is also done before the refusal puts `previous()` back, so the caret maths below uses the caret read before the conversion.
- **Ignoring a change:** a small directive `appRateInput` on the input, with `[previous]` bound to the field's model value. It listens to `input` in the **capture** phase, so it runs before the Signal Forms `FormField` listener on the same element. If the new `el.value` (after the comma conversion above) fails `isRateText`, it puts back `previous()`, moves the caret back by the length that was added, and calls `stopImmediatePropagation()`, so the model never sees the change. It works on the resulting value, so typed keys, paste, drop and an Android autocorrection are all handled the same way (T2 risk 2); there is no `keydown` or `beforeinput` logic.
- **Without extra zeros:** `normalizeRate(text)` is string-only (no float): drops leading zeros of the whole part (keeps one), trailing zeros of the decimals, and a trailing `.`; a leading `.` gets a `0`; a lone `.` becomes empty. `8.500` → `8.5`, `08` → `8`, `8.` → `8`, `.5` → `0.5`. It runs on `blur` and on the loaded value (`normalizeRate(String(taxRate))`; a number with up to 3 decimals prints exactly).
- **Sent:** `rateValue(text)` = `Number(normalizeRate(text))`, or `null` when empty. No arithmetic on it (1.8-T1 risk 6).

## 3. The 0% rule and the hidden name
- `isZeroRate(text)`: `rateValue(text) === 0` (`0`, `0.`, `0.000`).
- The model keeps `taxName` all the time. At 0% the template shows a **separate** plain `<input disabled value="">` with the same id and label instead of the bound one (`@if`), so the field looks empty, but the typed name is still in the model and comes back when the rate goes above 0 (T2 decision D).
- The 30-character limit is the Signal Forms `maxLength` rule in the schema (only when the rate is above 0, text "This is too long. Please shorten it."): Signal Forms owns the `maxlength` attribute of a `[formField]` input and refuses a template `maxlength`, and the rule sets it, so the 31st character is not typed and a longer paste is cut.
- `taxNameErrors(name, rateText)` runs only when the rate is above 0: empty after trim → "Add a tax name."; after the server's cleanup (curly `‘ ’` → `'`, whitespace runs → one space) any character other than A–Z, a–z and ` -.,'&/()` → "Use only letters, spaces and - . , ' & / ( )." (mirror of `TaxRules`). `taxRateErrors(text)`: empty or `.` → "Add a tax rate.". Texts from `errorMessageFor`, as on onboarding.
- At 0% Save leaves `taxName` out of the body (the generated `UpdateTaxAndTimeZoneRequest.taxName` is `string | undefined`, so not `null`; the server reads a missing name as no name and ignores it at 0% anyway), else it sends the trimmed name as typed (the curly apostrophe is sent; the server cleans it).

## 4. Time zone
`matchTimeZone(storedId, year = current year)` returns `{ id, defaulted }`:
- `storedId` is on the list (exact, after trim, like `TimeZoneRules.Find`) → `{ id: storedId, defaulted: false }`.
- Else the pair of offsets of `storedId` on 15 January and 15 July of `year` at 12:00 UTC, from `Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })` (`GMT-07:00`), is compared with the pairs of the 11 zones (computed once per call). A match → `{ id: thatZone, defaulted: false }`: an alias such as `America/Boise` (−07/−06) → `America/Denver`, `America/Detroit` → `America/New_York`.
- No match, or an id `Intl` refuses (`RangeError`, caught): `{ id: 'America/New_York', defaulted: true }`. `Europe/Kyiv` (+02/+03) → Eastern with the info banner.

`defaulted` shows the T2 banner until a save succeeds (it is kept in the draft too).

## 5. The draft kept on Back
`TaxAndTimeZoneService` (provided in the shell):
- `draft: Signal<TaxAndTimeZoneDraft | null>` with `{ taxName, taxRate (text), timeZoneId, version, defaulted }`; `keep(draft)`, `drop()`.
- `save(providerId, request)`: one request at a time (`submitting` signal, a second call returns `busy`, as on onboarding), returns `success` with the profile, or the error kinds of section 6.
- **Kept:** when the page is destroyed (Back, another tab) and the form differs from the values it was loaded or last saved with, the page calls `keep()` with the values and the `version` they started from. Equal values keep nothing.
- **Shown:** on the next open, after `GET` succeeds, the form takes the draft instead of the answer (T2 2.2). While the `GET` fails, the draft stays in the service.
- **Dropped:** after a successful save, on **Reload** (before the new `GET`), and on Sign out (the shell and the service are destroyed). A page reload loses it (memory only).

## 6. States and the pieces reused
- **Loading and Couldn't load:** `app-screen-state` with `screenStateOf` of an `rxResource` over `getProvider`, with the `/api/me` handling of the Jobs page; it already waits 300 ms, then shows the skeleton template (two card shapes from `app-skeleton`), and the danger banner with **Try again**. `errorText` = "Couldn't load. Check your signal and try again." (T2 4.6).
- **The form state:** a `linkedSignal` from the resource value: the draft if there is one, else the profile (rate through `normalizeRate`, zone through `matchTimeZone`). After `200` the page `set()`s the resource to the answer, so the form and `version` follow it.
- **Errors after the first Save, then live; focus on the first error:** as on onboarding (`submitted` signal, `onInvalid`, `focusBoundControl`). Order: name, rate, time zone.
- **Save results** (`tax-and-time-zone-errors.ts`), one banner at a time above the cards, replaced not stacked, focus moved to it:
  - `400 validation.failed` with known fields (`taxName`, `taxRate`, `timeZoneId`) → texts under the fields as Signal Forms server errors (gone on the next change), focus on the first;
  - `409 resource.changed_elsewhere` → `app-banner` warning with **Reload** (`busy` while it loads): drops the draft, reads `GET` directly (not `resource.reload()`, so the banner knows when it ends and the screen does not fall back to the full "Couldn't load" state) and `set()`s the resource; the form takes the new values and `version`, and the errors start again from the next Save. A failed Reload replaces the banner with danger "Couldn't load. Check your signal and try again." and **Reload** again; the typed values stay;
  - no problem body (status 0, a proxy error) or `server.unexpected` → danger "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**, which submits again (Signal Forms `submit`, so through the same client rules);
  - `rate_limit.exceeded` → danger with its existing text and **Try again**;
  - anything else (`resource.not_found`, `validation.failed` with no known field) → danger with `errorMessageFor(code)`, no action.
- **The name placeholder** is "e.g. Sales tax", not "Sales tax" (changed after the manual check on 2026-11-13: the grey "Sales tax" in an empty name field was read as a typed name, so "Add a tax name." looked wrong; also changed in the 1.8-T2 note, 4.2). A page test keeps the sequence of that check (an error, the name hidden at 0% and shown again, Save) as a regression test.
- **The reason under the disabled name** (after Nazarii's review on 2026-11-16): at 0% a `field-hint` line below the disabled input says "Tax name is unavailable when the tax rate is 0%." (text agreed with the BAs, Marta and Tanya, on 2026-11-16; DESIGN.md: a disabled control always has a one-line reason). It has the id `tax-name-hint`, and the disabled input links it with `aria-describedby`; above 0 the line is gone. A page test covers both.
- **The time zone select** (after Nazarii's review on 2026-11-16): the first `<select>` in the app had only the browser's arrow at the edge. A new `field-select` mixin in `_fields.scss` (additive; no other screen has a select) builds on `field-input` with `appearance: none`, a chevron-down as an inline SVG background in ink-secondary (taken from the `$colors` token map, since a data URI cannot read a CSS variable), 16 px (`--spacing-4`) from the right and vertically centred, 24 px (`--spacing-icon`), and `padding-inline-end` of 16 + 24 + 8 px so the text never runs under it; in `forced-colors: active` it goes back to the native arrow (`appearance: auto`, no background image). The element stays a native `<select>`, so phones open the system picker. `field-select` is `field-input` plus `field-select-arrow`; this page styles `.input, .select` with `field-input` once and adds only `field-select-arrow` to `.select`, because the full mixin next to `.input` emitted the input rules twice and the page's styles went 246 bytes over the 5 kB component budget.
- **Desktop (from 1024 px):** the column is the tab pages' column, which fills the space next to the rail with 32 px margins, as More and Account (no 640 px cap on desktop). The shared action bar keeps `margin-block-start: auto`, so the page resets it to 0 there and Save sits right under the cards (found in the manual check on 2026-11-13; the shared component is unchanged).
- **The zone outside the list:** the info banner (no action) sits above the cards while the form's start is `defaulted`, so it goes after a save or Reload brings a listed zone. It is a state, not the result of an action, so it can show together with the one action banner (info first); only the action banners replace each other.
- **Saving:** Save shows `app-spinner`, the fields are `readonly`; a `role="status"` hidden line says "Saving…", as on onboarding.
- **Saved:** `ToastService.show('Saved.')`.
- Reused as is: `ScreenState`, `Skeleton`, `Banner`, `FieldError`, `StickyActionBar`, `Spinner`, `ToastService`, `CurrentUserService`, `errorMessageFor` / `errorToMessage`, `errorMessages`. Nothing shared changes except the one shell line.

## 7. Tests
- `tax-rules.spec.ts`: `isRateText` (digits, one dot, 3 decimals, 100 and 100.000 yes, 100.001 and 101 no, comma, `e`, minus, spaces, non-ASCII digits), `normalizeRate`, `rateValue`, `isZeroRate`, `taxNameErrors` (required only above 0, length, each allowed sign, curly apostrophe, digit, `é`), `taxRateErrors`.
- `us-time-zones.spec.ts`: exactly the 11 ids of `TimeZoneRules.SupportedIds`, Eastern first and the default; 11 different offset pairs; `matchTimeZone` for a listed id, Boise, Detroit, Indianapolis, Kyiv, an unknown id, a fixed `year`.
- `rate-input.spec.ts`: a typed bad key, a paste, an autocorrection-style replacement are put back with the caret; a good value reaches the model. **The comma** (2026-11-23): `8,25` typed key by key reaches the model as `8.25`; a pasted `1,5` reaches it as `1.5`; a `,` typed in the middle keeps the caret after it; `8.,` and `8,.` are put back like any bad change; a `,` that would break the rule (`100,5`, a fourth decimal) is put back. A page test types `8`, `,`, `25` in the Tax rate field and sees `8.25`, then Save sends `taxRate: 8.25`.
- `tax-and-time-zone-errors.spec.ts`: every row of section 6.
- `tax-and-time-zone.service.spec.ts`: the request body (`taxName` left out of the body at 0%, not `null`; the typed number), `busy`, `keep` / `drop`.
- `tax-and-time-zone-page.spec.ts`: loading and the skeleton after 300 ms, Couldn't load and Try again, the filled form, the first visit (0% and the disabled empty name), the 0% switch keeping the name, errors only after Save then live, focus on the first error, nothing sent while invalid, the alias with no banner, Kyiv with the banner, saved (toast, form from the answer, the banner gone), 400 per field, 409 and Reload, Couldn't save and Try again, 429, the draft kept on leaving and shown on the next open, dropped after save.
- `more-page.spec.ts` and the route: the row in "Settings" above Account, opens `/more/tax-and-time-zone` with the title "Tax and time zone".

## 8. Estimate
Estimated: **2.5 hours** (Roman, 2026-11-13).

| Task | Estimate | Actual | Size |
|---|---|---|---|
| 1.5-T2 (onboarding screen) | 3 h | about 3 h | server field + a new form page with service, validators, errors, route, ~30 tests |
| 1.4-T6 | 1.5 h | about 50 min | S |
| **1.8-T3** | **2.5 h** | **about 1 h 50 min** (21:15–23:05) | client only: a form page like onboarding, plus the rate input, the zone matching, the draft and the 409 banner; ~60 tests |

No server part, unlike 1.5-T2; the client part is bigger than onboarding's (more rules and states), so a little under 1.5-T2.

Actual: **about 1 h 50 min** (2026-11-13, 21:15–23:05), including the Design Note, the manual check and its two fixes; 40 min under the estimate.

## 9. Questions for the BA/QA intern
None.

## 10. Follow-up
- **Form width on desktop (team decision, not part of 1.8-T3):** on desktop the signed-in screens (More, Account, Tax and time zone) stretch fields and buttons to the full column width, because `page-column` has no cap at 1024 px and up (DESIGN.md and EXPERIENCE.md say nothing about forms on desktop). A shared cap for form screens (about 640 px) is for the team to decide.
