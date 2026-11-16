# Design Note: 1.7-T2. Build the Company profile screen and connect it to the server
**Task:** [1.7-T2 Build the Company profile screen and connect it to the server](https://github.com/Reenbit/camp-2026-mmartsinko/issues/39) (parent: [Story 1.7](https://github.com/Reenbit/camp-2026-mmartsinko/issues/34))  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-13

## 1. What this touches
Client only. The endpoints, the contract and the codes exist (1.5-T1, 1.7-T1, 1.7-T4). The design is the canvas "Company profile, option B" (cards; phone, tablet, desktop; field errors, couldn't save, changed on another device, saved with a logo).

Reused: the shell header and ← Back, `<app-screen-state>`, `<app-banner>`, `<app-field-error>`, `<app-sticky-action-bar>`, `ToastService`, `CurrentUserService`, `ProvidersClient`, Signal Forms and the name and phone rules of the onboarding page.

- **Navigation:** the row "Company profile" in More (above Account) and the route `/more/company-profile`.
- **Screen:** Business name\*, Phone\* (one, or two with **+ Add phone**), Address, Company email and Logo, each in a card; **Save** in the sticky bar.
- **Saving:** field errors under the field; "Saved." toast (6 s) and the Documents header preview; danger banner with **Try again**; "changed on another device" banner with **Reload**.
- **Toast must not cover text:** "Saved." never hides any text, field, button or the preview. The "Saved" board has it over the content, which is wrong; the screen reserves space for it (section 2).
- **Logo:** upload, replace, remove (JPG or PNG, up to 1 MB), staged on the screen and sent with Save.
- **Draft:** an in-memory service in the shell keeps the unsaved form, so ← Back keeps what was typed.

Files (`src/client/src/app/`): `features/company-profile/` (new: routes, `CompanyProfilePage`, `CompanyProfileForm`, `company-profile.service.ts`, `-errors.ts`, `-validators.ts`, `logo-image.ts`, `company-profile-draft.service.ts`, `document-preview/`); `shared/formatting/phone.ts` (`formatPhone`); `provider-shell.ts` (provides the draft service); `more-page.ts` and `more.routes.ts` (row, route); `nginx/default.conf.template` (`img-src` gets `blob:` for the staged preview).

Not here: Tax settings (1.8), Account (1.9), tap-to-call phones and real Documents (Epic 4), server-side metadata stripping.

## 2. Data flow
**Open:** the page loads `GET /api/providers/{id}` with `rxResource` (the Jobs page pattern): nothing for 300 ms, then a skeleton of five cards; "Couldn't load" with **Try again**. The form component is created only with data. Its model comes from the profile (phones formatted `(512) 555-0147`, `null` as empty), or from the draft if the draft was made on the same `version`; an older draft is dropped.

**Typing:** the client rules mirror the server: name 1–30; phone 10 US digits, one or two (empty second row ignored, **Remove** on it); address cleaned (curly quotes, spaces) up to 100, Latin letters, digits and ` . , ' " & / ( ) ! -`; email trimmed, up to 254, same format check as sign-up. Errors show after the first Save and then follow the typing; focus goes to the first error.

**Choosing a logo:** `prepareLogo` checks the type (JPG or PNG), opens the image with `createImageBitmap`, draws it on a canvas at most 512 px on a side and encodes it in the same format (PNG, or JPEG at 0.9). This drops EXIF, GPS, thumbnails and other metadata; the orientation is applied first. The result must be up to 1 MB. A file that fails shows its reason under the logo card and is not staged. A file that passes is staged with a 56 px preview. **Remove logo** stages a removal or drops a staged file.

**Save:**
1. Validate and clean the values.
2. If a field changed: `PUT /api/providers/{id}` with the last `version`; its answer gives the new `version`.
3. Staged logo: `PUT …/logo` (multipart) or `DELETE …/logo`, no version; the answer has the new `version` and `logoUrl`.
4. On success: the form takes the last profile, the staged logo and the draft are cleared, the toast "Saved." shows, and the preview appears. Nothing changed: nothing is sent, "Saved." still shows.

**Failures** keep everything typed and staged:
- `400` with fields: each text under its field (`businessName`, `phones[n]`, `address`, `email`, `logo`); an address can have two.
- Network or server error (no connection, `500`, a 5xx from a proxy): banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**, which resumes at the failed step (a saved profile is not sent twice). Other failures (`404`, `429` on the profile step): the banner with the code's text.
- `409` on any step: "This was changed on another device. Reload to see the latest." with **Reload**, which drops the draft and rebuilds the form. **Exception (1.7-T3, a lost response):** on a `409` of the profile step the service reads the latest profile (`GET`); if its fields are what was typed, the save is counted as done: the form takes that profile, a staged logo goes on with its version, and "Saved." shows instead of the banner. A different profile, or a failed read, keeps the conflict banner.
- `429` on the logo: its text under the logo card.

**The toast and the content:** the shell's toast is a fixed block 16 px above the action bar (on desktop at the bottom of the content), so it lies over whatever is scrolled under it. The form therefore ends with extra bottom space of one toast height plus the 16 px gap (a toast of up to three lines at 360 px and 200% zoom), always present, so the last card and the preview can be scrolled above the toast. After a successful save the form scrolls the preview into view (`scroll-margin-block-end` with the same space), so the new block is not under the toast. The toast stays as it is: text only, 6 s, taps go through it, no change to `ToastService` or the shell.

**Preview:** hidden until the first successful save in this visit; then the Document header from the **saved** profile: logo (max 56 px) or 48 px initials monogram, name, phones, address, email.

**Draft:** when the form is destroyed with changes or a staged logo, it writes the values, the prepared file and the `version` to the draft service; cleared by Save, Reload and sign-out. Nothing goes to `localStorage`.

## 3. Alternatives
**1. Keeping typed data on Back.** *A (chosen): a session draft service.* Pros: no new UI, shell Back unchanged. Cons: lost on page reload. *B: nothing* (1.6-T1 behaviour): contradicts the task. *C: draft plus "Discard changes?"*: an undesigned dialog.

**2. Preview.** *A: always, from the saved profile.* *B: live from the typed values:* shows unsaved and invalid data. *C (chosen): after the first save, from the saved profile:* matches the design and the story.

**3. Logo timing.** *A: immediately, own request:* the logo changes without Save. *B (chosen): staged, sent with Save:* nothing changes until Save, one "Saved."; cost: two requests can half-succeed, and the second needs the version of the first.

**4. Image in the browser.** *A: send as chosen:* keeps GPS, refuses big photos. *B (chosen): shrink to 512 px, same format:* drops metadata, big photos pass; cost: a canvas helper, mocked in tests (jsdom has no canvas). *C: always PNG:* a photo can pass 1 MB.

**5. Form structure.** *A (chosen): a page (loads, states) and a form taking the loaded profile* (a `linkedSignal` rebuilds it on Reload). *B: one component filling an empty form:* Save before the data, no version for the draft.

**6. Keeping the toast off the text.** *A (chosen): the screen reserves bottom space and scrolls the preview into view:* local, no shared change; the toast still covers whatever is scrolled under it for 6 s, but nothing can be stuck under it. *B: the shell makes the toast part of the flow (pushes the content up):* the text is never covered, but it moves the layout and touches every screen. *C: the toast at the top:* collides with the header and banners.

## 4. Chosen approach and why
**1.A, 2.C, 3.B, 4.B, 5.A, 6.A.** Decisions 1–4 and the toast requirement were made by the human after the review. The profile goes first because field errors are the common refusal and are checked on the client; a refused logo then only repeats the logo step. Texts come from `error-messages.ts`; the logo hint is "up to 1 MB" (the server limit since 1.7-T4).

## 5. Risks and impact
1. **Two requests in Save:** the profile can be saved and the logo lost; the banner, resume and the version from each answer limit it. A stale version would give a `409` after the user's own upload, so tests cover it.
2. **The draft is in memory:** a reload or an expired session loses it, although sign-in says "Your drafts are saved." (1.3-T4). An old draft is dropped silently.
3. **Shrinking:** a direct API call can still carry metadata (accepted in T1); a JPG is compressed twice; a huge photo may fail to decode on an old phone (it gets the type text). Checked by hand with a phone photo, a transparent PNG and a rotated JPG.
4. **The logo link lasts 15 minutes** and is `null` if signing fails: the image falls back to the initials, or the card shows "Upload logo" although a logo exists. Saving the profile never touches the logo.
5. **CSP:** `blob:` must be allowed in `img-src`; it does not run with `ng serve`, so check it on staging.
6. **Rules are copied** from the server; a drift only shows as a server error under the field.
7. **Texts differ from the design** (section 7); `profile.business_name_required` is shared with onboarding.
8. **The toast over text:** with option A a toast can still lie over text for 6 s if the user scrolls it under the block; the reserved space and the scrolled-in preview make sure all content can be reached and read. If the manual check at 360 px and 200% zoom still finds covered text, option B (a shell change) is the next step. The extra space is a fixed value that must follow the toast's size (`--spacing-4` and the body line height); a toast text change must not outgrow it.
9. **Accessibility:** `*` hidden from readers with `required`; errors linked by `aria-describedby`; 48 px targets; checked at 200% zoom.
10. **Conflicts** are possible in `more-page.ts`, `more.routes.ts`, `provider-shell.ts`, `error-messages.ts` (1.8 adds its row).

**Verification:** service tests (profile only, logo only, both, resume, `409`, a `409` after a lost response with the latest profile equal, different or unreadable, field errors, network, a server error, versions, nothing changed, no second save while one runs); component tests (fields and `*`, errors and focus, phones, email set and cleared, logo states, toast, preview after the first save, banners, skeleton, draft restored, dropped, cleared); unit tests (`formatPhone`, `initialsOf`, validators, `prepareLogo` with a mocked canvas); `npm run check`; manual check at 360 and 1024 px and at 200% zoom with the toast on screen: no text, field, button or preview is stuck under "Saved."; a test that the form has the bottom space and scrolls the preview into view after the first save; a WebP, a HEIC, a 5000 px photo, Back and return, two browsers for `409`, offline.

## 6. Technologies
Nothing new: Angular 22.2.4 (`rxResource`, `linkedSignal`, Signal Forms), TypeScript 6.0.3, RxJS 7.8.2, the generated NSwag client, Vitest 5.0.5 with jsdom; browser APIs `File`, `createImageBitmap`, `<canvas>`, `URL.createObjectURL`.

## 7. Questions for the BA/QA intern
- The design says "Add a business name." and "Add at least one phone number." (with a period); the code has "Add your business name" (also on onboarding). Change the shared texts or only this screen?
- Are these logo texts right? "Use a JPG or PNG image."; "This image is too big. Use a file up to 1 MB and up to 4096 pixels wide or tall."; "Couldn't save the logo. Check your signal and try again."
- The design has no way to remove the second phone: is a **Remove** text button on its row fine?
- Should the logo card show the initials next to **Upload logo** (now they show only in the preview)?
- Should the draft survive the sign-in redirect after an expired session?
- The "Saved" board shows the toast over the content. Please redraw it with the toast above the Save bar and the content not covered.

## 8. Estimate
About **6 hours** with AI assistance: route, page, states 0.75 h; form, validators, phones, formatters 1.5 h; logo card and `prepareLogo` 1 h; save service, banners, preview, draft, space for the toast 1.5 h; tests, project checks and the manual check at 360 and 1024 px 1.25 h. Tight: the draft with a staged file, the resume after a half-saved step and the canvas mocks in tests can add 1–2 h.
