# Design Note: 1.8-T2. Design the Tax and time zone screen (P-23)
**Task:** [1.8-T2 Design the Tax and time zone screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/43) (Story 1.8 "Tax settings and time zone", #41)  
**Author:** Roman Melnychuk  
**Date:** 2026-11-13  
**Status:** approved by Roman on 2026-11-13, with changes: field errors after the first Save, then live (4.2, 4.4); the shared "Couldn't load" text (4.6); typed values kept in memory after Back (4.1); one question for the BA/QA intern (section 7); a mock-up with 7 frames (4.8); the 11 U.S. time zones confirmed by Nazarii, labels proposed (4.5); changed on 2026-11-23 after QA (TC-1.8-02): the decimal comma is taken as the decimal point (4.3, risk 2); updated on 2026-11-13 after Nazarii's PR #105: the ids match `TimeZoneRules`, U.S. aliases are matched by their UTC offsets (4.5), the error texts are agreed (section 7); estimate 1.5 h. Branch `task/tax-and-time-zone-design-#43` from `origin/main` (70b1f31).

Sources: Story 1.8 (`epics.md`); EXPERIENCE.md P-23, State Patterns, UX-9; DESIGN.md; M05 slides 5, 9–10, D7, D8; the 1.8-T1 Design Note (Nazarii, 2026-11-13); Roman's answers to the step 1 gaps and to the draft of this note (2026-11-13).

## 1. What this touches
Design only: this note and a static mock-up (`tax-and-time-zone-mockup.html`) for the client (D8). The screen is built in 1.8-T3 against the 1.8-T1 endpoint. Nothing in `src/` changes here.

What 1.8-T3 will touch (for the estimate and the reviewers):
- `features/more/more-page/more-page.ts`: `MORE_SECTIONS` gets the section "Settings" with the row "Tax and time zone". The Company profile task adds its row to the same list (merge conflict likely, small).
- A new `features/tax-and-time-zone/` (page, service, client rules, errors, routes) and a client copy of the time zone list.
- Shared UI reused as is: `app-banner`, `ToastService`, `app-field-error`, `app-sticky-action-bar`, `app-icon`.

## 2. Data flow
1. **Open.** More → "Tax and time zone" → `/more/tax-and-time-zone` (a child of the More route, so the More tab stays active). The page calls `GET /api/providers/{id}` (the id from `CurrentUserService`).
2. **Loaded.** The form is filled from `taxName`, `taxRate`, `timeZoneId`, and the page keeps `version`. If a draft is kept from an earlier visit (4.1, Back), the form shows the draft instead, with the `version` it was started from.
3. **Save.** The client rules run (section 4.4). If they fail, the errors show under the fields, focus goes to the first one, and nothing is sent. Otherwise `PUT /api/providers/{id}/tax-and-time-zone` with `{ taxName, taxRate, timeZoneId, version }`. While it runs, Save shows the spinner and the fields are read-only.
4. **Answer.** `200` → the form takes the values and the new `version` from the answer, and the toast says "Saved.". Errors → section 4.6 and 4.7.

## 3. Alternatives
### A. Tax rate: how to keep the rule
- **Option A: ignore a keystroke (or a paste) that would break the rule.** Pros: what Story 1.8 and EXPERIENCE.md ask ("no error message is needed"). Cons: needs input handling that works with phone keyboards and paste, and tests for it.
- **Option B: `type="number"` with `min`, `max`, `step`.** Pros: no code. Cons: browsers still let you type `1e5` or `150`, then show their own message or nothing; `step` validation gives no text in our style.
- **Option C: accept anything and show an error on Save.** Cons: against the story.

### B. Tax name: a wrong character
- **Option A: keep the character and show the error under the field at once.** Pros: the user sees why. Cons: an error shows on the first wrong keystroke, unlike every other field in the app.
- **Option B: keep the character; the error shows after the first Save, then follows the typing.** Pros: the same as every other field (sign-up, onboarding); the same text as the server code `profile.tax_name_invalid`. Cons: a wrong character is noticed only on Save.
- **Option C: ignore the keystroke, as for the rate.** Cons: a typed digit just vanishes with no reason given; the story says "ignored, no error" only for the rate.

### C. Time zone control
- **Option A: a native `<select>`.** Pros: the phone's own picker, accessible, works offline; EXPERIENCE.md prefers native pickers; 11 options fit. Cons: the open list can't be styled (it looks like the phone's picker).
- **Option B: a custom list in a bottom sheet.** Cons: more code and accessibility work for 11 items.

### D. The 0% switch and the typed name
- **Option A: at 0% the name field is emptied and disabled; if the rate goes back above 0 before Save, the name typed before comes back.** Pros: typing "0" on the way to "0.5" doesn't lose the name. Cons: one more rule to test.
- **Option B: empty it for good.** Cons: the name is lost when the rate passes through "0".

### E. Back with unsaved changes
- **Option A: keep the typed values in memory while the app is open.** Pros: the rule of slide 5 ("Back returns … without losing what the provider has typed"). Cons: a stale draft can meet a newer save from another device (then the `409` banner handles it).
- **Option B: a "Discard changes?" dialog.** Cons: not in the spec; one more tap.
- **Option C: drop the values.** Cons: against slide 5.

## 4. Chosen approach and why
### 4.1 Entry and layout
- More gets the section **Settings** with the row **Tax and time zone** (`list-row` with a chevron). The route is `/more/tax-and-time-zone` and the browser title is "Tax and time zone".
- **Header:** the Back arrow (accessible name "Back", 48 × 48 px, goes to More) and the title "Tax and time zone" (`typography.title`), as on slide 9. The shared header with the bell comes with Story 1.6 (#29); until then the page has its own header row, the same as the reset page's back link.
- **Style: Option B (Cards)** (Roman, 2026-11-13; UX-9 mentor lean on 2026-11-05). A grey page, two section headings in `typography.label` ("Tax", "Time zone"), each section a white card (`rounded.lg`, 1 px border), fields inside.
- **Save** is the only primary button, full width in the sticky action bar. From 1024 px the bar is a plain block right under the cards, and the content fills the column next to the rail with 32 px margins, as on More and Account (DESIGN.md: the 640 px cap is for tablets and Customer pages only; corrected in 1.8-T3 on 2026-11-13).
- **No asterisks:** every field is required (or disabled), as on onboarding (see question 2 of that note).
- **Back keeps what was typed** (decision E, Option A; the rule of slide 5, Roman 2026-11-13): leaving the screen with unsaved changes keeps the draft (name, rate, time zone and the `version` it started from) in memory, in a service that lives as long as the app (`providedIn: 'root'`). Opening P-23 again shows the draft. The draft is dropped after a successful save, after **Reload** on the `409` banner, and on sign-out. A page reload or closing the app loses it (no storage on the device). No "Discard changes?" dialog.

### 4.2 Tax name
- Label "Tax name", `autocomplete="off"`, placeholder "e.g. Sales tax" (changed from "Sales tax" in 1.8-T3 on 2026-11-13: a grey "Sales tax" in an empty field was read as a typed name during the manual check).
- Up to 30 characters (`maxlength="30"`, so the 31st character isn't typed; pasting longer text is cut at 30).
- Allowed: A–Z, a–z (lower case allowed, Roman's answer 7), the space and `- . , ' & / ( )`. The curly apostrophe `’` (the default on iPhone keyboards) is accepted and sent as typed; the server turns it into `'`.
- **A wrong character (a digit, `!`, `é`, an emoji):** stays in the field. Like every other field in the app (decision B, Option B), the error shows under the field after the first Save, in words with the alert icon, then follows the typing and goes away when the character is removed. Save is refused while it is there.

### 4.3 Tax rate
- Label "Tax rate" (with a hidden "in percent" for screen readers), `type="text"`, `inputmode="decimal"` (digits and the decimal separator on the phone keyboard: a point, or a comma when the phone's region uses one), `autocomplete="off"`. The "%" sign sits outside the field on the right, as on slide 9.
- **Rule:** digits and one decimal separator, a `.` or a `,`; at most 3 digits after it; the value from 0 to 100. **A comma is taken as the decimal point:** the field turns it into `.` as it is typed or pasted, so the user sees `8.25` and the rate is saved as 8.25% (QA TC-1.8-02: a phone with a decimal-comma region, such as Ukraine, Brazil, Spain or Poland, shows only `,` on the number keypad, and before this change the comma was ignored, so `8`, `,`, `25` gave `82`). A keystroke, a paste or a phone autocorrection that would still break the rule is ignored: the field keeps its previous value, no error text. Examples: `8,25` → `8.25`; `,5` → `.5`; `8.8755` → the 5 is ignored; `101` → the 1 is ignored; `8.,` → the second separator is ignored.
- **Shown without extra zeros:** when the field loses focus and after loading, `8.500` → `8.5`, `08` → `8`, `8.` → `8`, `.5` → `0.5`. So the server's `8.5` shows as "8.5", `8.875` as "8.875".
- **Sent** as a JSON number parsed from the typed text (`Number("8.875")`), never computed (Nazarii risk 6).

### 4.4 Saving
- **Required (on Save):**
  - rate empty → "Add a tax rate." under Tax rate (agreed, section 7);
  - rate above 0 and name empty (after trimming) → "Add a tax name." under Tax name (agreed, section 7).
  - Errors show from the first Save, then follow the typing (as on sign-up and onboarding), not on the first keystroke. Focus goes to the first field with an error.
- **0%:** when the rate is 0 (`0`, `0.`, `0.000`), the name field shows empty and is disabled, with the reason below it in meta text, ink-secondary, linked by `aria-describedby`: "Tax name is unavailable when the tax rate is 0%." (agreed with the BAs, Marta and Tanya, on 2026-11-16; DESIGN.md: a disabled control always has a one-line reason). The name is only hidden, not lost: if the rate goes above 0 before Save, the name typed before comes back (decision D), so typing "0.5" never wipes it. It is cleared for real only by the save: Save sends `taxName: null, taxRate: 0`, and the server stores `null`.
- **After sign-up** the server has one state for "no tax": the screen shows rate "0" and the name empty and disabled (Roman's answer 6). The Provider can save only the time zone. Typing a rate above 0 enables the name, and then the name is required.
- **Saved:** the toast "Saved." (6 s, above the action bar); the Provider stays on the screen; the form shows the values from the answer.

### 4.5 Time zone
- Label "Time zone", a native `<select>` with exactly the zones of the server's `TimeZoneRules`: the **11 U.S. time zones** (Nazarii confirmed on 2026-11-13; the ids below match `TimeZoneRules.SupportedIds` in PR #105). The client keeps a copy (IANA id → label) next to the page. A test or the review keeps them equal (Nazarii risk 7).
- **Labels (proposal), in the style of slide 10:**

  | IANA id | Label |
  |---|---|
  | `America/New_York` | Eastern Time (ET) |
  | `America/Chicago` | Central Time (CT) |
  | `America/Denver` | Mountain Time (MT) |
  | `America/Phoenix` | Arizona Time (MST, no daylight saving) |
  | `America/Los_Angeles` | Pacific Time (PT) |
  | `America/Anchorage` | Alaska Time (AKT) |
  | `Pacific/Honolulu` | Hawaii Time (HST) |
  | `America/Adak` | Aleutian Time (HST, daylight saving) |
  | `America/Puerto_Rico` | Atlantic Time (AST, Puerto Rico) |
  | `Pacific/Pago_Pago` | Samoa Time (SST) |
  | `Pacific/Guam` | Chamorro Time (ChST, Guam) |

  The order is the list order (the mainland from east to west, then Alaska, Hawaii and the territories). Eastern is first, so the default is also the first option.
- **A stored zone that is not on the list** (sign-up keeps any valid IANA id today) is handled in two ways:
  - **Same offsets as one of the 11** (U.S. aliases that browsers report: `America/Detroit`, `America/Indiana/Indianapolis`, `America/Kentucky/Louisville`, `America/Boise` and similar): the client compares the zone's UTC offsets on 15 January and 15 July of the current year (`Intl.DateTimeFormat` with `timeZoneName: 'longOffset'`) with those of the 11 zones, and the select shows the zone with the same pair, **with no banner**: Detroit, Indianapolis, Louisville → Eastern Time (ET); Boise → Mountain Time (MT). The 11 zones have 11 different pairs (for example Eastern −5/−4, Arizona −7/−7, Hawaii −10/−10, Aleutian −10/−9), so a match is never ambiguous. The stored zone changes only when the Provider saves (then the matched id is sent). This covers the deferred item of 1.8-T1 (review row B4) on the P-23 side; sign-up still stores the alias.
  - **No match** (a zone outside the U.S., for example `Europe/Kyiv`, or an id the browser doesn't know): the select shows **Eastern Time (ET)**, and the `banner-info` "Eastern Time is set by default. Please select the correct Time zone in Settings." sits at the top of the content until a save succeeds (Roman's answer 4). Saving stores the selected U.S. zone. The banner has no button (the select is right there).
  - A zone outside the U.S. with the same offsets as a U.S. one (for example `America/Toronto` → Eastern, `Australia/Brisbane` → Chamorro) is also preselected with no banner. The product is U.S. only, so this is accepted; the Provider can still change it.
- **The message after the first sign-in outside the U.S.** needs a sign-up change and is a follow-up task, not designed here (section 5, follow-up).

### 4.6 States
| State | What shows | Typed values |
|---|---|---|
| Loading | nothing for 300 ms, then a skeleton in the shape of the two cards (`surface-sunken` blocks); no Save | — |
| Couldn't load (any error of the `GET`) | `banner-danger` "Couldn't load. Check your signal and try again." with **Try again** (the shared text, as in Story 2.2, M12 slide 7); no form, no Save | a kept draft (4.1) stays in memory and shows once the load succeeds |
| Couldn't save (no connection, `500`, `429`) | `banner-danger` "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again** (sends again); `429` uses the existing "Too many attempts…" text | stay |
| Changed on another device (`409`) | `banner-warning` "This was changed on another device. Reload to see the latest." with **Reload** (the shared rule of EXPERIENCE.md, NFR-21; P-23 is the first screen that builds it) | stay until **Reload**, which loads the latest values and the new `version` and replaces them |
| Field errors (`400`) | the texts under the fields (4.7) | stay |
| Saved | toast "Saved." | the values from the answer |

After a failed action focus goes to the banner; the banner is replaced, not stacked.

### 4.7 Contract (from the 1.8-T1 Design Note, as is)
- `GET /api/providers/{id}` → `taxName` (string or `null`), `taxRate` (number, `0` = no tax), `timeZoneId`, `version`, plus the profile fields.
- `PUT /api/providers/{id}/tax-and-time-zone` with `{ taxName, taxRate, timeZoneId, version }` → `200` with the full profile and the new `version`.

| Code | Field | Shown | Text |
|---|---|---|---|
| `profile.tax_rate_required` | `taxRate` | under Tax rate | as the client rule (section 7) |
| `profile.tax_rate_invalid` | `taxRate` | under Tax rate (a server guard only: the field ignores such input, so the user almost never sees it) | "Enter a rate from 0 to 100, with up to 3 digits after the decimal point." |
| `profile.tax_name_required` | `taxName` | under Tax name | as the client rule |
| `profile.tax_name_invalid` | `taxName` | under Tax name | as the client rule |
| `profile.too_long` | `taxName` | under Tax name | "This is too long. Please shorten it." (existing) |
| `profile.time_zone_invalid` | `timeZoneId` | under Time zone (a server guard only: the select offers only the 11 zones, so the user almost never sees it) | "Pick a US time zone from the list." |
| `resource.changed_elsewhere` (`409`) | — | warning banner with **Reload** | existing text |
| `resource.not_found` (`404`), other | — | danger banner from `errorToMessage` | existing |

The texts of the new codes are added by Nazarii in `error-messages.ts` (1.8-T1); the client rules use the same texts, so one rule has one text whoever checks it.

### 4.8 Mock-up plan
One file, 7 frames side by side with captions (Roman, 2026-11-13): six at 360 px and one at desktop width.
1. Filled: "Sales tax", "8.25", Eastern Time (ET).
2. First visit: rate "0", the name empty and disabled.
3. Errors after Save: an empty rate ("Add a tax rate.") and a digit in the name.
4. A stored zone outside the list: Eastern pre-selected and the info banner.
5. Couldn't save: the danger banner, the typed values kept.
6. Changed on another device: the warning banner with **Reload**.
7. Desktop (1440 px): the nav rail and the filled screen.

## 5. Risks and impact
1. **Two lists.** The client copy of the zones can drift from `TimeZoneRules`; a zone offered but refused makes Save fail. 1.8-T3 copies the list from Nazarii's merged code and adds a test.
2. **Ignoring keystrokes on phones.** Android keyboards with autocorrect send composed input; the check must run on the resulting value (`input` event, with the previous value restored), not on `keydown`. 1.8-T3 tests paste and the decimal comma (the comma is turned into a point, see 4.3). A pasted `1,000` becomes `1.000`, which is 1%: a thousands separator makes no sense in a tax rate, so this is accepted.
3. **The shared version** (Nazarii decision E): a save on P-23 can make P-21 on another device show the conflict banner, and the other way round.
4. **The 409 banner is new.** P-23 builds it first; P-21 should reuse it, not copy it.
5. **A kept draft after Back** (4.1) can be older than a save made on another device; its `version` is the one it started from, so Save shows the `409` banner and **Reload** brings the latest values.
6. **No header from Story 1.6 yet.** The page's own Back row is replaced when the shared header lands.
7. **Merge with the Company profile task** in `MORE_SECTIONS` (both add a row).

**Follow-up task (not in 1.8-T1 or this task):** *Sign-up: store Eastern for a time zone outside the U.S. list and show the "Eastern Time is set by default…" message after the first sign-in.* Sign-up (`SignUpCommandHandler.ResolveTimeZone`) still keeps any valid IANA zone; it should use `TimeZoneRules` and store `America/New_York` for any other zone, and the app needs a way to know the zone was defaulted, so it can show the message once (Story 1.8, M05 slide 10). Until then P-23 shows the banner for a stored zone outside the list (4.5).

## 6. Technologies
None new. 1.8-T3 uses Angular 22 (Signal Forms, OnPush), SCSS with the existing tokens and mixins, Vitest. The mock-up is one static HTML file with inline CSS (the DESIGN.md token values), no scripts and no external links.

## 7. Questions for the BA/QA intern
1. **Error texts for the tax fields** (Story 1.8 and EXPERIENCE.md have none). **Answered:** the BA agreed the three texts on 2026-11-13, and Nazarii put them in `error-messages.ts` in PR #105. The texts:
   - the rate is empty on Save: "Add a tax rate.";
   - the rate is above 0 and the name is empty on Save: "Add a tax name.";
   - the name has a character that is not allowed (a digit, `!`, `é`): "Use only letters, spaces and - . , ' & / ( )."

   The same texts go to the server codes `profile.tax_rate_required`, `profile.tax_name_required` and `profile.tax_name_invalid` in `error-messages.ts` (1.8-T1), and they match Nazarii's.

## 8. Estimate
Estimated: **1.5 hours** (Roman, 2026-11-13): the Design Note and the static mock-up with 7 frames.

Comparison (Roman's tasks):

| Task | Estimate | Actual |
|---|---|---|
| 1.4-T6 | 1.5 h | about 50 min |
| 1.4-T5 | 2 h | about 2 h |
