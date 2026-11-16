# Design Note: 1.7-T4. Add the company email field
**Story:** [1.7-T4 Add the company email field](https://github.com/Reenbit/camp-2026-mmartsinko/issues/102) (parent: [Story 1.7](https://github.com/Reenbit/camp-2026-mmartsinko/issues/34))  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-13

## 1. What this touches
An optional business email in the Company profile (separate from the sign-in email), and the logo size limit lowered from 2 MB to 1 MB. Server and contract only; the screen (1.7-T2), Reply-To, sender address, notifications and verification are not here.

- **Domain:** `Provider.ProfileEmail`; `Create` takes the starting value, `UpdateProfile` takes the email (still raises `Version`); `CompanyProfileRules.EmailMaxLength = 254`.
- **Application:** `CompanyProfileValidator` + `EmailAddressRules`; code `profile.email_invalid` (field `email`); `UpdateProfileCommand`/handler, `ProviderProfile`, `SignUpCommandHandler`; `LogoRules.MaxBytes` becomes 1 MB.
- **Infrastructure:** EF mapping (`nvarchar(254)`, null), migration `AddProviderProfileEmail` with backfill, `ProviderReader`.
- **Api and contract:** `email` in `UpdateProfileRequest` and `ProviderProfileResponse`; `openapi.json`, generated client, `error-messages.ts` (the new text, and "2 MB" → "1 MB" in the too-large text and its spec).
- **Endpoints:** `GET`/`PUT /api/providers/{id}` (onboarding and logo answers show the same profile); `POST /api/auth/sign-up` fills the field; `PUT …/logo` gets the new limit.
- **1 MB places:** `LogoRules`, the request size limit (derived from it), the doc comments (`UploadLogoRequest`, `ErrorCodes`, `ProfileErrorCodes`, rate limit settings), `README.md`, `src/server/README.md`, and the tests that use 2 MB.

## 2. Data flow
**Sign-up:** the validated email goes into `Provider.Create` if it fits 254 characters (the sign-in limit is 256; a longer one leaves the profile email empty). It is saved with the user in the same transaction, stored as typed.

**Read:** `GET` returns `email` as stored. It never falls back to the sign-in email: `null` means no profile email.

**Edit:** `PUT` is the whole profile, so a missing or empty `email` clears it (like `address`).
1. Validator, before loading: trim; empty → no email; otherwise `EmailAddressRules`. Bad format → `profile.email_invalid`; over 254 → `profile.too_long`; both on `email`, with the other field errors in one `400`.
2. Load through the isolation filter (`404`), check `Version` (`409`).
3. `Provider.UpdateProfile` sets the email, raises `Version`; save; `200` with the profile.

**Migration:** add `ProfileEmail nvarchar(254) NULL`; then once `UPDATE p SET ProfileEmail = u.Email FROM Providers p JOIN AspNetUsers u ON u.Id = p.UserId WHERE LEN(u.Email) <= 254`. `Version` is not raised, so an open profile does not get a `409` from the deploy.

**Logo limit:** the handler already reads at most `MaxBytes + 1` and answers `profile.logo_too_large`; only the constant changes. Logos already stored (up to 2 MB) stay and keep working; the limit applies to new uploads.

## 3. Alternatives
**A. Pre-fill.** *Option A (chosen):* copy at sign-up and in the migration. Pros: `null` really means "cleared"; no join on reads; Documents do not depend on the sign-in email. Cons: a one-time copy. *Option B:* answer with the sign-in email while the column is `null`. Pros: no backfill. Cons: a cleared field comes back filled; a join on every read; permanent coupling.

**B. `PUT` without `email`.** *Option A (chosen):* clears it, like `address`. Pros: one rule for optional fields. Cons: a client that does not know the field would erase it (none exists before 1.7-T2). *Option B:* keep the stored value when missing. Pros: safe for old clients. Cons: "missing" differs from `null`, and `address` becomes inconsistent.

**C. Format check.** *Option A (chosen):* in the Application validator with `EmailAddressRules` (internal there); the Domain guards only length. Pros: reuse as the task says, nothing moves. Cons: the Domain alone accepts any string up to 254. *Option B:* move `EmailAddressRules` to the Domain. Pros: the Domain checks the format. Cons: touches sign-up, resend and password reset.

## 4. Chosen approach and why
**A.A, B.A, C.A.** A one-time copy makes `null` a real "cleared"; `PUT` keeps one rule for optional fields; `EmailAddressRules` is reused where it is. The profile limit is its own 254 (the column), not the sign-in 256. Too-long reuses `profile.too_long` (1.5-T1, decision E), so only one new text is needed. The logo limit is a one-constant change with no data migration.

## 5. Risks and impact
1. **A 255–256 character sign-in email** does not fit the column: the profile email starts empty and the migration skips it. A test keeps sign-up from failing on it.
2. **Signatures change:** `Create` gets an optional parameter, `UpdateProfile` a required one; the handler and the Domain, handler and API tests change. A test checks that sign-up passes the email.
3. **Backfill without a `Version` bump:** a client opened before the deploy and saved after it clears the copied value. Accepted: the edit screen does not exist yet.
4. **Contract:** `error-messages.ts` fails until the new text exists; client specs that build a profile need `email`; merge conflicts possible in `openapi.json`, the client, `ErrorCodes`, `ProvidersController`.
5. **Personal data:** the email must not reach logs; check that no log writes the profile records.
6. **1 MB:** users with 1–2 MB logos can no longer re-upload the same file (they see the "too big" text). Tests that use `MaxBytes` follow the constant; a missed "2 MB" in a text would mislead users. The old 1.7-T1 note (2 MB) is superseded here.
7. **Rollback:** `Down` drops the column and the typed emails with it. Accepted.

**Verification:** Domain (create, set, trim, clear, too long, `Version`); validator (valid, empty, bad format, 254/255 characters, field and code); handler (sign-up passes the email; update saves and clears; invalid does not load); migration (existing Provider gets its email, a 255-character one stays empty, `Version` unchanged); API (sign-up then `GET`; `PUT` set and clear; `400` with `profile.email_invalid`; logo of exactly 1 MB accepted, 1 MB + 1 byte refused); `openapi.json` snapshot, client build, a search for "2 MB".

## 6. Technologies
Already in use only: .NET 10, EF Core 10 (raw SQL for the backfill), SQL Server, `MailAddress`, NSwag, xUnit, NSubstitute, the SQL Server test container. No mentor decision needed.

## 7. Questions for the BA/QA intern
- Wording of `profile.email_invalid`: answered by the Company profile design (option B, field errors): "Enter an email like name@example.com." (the same as sign-up). The first wording, "Enter a valid email address, like name@example.com.", is superseded (see the Spec Change Log of the 1.7-T4 spec, 2026-11-13).

## 8. Estimate
About **2 hours** with AI assistance: Domain, rules, validator, handlers, sign-up 0.5 h; EF, migration and backfill 0.25 h; DTOs, `openapi.json`, client, texts, specs 0.25 h; logo limit (constant, texts, READMEs, tests) 0.25 h; tests 0.5 h; full run and review 0.25 h. Not included: the screen, Reply-To, sender address, notifications, verification. Tight: the migration test and client specs can add an hour.
