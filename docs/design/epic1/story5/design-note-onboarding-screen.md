---
inputDocuments:
  - 'docs/design/epic1/story5/design-note-company-profile-endpoints.md' # 1.5-T1 (PR #87): the onboarding endpoint, field codes and rules
  - 'docs/design/epic1/story3/design-note-sign-up-session.md' # 1.3-T7: SignUpService and AuthService.setSession; actual time used for the estimate
  - 'docs/design/epic1/story3/design-note-sign-out.md' # 1.3-T6: actual time used for the estimate
# Also used, from origin/main: epics.md Story 1.5; EXPERIENCE.md P-02, Flow 1, Accessibility Floor; DESIGN.md Buttons.
# Outside the repo: the task prompt for 1.5-T2 (BA and mentor answers, quoted below) and _bmad-output/implementation-artifacts/deferred-work.md.
---

# Design Note: the onboarding screen P-02 (1.5-T2)
**Task:** [1.5-T2 Onboarding screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/27) (Story 1.5 "Minimal onboarding: business name and phone")  
**Author:** Roman Melnychuk   **Date:** 2026-11-11  
**Status:** approved by Roman on 2026-11-11, with changes: the Provider id comes from `ICurrentProvider` (decision 1); `text-action` gets a pressed state and `button-primary` a hover state, both shared (section 5); the component style warning budget goes to 5 kB (decision 8); the card on phones for onboarding only (team decision, decision 9); estimate 3 h. Branch `task/onboarding-screen-#27` from `feature/1.5-minimal-onboarding` (c08ff48, after PR #87).
**Progress:** server (`providerId` in `/api/me`), the onboarding screen, the shared pressed and hover states, the 5 kB budget and the card on phones done. Checks before the PR on 2026-11-11: `dotnet format`, build (0 warnings), `dotnet test` with the Compose database and Mailpit (658 passed, 0 skipped), no vulnerable packages; `npm run check` (lint, 618 tests, build with no budget warning), `npm audit --omit=dev` (0 vulnerabilities). Deliberate breaks: the old sign-up target `/` and Skip as a submit button each make tests fail. Docker Compose ran with `WEB_PORT=4300` (port 4200 is in a range Windows reserves on this machine). Browser check by Roman on 2026-11-11 (sign up → onboarding, empty and invalid Continue, valid Continue → the app, Skip for now with a second account, the saved profile in the onboarding response, Back after Continue does not return to onboarding; a reload keeps the session, sign-in not forced to onboarding, the card on phones): OK. Home tab (renamed Jobs later the same day), browser check by Roman on 2026-11-11: after Skip for now it shows "Welcome."; frank1 shows "Welcome, Frank's Heating." with one profile request after sign-in; a new sign-up with a 30-letter name wraps the word on a 360 px screen (Galaxy S8+) with no horizontal scroll; Home and More switch: OK. Jobs tab after the rename, browser check by Roman on 2026-11-11: frank1 opens `/jobs` with "Welcome, Frank's Heating."; the briefcase icon sits level next to More; `/home` goes to `/jobs`: OK. Moved to the `auth-card` layout on 2026-11-12 after #94 (1.4-T3 deleted `_auth-page.scss`); `$card-on-mobile` is gone, every signed-out page now shows the card on phones. Checks on 2026-11-12 after the merge of `feature/1.4-password-reset`: `npm run check` (lint, 46 test files, build with no budget warning; onboarding styles about 3.7 kB), `npm audit --omit=dev` (0 vulnerabilities), `dotnet format`, build (0 warnings), `dotnet test` with Docker (845 passed, 5 skipped as before), `openapi.json` and the generated client unchanged. Browser check by Roman on 2026-11-12 (Compose project `camp15`, fresh database): sign-in, sign-up and onboarding look the same at 360 px and on desktop (the card with the title inside; on a phone the buttons at the bottom outside the card, on desktop inside it); an empty Continue shows both errors; valid data lands on Jobs with "Welcome, Frank's Heating."; Forgot password opens its form; Jobs and More on desktop: OK.

Sources:
- Story 1.5: one screen with "Your business name" and "Your phone", **Continue** and **Skip for now**; an empty phone on Continue shows "Add your phone number"; after Continue or Skip the Provider lands on the Jobs tab; no tour or pop-up.
- BA (Marta, 2026-11-11): both fields are required on Continue. Title "Set up your business" and subtitle "Your customers see these on your estimates and invoices." agreed by Marta, waiting for Tanya.
- Mentors (client sync 2026-11-05): one look across the app; style B cards for clickable lists; a pressed state on every button; `*` on required fields instead of "(optional)"; an eye toggle on password fields.
- Goal: the client demo on 2026-11-12, 15:00: sign up → onboarding → the app.

## 1. What this touches
- **Server:** `GET /api/me` also returns `providerId`. `MeController` reads it from `ICurrentProvider` (the access token) and passes it in `GetMeQuery`; `GetMeResult` and `MeResponse` get the field; tests and `openapi.json` are updated, and the client is regenerated.
- **Client, new:** `features/onboarding/`: page (`onboarding-page`), `onboarding.service.ts` (sends the request), `onboarding-validators.ts` (client rules), `onboarding-errors.ts` (server errors → fields or form), `onboarding.routes.ts`, all with Vitest tests.
- **Client, changed:** `angular.json` (`anyComponentStyle` warning budget 4 → 5 kB, decision 8); `app.routes.ts` (the `/onboarding` route); `SignUpService` goes to `/onboarding` instead of `/` (and its tests); `styles/_auth-page.scss` gets options (decisions 8 and 9; replaced by `styles/_auth-card.scss` on 2026-11-12, see Progress); `styles/_fields.scss`: `text-action` gets a pressed state and `button-primary` a hover state (section 5, approved by Roman).
- **Not touched:** sign-in (it still goes to `/`), the provider shell, the More screen, the Company profile (P-21 is a separate task).

## 2. Data flow
1. **Sign-up succeeds** → `AuthService.setSession` → `SignUpService` navigates to `/onboarding` (replacing sign-up in the history, as now).
2. **`/onboarding`** is matched by a top-level route with `authGuard`, outside the provider shell: no tab bar, no header, the same page frame as sign-up. The page provides its own `CurrentUserService`, which reads `GET /api/me` when the page opens (as the shell does), so the page has `providerId`.
3. **Continue** (a submit button): the client rules run. Invalid → errors under the fields, focus on the first one, no request. Valid → `POST /api/providers/{providerId}/onboarding { businessName, phone }` (name trimmed). While it runs, Continue shows the spinner and is disabled, the fields are read-only and Skip is disabled.
   - `200` → navigate to `/` with `replaceUrl`, so Back does not return to onboarding. `/` opens the first tab, **Jobs**, with "Welcome, {business name}." (see "Addition: minimal Jobs tab"); the full Jobs home (P-03) comes with Epic 4.
   - `400 validation.failed` with errors on `businessName` or `phone` → each text from `error-messages.ts` under its field, until the field is edited (as on sign-up).
   - Anything else (`404`, `409`, `429`, `500`, no connection) → a danger banner with the text from `errorToMessage`; the typed values stay.
   - `/api/me` has not answered yet → the page asks it once more; still no id → the same danger banner ("Cannot reach the server…").
4. **Skip for now** (`type="button"`): no validation, no request; navigate to `/` with `replaceUrl`. The profile stays empty and `readyToSend` stays `false` (1.5-T1).
5. **Later sign-ins** go to `/` as now; onboarding is never forced. A Provider who opens `/onboarding` by hand sees the form again; saving it again is allowed by the endpoint.

## 3. Alternatives
### Decision 1: where the client gets the Provider id
- **A. Add `providerId` to `GET /api/me` (chosen).** The client already reads `/api/me`; one more field.
- B. Decode the JWT on the client (`provider_id` claim). Rejected: the token's contents become a client contract, and the prompt rules it out.
- C. Add `providerId` to the sign-up response. Rejected: works only right after sign-up, and the shell would need it from `/api/me` anyway later.

On the server, the id comes from `ICurrentProvider` (the `provider_id` claim of the access token; Roman's decision, 2026-11-11). `/api/me` always has a token, and `OnTokenValidated` already rejects a token without a valid `provider_id`, so the value is trusted. That needs no extra query and does not bypass the Provider isolation filter, as `IAccountService.FindProviderIdAsync` would (it uses `IgnoreQueryFilters` for sign-in and refresh, which have no token yet). It is also exactly the id that `/api/providers/{id}` accepts. `MeController` reads it next to the user id and passes both in `GetMeQuery`; the handler returns it in `GetMeResult`.

### Decision 2: where the page lives
- **A. `/onboarding`, top level, `authGuard`, outside the shell (chosen).** "One screen with two fields": no navigation to leave by.
- B. A child of the shell. Rejected: the tab bar would show, and leaving through a tab would look like a third way out.

The shell provides `CurrentUserService` only to its own children, so the page lists it in its own `providers`: a separate instance, created and destroyed with the page.

### Decision 3: the Skip for now button and its place
**Skip for now** is a text button (DESIGN.md "Text button") under **Continue** in the sticky action bar, full width, so both actions are in the thumb zone and Skip is clearly the lesser one. DESIGN.md allows at most one primary and one secondary in the bar; a text button is neither, so this keeps one primary button on the screen.

## 4. Chosen approach and why
1. **Provider id:** `providerId` in `/api/me`, from `ICurrentProvider` (decision 1).
2. **Where:** `/onboarding`, `authGuard`, outside the shell, with its own `CurrentUserService` (decision 2).
3. **When:** right after a successful sign-up only (`AFTER_SIGN_UP_PATH = '/onboarding'`). Not forced on later sign-ins (D7: onboarding can be skipped).
4. **Continue / Skip:** as in section 2. Both land on `/`, which opens the Jobs tab (see "Addition: minimal Jobs tab").
5. **Fields and errors:**
   - Title "Set up your business", subtitle "Your customers see these on your estimates and invoices." (Marta OK, waiting for Tanya).
   - "Your business name": `autocomplete="organization"`. "Your phone": `type="tel"` (phone keypad, EXPERIENCE.md Interaction Primitives), `autocomplete="tel-national"`, placeholder `(555) 234-5678`.
   - Both are required on Continue (BA, Marta, 2026-11-11; the server already returns `profile.business_name_required` and `profile.phone_required`). **No asterisk:** every field on the sign-up and sign-in pages is required too and none has one; the asterisk rule (UX-DR47, mentors 2026-11-05) is for forms that mix required and optional fields, such as the Company profile.
   - Client rules mirror the server (`CompanyProfileRules`), and the client errors use the **same texts** as the server codes (`errorMessageFor`), so the user sees one text per rule whoever checks it:
     - name empty after trim → "Add your business name"; longer than 30 after trim → "This is too long. Please shorten it.";
     - phone empty → "Add your phone number" (the Story 1.5 text); otherwise, after removing spaces, `( ) - .` and a leading `+1` or `1`, exactly 10 digits with the area code and the exchange starting with 2–9 → else "Enter a 10-digit US phone number, like (555) 234-5678.".
   - Errors show from the first Continue on, then follow what is typed (as on sign-up). **Skip for now never validates.**
6. **Style rules (mentors 2026-11-05), checked for this screen:**
   - One look: the same title, lead, labels, inputs, banner and sticky bar as sign-up and sign-in, from the same `auth-card` mixin (since 2026-11-12, see Progress). ✔ On phones and tablets all of them show the card.
   - Style B cards: no lists on this screen. n/a
   - Pressed state: Continue uses `button-primary` (`:active` → `primary-pressed`) ✔. **Skip for now** uses `text-action`, which had only `:hover`: no press feedback on a phone → fixed in the shared mixin (section 5).
   - Asterisk: all fields required, so none (point 5). ✔
   - Eye toggle: no password field. n/a
7. **Deviations in existing screens:** listed in section 5, not changed here.
8. **Styles and budget:** the deferred item says the `auth-page` mixin takes about 3.95 kB of the 4 kB `anyComponentStyle` warning budget per page (8 kB is the error limit), and sign-in fits with about 50 bytes to spare. A third full copy plus the Skip rule would go over the warning. Plan: give the mixin two options, `$password: true` (the Show/Hide field rules) and `$switch: true` (the "Already have an account?" line), both on by default, so **sign-up and sign-in compile to exactly the same CSS** and onboarding turns both off (about 0.4–0.5 kB less, to be measured with `ng build`). Moving the layout into global styles (the deferred item itself) changes the other pages, so it stays in deferred work.
   **Measured (`ng build`):** onboarding fits under 4 kB. But the shared pressed and hover states (section 5) add about 150–190 bytes to every page that includes `auth-page`: sign-in 4.19 kB, sign-up 4.15 kB, over the 4 kB warning. **Decision (Roman, 2026-11-11):** raise the `anyComponentStyle` warning budget to **5 kB** on purpose, as the deferred item allows ("or set a deliberate component style budget"); the 8 kB error limit stays. The move into global styles stays open in `deferred-work.md` (entry updated).
9. **Card on phones (team decision, 2026-11-11):** on phones and tablets onboarding looks like the desktop card: the grey page, a white card with a border and rounded corners, and the sticky action bar with Continue and Skip for now still full width at the bottom. For now only onboarding; Andriy moves the other pages later. The `auth-page` mixin gets `$card-on-mobile` (default `false`). Below 1024 px it makes the content column the card (not the form, because the form also holds the sticky bar), 16 px from the screen edges and capped at the content width on a tablet; an `auto` bottom margin keeps the bar at the bottom when the card is short. From 1024 px the existing desktop card applies unchanged. **Superseded on 2026-11-12:** #94 moved every signed-out page to the `auth-card` mixin (the card on phones for all) and closed the deferred item of decision 8; onboarding uses it too and `$card-on-mobile` is gone. **Checked (2026-11-11):** sign-up and sign-in compile to exactly the same CSS as before (compared with `sass` output); onboarding is about 4.2 kB, under the 5 kB warning budget, and `ng build` shows no budget warning.

## 5. Risks and impact
### Deviations in the existing screens (for Roman to tell the team; 1 and 2 are fixed by the shared changes below, the others are not changed here)
Compared: `sign-up-page`, `sign-in-page`, `styles/_auth-page.scss`, `styles/_fields.scss`, against the mentor rules of 2026-11-05.
1. **`text-action` has no pressed state** (`_fields.scss`): only `:hover` underlines it. On a phone, tapping "Sign in", "Create an account", "Forgot password?" and Show/Hide gives no feedback. The same mixin is used outside the auth pages: the More screen (Sign out) and the banner action (Resend confirmation).
2. **The `:hover` underline can stick on touch screens** after a tap (mobile browsers keep `:hover` until the next tap elsewhere), so the only feedback today appears late and stays. Fix together with 1: `:hover` only under `@media (hover: hover)`.
3. **The verify-email page copies the auth layout by hand** instead of using the `auth-page` mixin. It looks the same today but can drift; a third layout source next to the deferred item. Fixed by #94 (1.4-T3): Verify email uses `auth-card` now.
4. Checked, no deviation: the primary button has `:active`; a busy primary keeps its blue on purpose (busy, not unavailable); Show/Hide has the eye icon and a word; all fields are required and none has an asterisk (point 5 of section 4); no lists, so style B does not apply.

### Shared style changes in this task (approved by Roman, 2026-11-11)
1. `text-action` in `_fields.scss`: `&:active { color: var(--color-primary-pressed); background-color: var(--color-primary-tint); }`, and the underline only under `@media (hover: hover)`. This fixes deviations 1 and 2 on the other screens too (sign-up, sign-in, More, the banner action): they get the pressed state, nothing else changes.
2. `button-primary` in `_fields.scss`: `primary-pressed` on `:hover` under `@media (hover: hover)`. The primary button did not react to the mouse at all; on touch screens nothing changes. It applies to every primary button (sign-up, sign-in, verify email, onboarding).

Roman tells the team about both.

### Other risks
- **The Jobs tab is minimal.** It shows only the title and the greeting; the full P-03 (New Estimate, "Needs you" cards, the Job list) comes with Epic 4. Said in the demo and in the QA handoff.
- **`/api/me` contract change:** additive (a new field), so older clients are not affected. `openapi.json` is regenerated; the new doc comments are one line each (CI compares the file).
- **The email-unverified banner is not on this screen** (it lives in the shell). It shows on the next screen. Acceptable: one screen, one task.
- **Closing the tab on onboarding** skips it for good: it is never forced again (D7). The name and phone can be added later in the Company profile (P-21, separate task).
- **A slow `/api/me`:** if Continue is tapped before it answers, the page waits for one more `/api/me` before sending (section 2, step 3).

## 6. Technologies
Angular 22 Signal Forms (`form`, `schema`, `validate`, `submission`, server errors as `ValidationError.WithFieldTree`, as on sign-up); the NSwag client `ProvidersClient.completeOnboarding` and `MeClient.getMe`; xUnit with `ApiFactory` and NSubstitute; Vitest.

## 7. Questions for the BA/QA intern
1. Tanya: OK for the title "Set up your business" and the subtitle "Your customers see these on your estimates and invoices."? Until then the texts stay as agreed with Marta.
2. Marta/Tanya: EXPERIENCE.md (Accessibility Floor) says "Required fields are marked with an asterisk (*)" without limiting it to mixed forms. We read it, like the sign-up and sign-in pages, as a rule for forms that mix required and optional fields. Please confirm, or the asterisk goes on every required field in the app (a team-wide change).

## 8. Estimate
Comparison with my finished tasks (actual times):

| Task | Actual | Server | Client |
|---|---|---|---|
| 1.3-T7 part 2 | about 1 h incl. Design Note and browser check | 3 XML comments, regenerate | 1 injection + 1 call, ~4 changed tests |
| 1.3-T6 sign out | about 2.5 h incl. Design Note and browser check | 1 handler, 1 endpoint, tests | 1 service method, listener, guard line, button, ~20 tests |
| **1.5-T2** | about 3 h incl. Design Note, browser checks, the Jobs tab and QA (team discussions about Home/Jobs and the slide not counted) | 1 field through handler, DTO, tests, `openapi.json` | a new form page with service, validators, errors, route, ~30 tests; 2 shared style changes |

The server part is about the size of 1.3-T7 part 2 (about 1 h with its checks). The client part is bigger than 1.3-T6: a whole form page, though it copies the sign-up page's structure. Draft from this comparison: about 4 h (server 1 h, client page and tests 2.5 h, checks and browser run 0.5 h).

Estimated: **3 hours** (Roman, 2026-11-11).

Addition, the minimal Jobs tab: about **1 hour** more (a page, an icon, a route, a shared style mixin, tests and docs; the size of 1.3-T7 part 2, about 1 h), including the rename from Home to Jobs.

## Addition: minimal Jobs tab
Story 1.5 says Continue and Skip for now land on the Jobs tab with "Welcome, {first name or business name}." (EXPERIENCE.md P-03 first run), but no such tab existed, so `/` opened More. The tab is called **Jobs**, as in EXPERIENCE.md UX-1 and the client's decision M05 D1 (2026-11-05: the tab bar Jobs, Calendar, Customers, More). The team first named it Home, then dropped that name later the same day (team decision, 2026-11-11), so the spec stays as it is. Nazarii asked for a primitive version in this PR, which he may replace with the full screen later, so it stays small:
- `features/jobs/` with one page and the route `jobs` in `PROVIDER_ROUTES`, tab `{ label: 'Jobs', icon: 'jobs', order: 1 }`. `/` opens it through `firstTabUrl`, so `AFTER_ONBOARDING_PATH` and sign-in stay `'/'`. A new outline `jobs` icon (a briefcase) in the style of the others.
- Content: the screen title "Jobs" on top (EXPERIENCE.md Header: the screen title on every Provider screen; the same `h1 .title` as "More" on the More page), and the route title (browser tab) "Jobs". Under it the greeting "Welcome, {business name}." (or "Welcome.") as a subtitle, then "Start with your first Estimate." as secondary text. No New Estimate, no "Add a customer first", no "Needs you" cards, no bell (Story 1.6, #29).
- The name comes from the existing `GET /api/providers/{id}`, with the id from the shell's `CurrentUserService`; no server change. `CurrentUserService` gets one additive read-only signal, `loaded` (true once the first `/api/me` answered or failed), because today a failed `/api/me` cannot be told apart from one still loading and the page would stay blank. No name (Skip for now), a failed profile request or a failed `/api/me` → "Welcome." with no error banner: the greeting is not critical. While loading, nothing is shown under the title (UX-DR37: nothing for the first 300 ms); no skeleton.
- One style with the More page, reused, not copied: the More page's column (`.page`), title (`.title`) and secondary text (its `.empty` rule) move into a shared mixin `styles/_tab-page.scss`, which both pages include; the More page compiles to the same CSS as before (checked by comparing the `sass` output). The greeting is the only new rule (body text in the primary ink colour); it wraps anywhere, so a 30-character name without spaces wraps on a 360 px screen with no horizontal scroll.
- `deferred-work.md` gets a line: the Jobs page is a placeholder for the full P-03 (Epic 4).
