---
title: '1.7-T2 Build the Company profile screen and connect it to the server'
type: 'feature'
created: '2026-11-13'
status: 'done'
baseline_commit: '244ae12f44c8f78a6c41d8379b72e89366f42bd7'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story7/design-note-company-profile-screen.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider cannot see or edit the Company profile, add a business email or manage the logo; More has no row for it, although the endpoints exist (1.5-T1, 1.7-T1, 1.7-T4).

**Approach:** Implement the approved design note (choices 1.A, 2.C, 3.B, 4.B, 5.A, 6.A) as client code only: "Company profile" row in More, route `/more/company-profile`, a page that loads the profile and a form that edits and saves it. The logo is staged and sent with Save. A session draft keeps typed data on ← Back.

## Boundaries & Constraints

**Always:**
- Fields: Business name\* (1–30), Phone\* (10 US digits; one, or two with **+ Add phone**; **Remove** on the second), Address (≤ 100, cleaned, same character set as the server), Company email (trimmed, ≤ 254, optional, same format check as sign-up; pre-filled from the API, changeable and clearable), Logo. Required fields have \*, no "(optional)" text. Errors show after the first Save, then follow typing; focus goes to the first error.
- Logo: JPG or PNG only; `prepareLogo` shrinks to ≤ 512 px per side in the same format (drops metadata), result ≤ 1 MB. **The hint says "up to 1 MB"**: the server limit since 1.7-T4. The "2 MB" in the request is outdated; the principle "shown limit matches the server" wins. Initials when there is no logo. A refused file shows its reason under the logo card and is not staged.
- Save: validate → `PUT /api/providers/{id}` with the last `version` if a field changed → staged logo `PUT`/`DELETE …/logo` → on success: new form values, staged logo and draft cleared, "Saved." toast (shell `ToastService`, 6 s), Documents-header preview (saved profile; only after the first save in this visit). Nothing changed: nothing sent, "Saved." shows.
- Failures keep everything typed and staged: `400` fields under each field (`businessName`, `phones[n]`, `address`, `email`, `logo`); network or server error (no connection, `500`, a 5xx from a proxy): danger banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**, resuming at the failed step (a saved profile is not sent twice); other failure (`404`, `429` on the profile step): the banner with the code's text; `409` on any step: "This was changed on another device. Reload to see the latest." with **Reload** (drops the draft, rebuilds the form). **Exception, a lost response (1.7-T3):** on a `409` of the profile step the service reads the latest profile (`GET`); if its fields are what was typed, the save counts as done (the form takes that profile, a staged logo goes on with its version, "Saved." shows); a different profile or a failed read keeps the conflict banner; `429` on the logo: its text under the logo card.
- Load: nothing for 300 ms, then a five-card skeleton; "Couldn't load" with **Try again** (`<app-screen-state>`, `rxResource` like Jobs).
- Draft: in-memory service provided by `ProviderShell`; written when the form is destroyed with changes or a staged logo (values, prepared file, `version`); restored only for the same `version`; cleared by Save, Reload and sign-out; never `localStorage`.
- Toast must not cover content: the form ends with bottom space = one toast height + `--spacing-4` (3 lines at 360 px and 200% zoom), always present; after the first successful save the preview scrolls into view with the same `scroll-margin-block-end`. No change to `ToastService` or the shell layout.
- 48 px targets, errors linked by `aria-describedby`, `*` hidden from readers (`required` is set). Texts come from `error-messages.ts`; new UX texts (logo and address) are provisional, as listed in design note §7.
- `nginx/default.conf.template`: `img-src` gets `blob:`.

**Never:**
- Server, contract or generated-client changes; changes to `ToastService`, `<app-sticky-action-bar>` or the shell layout; Tax settings (1.8), Account, tap-to-call phones, real Documents; a live preview from typed values; `localStorage`; the logo changing before Save; server-side metadata stripping.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open | `GET` ok, phones `5125550147` | Fields filled, phone `(512) 555-0147`, email pre-filled, no preview | skeleton after 300 ms |
| Load fails | `GET` error / network | "Couldn't load" + Try again reloads | N/A |
| Edit field only | name changed | one `PUT`, toast, preview shows | N/A |
| Logo only | PNG chosen | only `PUT …/logo` with the `version` of the profile read, new `logoUrl` | field error under logo |
| Both | field + logo | profile `PUT`, then logo with the new `version` | second step fails: banner; Try again sends only the logo |
| Nothing changed | Save | no request, "Saved." | N/A |
| Email cleared | email emptied | `PUT` with email empty → `null` | N/A |
| Bad email / address | `abc`, `#` | field error after first Save; server `400` text under the field (address may have two) | focus first error |
| WebP / HEIC / > 1 MB after shrink | file chosen | reason under the logo card, nothing staged | N/A |
| Remove logo | existing logo | staged removal; with Save → `DELETE …/logo` | N/A |
| Back and return | typed text, same `version` | form restored from the draft | older `version` → draft dropped |
| Network failure | offline Save | danger banner + Try again, data kept | N/A |
| `409` | stale `version` | "changed on another device" + Reload | Reload rebuilds from the server |
| Lost response | first `PUT` saved, answer lost; the retry gets `409`; `GET` returns what was typed | counted as saved: "Saved.", the staged logo goes on with the latest `version`, no second `PUT` | `GET` shows other values or fails: the conflict banner |
| Server error | `500` or another 5xx on any step | the "Couldn't save" banner + Try again, data kept | N/A |
| Logo `429` | too many uploads | text under the logo card | N/A |

</frozen-after-approval>

## Code Map

Client paths are under `src/client/src/app/`.
- `features/onboarding/` — reuse: `onboarding-validators.ts` (`normalizePhone`, name/phone errors, `BUSINESS_NAME_MAX_LENGTH`), `onboarding-errors.ts` (problem → field mapping pattern), `onboarding-page` (Signal Forms `form`, `FormRoot`, `focusBoundControl`, `prepare`/`submitted` pattern; `auth-card`/`fields` SCSS mixins). Do not change; extract shared code only if trivial.
- `features/auth/shared/auth-validators.ts` — `isValidEmail`/`emailErrors` (sign-up format; `EMAIL_MAX_LENGTH` is 256, the profile needs 254 and the `Profile_email_invalid` text) and `errorMessages`.
- `features/jobs/jobs-page/jobs-page.ts` — pattern: `rxResource` keyed on `CurrentUserService.user().providerId`, `screenStateOf`, Try again reloads `/api/me` or the profile.
- `shared/ui/` — `screen-state`, `skeleton`, `banner` (`actionLabel`, `(action)`, `focus()`), `field-error`, `sticky-action-bar`, `toast/toast.service.ts` (`show`, 6 s; outlet is `position: fixed` above the action bar), `icon` (no upload icon: text buttons only).
- `api/generated/api-client.ts` — `ProvidersClient.getProvider`, `updateProvider(id, UpdateProfileRequest{businessName, phones, address, email, version})`, `uploadProviderLogo(id, FileParameter{data, fileName})`, `removeProviderLogo(id)`; all answer `ProviderProfileResponse` (`email`, `version`, `logoUrl`, 15-min link). `api/error-messages.ts` has every code text; logo hint text there says 1 MB.
- `features/more/more-page/more-page.ts` — `MORE_SECTIONS`: add `{label: 'Company profile', path: '/more/company-profile'}` above Account; `more-page.spec.ts` asserts the single Account row. `features/more/more.routes.ts` — add lazy route `company-profile`, `title: 'Company profile'` (header title and Back come from the route).
- `layout/provider-shell/provider-shell.ts` — add the draft service to `providers` (cleared with the shell on sign-out). `layout/provider-shell/screen-header` — Back via `AppHistoryService`; no change.
- New `features/company-profile/`: `company-profile.routes.ts`, `company-profile-page/`, `company-profile-form/`, `company-profile.service.ts` (+spec), `company-profile-errors.ts`, `company-profile-validators.ts`, `logo-image.ts` (`prepareLogo`, `initialsOf`), `company-profile-draft.service.ts`, `document-preview/`; `shared/formatting/phone.ts` (`formatPhone`, + spec).
- `nginx/default.conf.template` (client root `src/client/nginx/`) line 22: `img-src 'self' data: blob: ${BLOB_ORIGIN}`.
- Test pattern: `onboarding.service.spec.ts` (`TestBed` with stubbed `ProvidersClient` and `CurrentUserService`); jsdom has no canvas/`createImageBitmap`: mock them in `prepareLogo` tests.

## Tasks & Acceptance

**Execution:**
- [x] `shared/formatting/phone.ts` + spec -- `formatPhone('5125550147')` → `(512) 555-0147` -- shown in fields and preview
- [x] `company-profile-validators.ts`, `-errors.ts` + specs -- name/phones/address/email rules (address clean + charset, email ≤ 254), 400/409/network/429 mapping to field, banner or logo errors
- [x] `logo-image.ts` + spec -- `prepareLogo` (type check, decode, ≤ 512 px canvas, same format, ≤ 1 MB, EXIF orientation applied), `initialsOf`; mocked canvas
- [x] `company-profile.service.ts` + spec -- Save sequence with last `version`, resume at the failed step, staged logo `PUT`/`DELETE`, nothing-changed path; the 409 after a lost response and the 5xx rule (1.7-T3)
- [x] `company-profile-draft.service.ts` + spec; `provider-shell.ts` -- in-memory draft with `version`, cleared on Save/Reload
- [x] `company-profile-page` (load, skeleton, error, Reload on 409) and `company-profile-form` (cards, phones, email, logo card, banners, sticky Save, toast, bottom space, scroll preview) + `document-preview` + specs
- [x] `company-profile.routes.ts`, `more.routes.ts`, `more-page.ts` + specs -- row and route
- [x] `nginx/default.conf.template` -- `blob:` in `img-src`
- [ ] Manual check at 360 and 1024 px and 200% zoom with the toast on screen

**Acceptance Criteria:**
- Given More, when the user taps "Company profile", then the screen opens with ← Back and the profile filled in.
- Given a saved change, when Save succeeds, then "Saved." shows for 6 s and no text, field, button or the preview is stuck under it.
- Given typed data, when the user taps ← Back and returns, then the data is still there; after Save or Reload it is not.
- Given `npm run check` in `src/client`, then format, lint, tests and build pass.

## Implementation Notes

- **Logo calls take no version** (client method, design note): the matrix row's "with the `version` of the profile read" is read as "after the profile step, with no version"; the service takes the new `version` from every answer for the next call.
- **Resume after a half-saved step:** the form compares what is typed with the last profile the server confirmed, so Try again after a saved profile and a failed logo sends only the logo.
- **Desktop end space:** toast height + `--spacing-5` from 1024 px (the toast sits 24 px from the bottom there); `scroll-margin-block-end` of the preview adds the bar heights below 1024 px.
- **API sends `null`** for a missing logo, address and email although the generated types say `undefined`: the form treats both as empty (tested).
- **Texts:** shared texts kept (no trailing period; the boards have one). The second-phone label "Second phone" and the Remove button's `aria-label` are new wording. Logo hint "JPG or PNG, up to 1 MB" (the boards say 2 MB).
- **Verified (re-run here):** `npm run check` in `src/client` passes: 1001 tests (912 before), one build warning (`company-profile-form.scss` 5.63 kB over the 5 kB style budget, error limit 8 kB). The subagent also drove it in the Browser pane against a mock API at 360 and 1024 px.
- **Not done:** the manual check at 200% zoom, two real browsers for `409`, offline, WebP/HEIC/5000 px files in a real browser, `blob:` in the CSP on staging (the task "Manual check…" stays open for the human).

## Spec Change Log

- **2026-11-16, human request after the build: fold 1.7-T3 into this spec.**
  - Triggered by: the working tree already had the lost-response `409` handling and the 5xx-as-network rule (`company-profile.service.ts`, `company-profile-errors.ts` and their specs), written outside this build, with the design note updated (section 2, Failures and Verification). There is no separate spec for 1.7-T3.
  - Amended: the failure bullet in Always, two matrix rows (lost response, server error), the service task. Known-bad state avoided: shipped behaviour with no frozen intent and no matrix row, so a later review would flag it as unspecified.
  - KEEP: the comparison rules (`fieldsMatch`: phones as 10 digits, empty address or email equals none, email trimmed) and that a failed `GET` keeps the conflict banner.
  - Verified here: service tests for equal, different and unreadable latest profile and for a non-409 failure; error tests for 500 and 502–504; `npm run check` passes. Form tests (`company-profile-form.spec.ts:727` onward) cover the lost-response success path, a differing latest profile and a failed `GET`.

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap). Findings that several layers filed are one row.

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| 1 | CI `web-image` check greps `img-src 'self' data: https://files.example.com;`; with `blob:` added it no longer matches | high | patch | Verified at `.github/workflows/ci-cd.yml:213`: the rendered CSP is now `… data: blob: https://…`, so the step would fail. Fixed: the grep expects `blob:`. |
| 2 | Nothing tests that `ProviderShell` provides `CompanyProfileDraftService` (specs provide it themselves) | medium | patch | Verified: `provider-shell.spec.ts` had no reference; without the provider the form throws `NullInjectorError` in production. Fixed: a shell test (resolves from the route injector, not in root). |
| 3 | `revokeObjectURL` never asserted | low | patch | Verified in the form spec: the mock is never inspected. Fixed: a test (remove, destroy). |
| 4 | Doc comment names `rate.limit_exceeded`, the code is `rate_limit.exceeded` | low | patch | Fixed in `company-profile-errors.ts`. |
| 5 | Logo problems that are not `validation.failed` with `logo` or `429` fall to the generic banner | false | rejected | The server returns the logo codes only as `validation.failed` with field `logo` (`DependencyInjection.cs:44`, `UploadLogoCommandHandler`), including the request-size refusal. |
| 6 | "Try again" on non-retryable banners (404, unknown) | low | rejected | A retry is harmless and the spec says "other failures: the banner with the code's text"; a retry flag adds a branch for no named harm. |
| 7 | A save in flight when the user leaves: no toast, draft from the pre-save state | low | rejected | A successful save raises `version`, so the stale draft is dropped on return; a failed save keeps the typed data, which is wanted. Rare, and the fix adds branches. |
| 8 | `onLogoChosen`: no sequencing, no pre-decode size cap, no busy state; a pick finishing after Save | low | rejected | Needs two picks during a decode; a late pick only stages a logo the user can save. Huge photos are accepted risk 3 of the design note. |
| 9 | `typeof URL.createObjectURL` / `scrollIntoView?.` are jsdom workarounds | false | rejected | Both exist in every supported browser; the guards never change what a user sees. |
| 10 | Toast height is copied between `toast-outlet.scss` and the form by convention | low | rejected | Accepted in the design note (risk 8): the space follows the toast's size on purpose, checked by hand. |
| 11 | Accessibility: "Logo" label not a group, `aria-describedby` only on two buttons, tile says "Your logo" over initials, hidden input unnamed | low | rejected | The hidden input (`hidden`) is not in the accessibility tree; the error is linked to the control that opens the picker; the rest is cosmetic with no named user harm. |
| 12 | "Saved." and the preview show when nothing was sent; saved address not cleaned before comparing | false | rejected | The frozen spec says nothing changed: nothing sent, "Saved." still shows. The server stores the cleaned address, so the saved one is already clean. |
| 13 | Unknown field errors dropped when a known one exists; focus before the errors are applied | false | rejected | A tested pattern (onboarding); the unknown ones have no field to show under. |
| 14 | Address rules strict, no hint | false | rejected | The error text lists the allowed characters; the rule mirrors the server (decision of 1.5-T1). |
| 15 | Limits duplicated by hand (`LOGO_HINT`, lengths) | low | rejected | The same pattern as `BUSINESS_NAME_MAX_LENGTH`; a server change shows as a server error under the field. |
| 16 | Second phone equal to the first is not checked | low | rejected | No rule in the spec or on the server (grep: none); a product decision, not a defect of this change. |
| 17 | Weak `localStorage` assertions; missing destroy-in-flight and double-pick tests | low | rejected | Follows rows 7 and 8. |
| 18 | Form editable while Reload re-reads; raw compare marks a reformatted phone dirty | low | rejected | A short window, and a needless draft only restores the same text on return. |
| 19 | `createObjectURL` may throw | false | rejected | It does not throw for a `File` in the browsers in scope. |

Pass 2 (a second, external review; the human chose six fixes, all made):

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| 20 | `createImageBitmap` with `imageOrientation` rejects a valid JPG in a browser that does not take the option | medium | patch | Fixed in `logo-image.ts`: decode again without options before refusing; test added. |
| 21 | Reload cleared the draft and typed values at once; a failed read lost them | medium | patch | Fixed: `reloadLatest()` only emits; the form drops the draft and rebuilds when the new profile arrives; form and page tests changed. |
| 22 | A logo decode that ends during Save is cleared silently by `onSaved` | low | patch | Fixed: the result is ignored while `saving()`; test added. (Supersedes row 8 for this case.) |
| 23 | No test that the fields are read-only while saving | medium | patch | Test added to the busy-state test (`readOnly` true while saving, false after). |
| 24 | Staged `{ kind: 'remove' }` not tested through Back and return at form level | low | patch | Test added in the draft tests (restored, Upload logo shown, Save sends `DELETE`). |
| 25 | `blob:` in the CSP is not explained next to the `img-src` notes in Bicep and the READMEs | low | patch | Notes added in `container-apps.bicep`, `README.md`, `infrastructure/README.md`. |


## Design Notes

Alternatives, risks and the texts for the BA/QA are in the design note (§3, §5, §7); not redone. Defaults taken for its open questions: keep the shared name/phone texts, a **Remove** text button on the second phone, initials only in the preview, the draft is in memory only (lost on reload).

**Visual design (human-chosen, 2026-11-13):** the canvas "Company profile, option B" (the artifact https://claude.ai/artifact/2k7RmdCTm7sVjqQFmCmvdt, boards `Profile-B-*`; not copied into the repo). Follow them for layout, using the project's tokens and shared components instead of the hex values: five white cards (radius 16, padding 16, gap 12) on the subtle grey page, one field per card, 56 px inputs, label above with `*`; **+ Add phone** text button under the phone input; logo card with a dashed 88 px "Upload logo" button and the hint, or a 56 px logo/initials tile with **Replace logo** (blue) and **Remove logo** (danger) text buttons; preview card "How it looks on your documents" (48 px logo or initials, bold name, then phones, address, email); danger banner for save failures, warning banner for the 409; the form column is full width on a phone and a 640 px column on tablet/desktop, where **Save** is a full-width button at the end of the column (not sticky), and a sticky bar below 1024 px. Where the board and the spec differ, the spec wins: the logo hint is "up to 1 MB" (boards say 2 MB), the toast does not cover content (the Saved board puts it over the cards), and the second-phone **Remove** is not drawn. The boards say "Add a business name." and "Add at least one phone number." with a period; the shared texts have none and stay as they are (design note §7), a text difference to flag in the final report.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests and build pass.

**Manual checks (if no CLI):**
- 360 and 1024 px, 200% zoom, toast visible: nothing covered. Phone photo, transparent PNG, rotated JPG; WebP, HEIC, 5000 px photo refused or shrunk; Back and return; two browsers for `409`; offline. `blob:` in the CSP only on staging (not `ng serve`).
