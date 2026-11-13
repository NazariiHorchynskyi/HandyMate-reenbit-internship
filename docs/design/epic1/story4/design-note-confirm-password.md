# Design Note: 1.4-T6. "Confirm password" on Sign up and Set a new password
Story: [1.4-T6 "Confirm password" on Sign up and Set a new password](https://github.com/Reenbit/camp-2026-mmartsinko/issues/98) (asked by the client at the meeting on 2026-11-12)
Author: Roman Melnychuk   Date: 2026-11-12

## 1. What this touches
Client only. No server, API, contract or `openapi.json` change: the confirmation is never sent.

```
src/app/features/auth/
  shared/password-rules.ts (+ spec)     new: PASSWORD_MISMATCH_ERROR ('passwordMismatch'), PASSWORD_MISMATCH_MESSAGE
                                        ("Passwords don't match."), confirmPasswordErrors(confirmation, password)
  sign-up/sign-up-validators.ts (+ spec) SignUpModel gets confirmPassword; signUpSchema validates it with the rule above
  sign-up/sign-up-page/                 html, ts, spec: the "Confirm password" field under the password hint
  reset-password/reset-password-page/   html, ts, spec: the same field in the "Set a new password" phase only
```
Not touched: `<app-password-field>`, `<app-field-error>`, the services, the error mappings (`sign-up-errors.ts`, `reset-password-errors.ts`), the request phase and the "Check your email" text of the reset page, styles.

## 2. Data flow
1. **The rule.** `confirmPasswordErrors(confirmation, password)` returns `[]` when the two are equal, else one error `{ kind: 'passwordMismatch', message: "Passwords don't match." }`. An empty confirmation next to a typed password is a mismatch (no separate "required" text). Each form adds it to its confirmation field: `validate(path.confirmPassword, ({ value, valueOf }) => confirmPasswordErrors(value(), valueOf(path.password)))` (`path.newPassword` on Reset). It reads the first password through `valueOf`, so the error is recomputed when either field changes. The D2 rules stay on the first password only.
2. **When the error shows.** As for the other fields: nothing while typing before the first submit (the page's `submitted` / `passwordSubmitted` flag), then live. If the user changes the first password after typing the confirmation, the error appears or goes without touching the confirmation.
3. **Submit.** A mismatch makes the form invalid, so `onInvalid` runs and nothing is sent. Focus goes to the first invalid field, in page order: Sign up email → password → confirmation; Reset new password → confirmation.
4. **Request.** Unchanged: `signUp(email, password)` and `reset(userId, token, newPassword)`. The confirmation stays in the form model.
5. **Reset page.** `confirmPassword` is cleared together with `newPassword` wherever the page clears it today (`startOver`, `showInvalid`, after a successful save).
6. **The field.** Label "Confirm password", `<app-password-field>` with its own `inputId` (`sign-up-confirm-password`, `reset-confirm-password`), its own `errorId` (`…-confirm-password-error`), `errorShown`, `autocomplete` `new-password`, no `hintId` and no hint under it (so `aria-describedby` is only the error id, when shown). Each field has its own Show/Hide. Paste is allowed.
7. **Layout.** The field is a block of its own under the password field and its hint, in the same panel, so the panel's gap spaces it. Checked at 360 px with the sticky action bar.

## 3. Alternatives
### Where the rule lives
- **Option A: one shared function in `features/auth/shared/password-rules.ts`, called by each form's schema.** Pros: next to the D2 rules both forms already import; Story 1.9 reuses it. Cons: each form writes one `validate(...)` line.
- **Option B: a check in each page's `onInvalid` / `send`.** Pros: no schema change. Cons: two copies; not a Signal Forms error, so no live update, focus or `aria-invalid` for free.
- **Option C: a form-level (root) validator.** Pros: one rule for the pair. Cons: the error is not on the confirmation field, so it cannot show under it or take focus there.
### Should the confirmation be sent
- **Option A: no, client only.** Pros: no server or contract change; the server's one-password rule stays the source of truth. Cons: a call that skips the client is not checked (it has nothing to compare anyway).
- **Option B: send it and check on the server.** Cons: a contract change for no security gain; out of scope.

## 4. Chosen approach and why
- **Rule: A.** One function, one `kind`, one text, tested once, and the error sits on the confirmation field, so it shows under it, sets `aria-invalid` and takes focus as the other errors do.
- **Not sent: A**, as the task says.
- **Field: the shared `<app-password-field>`**, with no new input, so Show/Hide, read-only while sending and focus work as on the first field.

## 5. Risks and impact
1. **Pages owned by others** (Sign up: Nazarii, 1.2-T5; Reset and the password field: Andriy, 1.4-T2): changes are minimal, in their style, no refactoring; the password field itself is not changed.
2. **PR #97** changes the request phase and the "Check your email" text of the reset page; this task changes only the "Set a new password" phase, so a merge conflict is unlikely and small.
3. **Existing tests** that submit a valid form must now type the confirmation; only those are changed.
4. **Password managers**: two `new-password` fields are the usual sign-up pattern; a generated password may be filled into both.
5. **Style budget**: no new styles; Reset stays under its 5 kB limit.
6. **Verified by:** `password-rules.spec.ts` (match; mismatch; empty confirmation; the first password changed after the confirmation); `sign-up-validators.spec.ts` (the schema puts the mismatch on `confirmPassword`); both page specs (a mismatch shows "Passwords don't match." under Confirm password, sends nothing, focus on the field; a match submits as before with one password in the request; Show/Hide on each field on its own; the error follows typing in both fields after the first submit). `npm run check`, `npm audit --omit=dev`. Manual: both pages in Docker Compose at 360 px and on desktop.

## 6. Technologies
Angular 22, Signal Forms, Vitest. No technology outside the approved list.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
**1.5 hours** (Roman). Compared with 1.4-T5 (estimated 2 h, actual about 2 h): T5 changed texts and behaviour on two pages with their tests; this task also changes two pages and their tests, plus one small shared rule, with no server part and no text decisions left open.

**Actual:** about 50 min (2026-11-12 22:12 – 23:02), including the prompt, the Design Note and the manual check.

## 9. Progress
- **2026-11-12, implemented** as in sections 1–4: Design Note `20e5ce6`, client `a950d0d`. Client only; no server, contract or `openapi.json` change.
- **Checks:** `npm run check` passes (format, lint, 782 tests in 46 files, build with no style budget warning); `npm audit --omit=dev`: 0 vulnerabilities. No `dotnet` checks: no server change.
- **Manual check in the browser, 2026-11-12 (Roman, Docker Compose project `camp16`, http://localhost:4300, 360 px): passed.** Sign up: a mismatch shows "Passwords don't match." after Create account, focus on Confirm password, no request; the error goes and comes back while typing in either field; Show/Hide works on each field on its own; matching passwords create the account and the request body has only `email`, `password` and `timeZoneId`. Set a new password: the same with Save password; matching passwords give `200` from reset-password and sign the user in; after Sign out, sign-in with the new password works.
- No separate QA session: client only; the manual check and the client tests cover it.
