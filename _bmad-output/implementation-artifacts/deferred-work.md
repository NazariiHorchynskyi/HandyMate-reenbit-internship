# Deferred Work

- source_spec: `_bmad-output/implementation-artifacts/spec-gh-6-replace-postgresql-with-sql-server.md`
  summary: Add Infrastructure tests for the EF Core setup (AddInfrastructure registers the SQL Server provider and reads the connection string lazily; AppDbContextFactory has exactly the expected migrations and HasPendingModelChanges() is false).
  evidence: Every project under src/server/tests has no .cs files, so a provider regression or migration/snapshot drift passes `dotnet test`; `has-pending-model-changes` is a manual command only. The gap dates back to 1.1-T2 and wasn't caused by the provider swap.
- source_spec: `_bmad-output/implementation-artifacts/spec-gh-6-replace-postgresql-with-sql-server.md`
  summary: Automate a Docker Compose smoke run in CI (sqlserver healthy, migrator exits 0 and records InitialCreate, second migrator run is a no-op).
  evidence: `docker compose config -q` only checks syntax; a wrong healthcheck path or connection-string typo is found only when someone runs the stack. Belongs with migrations in CI (1.1-T8).
- source_spec: `_bmad-output/implementation-artifacts/spec-1-2-t4-banner-component.md`
  summary: Keep keyboard focus on working buttons (banner action, sign-up submit) instead of disabling them, e.g. `aria-disabled` plus a click guard, and decide it once for the whole client.
  evidence: Setting `disabled` on the focused button triggers the focus fixup rule and moves focus to `body`, so keyboard and screen-reader users lose their place after "Resend confirmation" or "Create account". The banner follows the existing pattern and the UX rule "working buttons stay disabled", so changing it is a project-wide decision, not a banner fix.
- source_spec: `docs/design/epic1/story3/design-note-providers-isolation.md` (decision 7, narrowed on 2026-11-09)
  summary: Move the existing 30 database tests (Api.Tests 15, Infrastructure.Tests 15) from `[RequiresDatabaseFact]` and `TEST_CONNECTION_STRING` to `SqlServerTestDatabase`, delete both attribute files, update the README, and remove the CI `smoke` step "Run the tests that need the database" once `main` and `feature/1.3-sign-in` are merged. The user forms this task later.
  evidence: 1.3-T5 uses the test container only for its own new tests; until this is done there are two ways to get a test database, the old tests are skipped in a plain `dotnet test`, and in CI the container tests run twice next to the Compose SQL Server (`.github/workflows/ci-cd.yml` on `origin/main`, lines 134-144).
- source_spec: `docs/design/epic1/story3/design-note-providers-isolation.md` (decision 7)
  summary: Test the cold-start concurrency of `SqlServerTestDatabase` (several tests asking at once start exactly one container), e.g. through an injectable start function or a start counter.
  evidence: `Parallel_calls_share_one_container` compares connection strings only, so a concurrent double start whose result is discarded (e.g. `LazyThreadSafetyMode.PublicationOnly`) passes, and other test classes may start the container first; today the guarantee rests on `Lazy<T>` default `ExecutionAndPublication` only.
- source_spec: `docs/design/epic1/story3/design-note-providers-isolation.md` (decision 7)
  summary: Check whether `SqlServerTestDatabase.StartAsync` can hang when the SQL Server container never becomes ready (too little memory, crash loop), and add a start timeout if it can.
  evidence: Unverified (medium if true): no cancellation token or timeout is passed to `container.StartAsync()`. Settle by reading the default timeout of the Testcontainers 4.16 MsSql wait strategy (and whether it detects an exited container), or by starting the test container with Docker limited to about 1 GB.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-3-t5-providers-isolation.md`
  summary: Generic Provider-owned isolation (1.3-T5, part 2, design note decisions A and 6): the `IProviderOwned` marker, the `ProviderIsolation` filter on every `IProviderOwned` entity, `ProviderIsolationSaveChangesInterceptor` (the write table in design note §2, including `Provider` Modified/Deleted with another Id), and the model test (every entity has the filter or is on the allowlist), tested on a test-only context with `TestItem` in the test SQL Server container.
  evidence: Split at the spec size gate (about 2,200 tokens) on the user's request; part 1 keeps the `Providers` filter, the token check, `GET /api/providers/{id}` and the two-Provider test (the story's proof), which part 2 builds on.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-3-t3-sign-in-screen.md`
  summary: Add an app-wide request timeout (e.g. an interceptor or a shared `timeout` on API calls) so a hung sign-in, sign-up or any other request ends in the network/fallback form message instead of a busy button until reload.
  evidence: `SignInService` and `SignUpService` await `firstValueFrom(authClient.…)` with no timeout; only `AuthService.signOut` uses `timeout(SIGN_OUT_TIMEOUT_MS)`. Found by the 1.3-T3 review (both hunters); medium, because the user can still reload.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-3-t3-sign-in-screen.md`
  summary: Move the shared signed-out page layout (`styles/_auth-page.scss`, copied into each page's component styles) into global styles, or set a deliberate component style budget, before reset password (1.4) adds the third copy; then restore `margin-inline-start` in `sign-in-page.scss`.
  evidence: The `auth-page` mixin takes about 3.95 kB of the 4 kB `anyComponentStyle` warning budget per page; sign-in fits only by using `margin-left` (about 50 bytes of headroom). Design note 1.3-T3, risk 8.
  closed: Done in 1.4-T3 (`spec-1-4-t3-card-layout.md`), not with global styles: one shared `auth-card` mixin (`styles/_auth-card.scss`) replaced `_auth-page.scss` and the copy in Verify email, and `sign-in-page.scss` uses `margin-inline-start` again. The page styles were read from `ng build`: reset password 4.12 kB, Sign in 3.72 kB, Sign up 3.67 kB, Verify email 2.25 kB; so `anyComponentStyle` `maximumWarning` in `angular.json` was raised on purpose to 5 kB, with a comment.

- source_spec: `_bmad-output/implementation-artifacts/spec-gh-23-password-reset-endpoints.md`
  summary: Decide whether a successful password reset should also email the owner "your password was changed" (OWASP Forgot Password cheat sheet).
  evidence: Review of 1.4-T1 found no notification after a reset; Story 1.4 and the Design Note do not mention it, so it needs a BA/client decision.

- source_spec: `_bmad-output/implementation-artifacts/spec-1-4-t2-password-recovery-screens.md`
  summary: Move Sign in and Sign up to the shared `<app-password-field>` and update the "until Story 1.4 adds its route" comment above `RESET_PASSWORD_PATH` in `sign-in-page.ts`.
  evidence: 1.4-T2 was told not to touch other pages, so the Show/Hide markup now exists three times (Sign in, Sign up, `app-password-field`) and the comment in `sign-in-page.ts` is stale now that `/reset-password` exists.
  closed: Done in 1.4-T3 (`spec-1-4-t3-card-layout.md`): Sign in and Sign up use `<app-password-field>` (new `autocomplete` input: `current-password` on Sign in, `new-password` by default), their own toggle markup, `visible` signal and `passwordDescribedBy` are gone, and the comment above `RESET_PASSWORD_PATH` is rewritten.

- source_spec: `docs/design/epic1/story5/design-note-onboarding-screen.md`
  summary: The Jobs tab (1.5-T2) is a placeholder for the full P-03 Jobs home (Epic 4: New Estimate, "Add a customer first", "Needs you" cards, the Job list).

- source_spec: `_bmad-output/implementation-artifacts/spec-1-6-t2-more-account-sign-out.md`
  summary: Settle where nested feature routes are declared: either allow `features/more/more.routes.ts` to lazy-load `features/account` in `.claude/rules/client.md`, or move the `account` child route into `provider-routes.ts`.
  evidence: 1.6-T2 loads Account from `more.routes.ts` as its spec required, while `client.md` says only `app.routes.ts` and `provider-routes.ts` reference a feature.

- source_spec: `_bmad-output/implementation-artifacts/spec-1-6-t2-more-account-sign-out.md`
  summary: Move focus to (or announce) the new screen's header `<h1>` after each navigation in the signed-in shell.
  evidence: Angular leaves focus on the removed element after a route change; recorded as risk 9 in the 1.6-T2 design note and not changed there.

- source_spec: `_bmad-output/implementation-artifacts/spec-1-6-t1-shell-layouts-header-and-screen-states.md`
  summary: Update `.claude/rules/client.md` and the CLAUDE.md Project Structure with `shared/ui/screen-state/`, `shared/ui/skeleton/`, `layout/provider-shell/app-history.service.ts`, `viewport.service.ts` and the bell in the header.
  evidence: Review finding B12 of 1.6-T1; the docs still describe `layout/provider-shell/` as main-nav, screen-header (title, ← Back) and provider-routes.ts. CLAUDE.md flow step 3 covers it after the task.

- source_spec: `_bmad-output/implementation-artifacts/spec-1-8-t1-tax-and-time-zone-endpoint.md`
  summary: Map browser-reported US time zone aliases (`America/Detroit`, `America/Indiana/Indianapolis`, `America/Kentucky/Louisville`, `America/Boise` and similar) to the 11 supported ids, at sign-up or when P-23 preselects the zone.
  evidence: Sign-up stores any valid IANA id, while `PUT /api/providers/{id}/tax-and-time-zone` accepts only the 11 ids in `TimeZoneRules`; a Provider in Michigan, Indiana, Kentucky or Idaho would see a zone that isn't on the P-23 list and must re-pick it before the save succeeds (review row B4).

- source_spec: `_bmad-output/implementation-artifacts/spec-1-9-t1-password-change.md`
  summary: Update `.claude/rules/client.md` and `server.md` for 1.9-T1 (`shared/validation/`, the new `features/account/` files, `Auth/ChangePassword/`) and reconcile the "`shared/` holds no business logic" rule with `shared/validation/password-rules.ts`.
  evidence: Review finding R4; the fix edits agent-context files, done in CLAUDE.md Flow step 3 after the build.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-9-t1-password-change.md`
  summary: After a password change (as after a reset) other devices keep a working access token for up to 1 hour, because the security stamp is not checked per request.
  evidence: Review finding E3; pre-existing behaviour shared with Story 1.4 (Design Note 1.4-T1 risk 2, Design Note 1.9-T1 risk 2).
  closed: Done in BUG-025 (#605, `docs/design/epic1/story4/design-note-sign-out-other-devices.md`), not with the security stamp: the access token carries its session id (`sid`), and every request with one checks that the session is not revoked.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-9-t1-password-change.md`
  summary: A refresh on another device that rotates its token while a password change (or reset) revokes all tokens can insert a token row the revoke does not see, so that session survives.
  evidence: Follow-up review 2026-11-16 (adversarial and edge-case lenses); `RevokeAllAsync` is one UPDATE with no lock shared with the refresh path. Fix needs a lock or a per-user "sessions valid after" checked by refresh (Story 1.3 code).
- source_spec: `_bmad-output/implementation-artifacts/spec-1-9-t1-password-change.md`
  summary: Rate-limit change-password per account (the token's `sub`) as well as per IP; users behind one carrier NAT IP share a bucket of 10.
  evidence: Follow-up review 2026-11-16; Design Note 1.9-T1 decision 3 chose per IP, so this needs the developer's decision.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-9-t1-password-change.md`
  summary: Clear messages when the change answer is lost after the server saved it, and when a parallel change wins (today "no connection" or "Wrong current password.").
  evidence: Follow-up review 2026-11-16; needs message texts from the BA and a separate result for a concurrency conflict.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-9-t1-password-change.md`
  summary: Store the "Your password was changed" notice in an outbox in the same transaction instead of the in-memory queue, so a full queue or a restart cannot drop it.
  evidence: Follow-up review 2026-11-16; shared with the reset flow (1.4-T3 risk 1).

- source_spec: `_bmad-output/implementation-artifacts/spec-2-1-t3-build-the-customer-form.md`
  summary: Check the Banner's second action (Open existing customer / Save anyway) at 360 px and 200% zoom on a real screen.
  evidence: Unverified (maybe-false). `banner.scss` is unchanged and `.body` is `flex-wrap`, so the second action should wrap, but no test or browser check showed the duplicate banner; settle it with the Phase B manual check at 360 and 1024 px.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-1-t3-build-the-customer-form.md`
  summary: Check `<app-sheet>` under pinch zoom and 200% zoom: `--sheet-height` follows `visualViewport.height`, which also changes when the user zooms.
  evidence: Unverified (maybe-false). A pinch-zoomed user could get a shrunken, offset sheet; only a device check can settle it (listed as a manual check in the spec).

- source_spec: `_bmad-output/implementation-artifacts/spec-2-3-t5-archived-count-in-customer-list.md`
  summary: Replace the real person's name used as sample Customer data in the older tests (server Customer tests and `customer-page.spec.ts`) with an invented name.
  evidence: CLAUDE.md forbids real people's names in the project; `rg` for the sample name in `src` lists about a dozen test files written before this task.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-4-t2b-item-search-and-sort.md`
  summary: Decide whether `fold` should also map letters with no separate accent (ø, ł, æ, ß) so "lodz" finds "Łódź", in both the Customer and item searches.
  evidence: `fold` (moved unchanged from the Customer search) uses NFD and removes `\p{M}` only; `fold('Łódź')` is `łodz`. Pre-existing behaviour; changing it changes the Customer search too.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-4-t2b-item-search-and-sort.md`
  summary: Move the Customer search to the multi-word rule of `searchItems`, if the team decides (the Open question in #154).
  evidence: `searchCustomers` matches the trimmed text as one substring, so "smith john" finds nothing, while `searchItems` matches every word in any order; the story says the rule is the same everywhere.

- source_spec: `docs/design/epic2/story4/design-note-money-input-field.md` (code review, 2026-11-20)
  summary: Check whether the money field breaks keyboard composition on Android (input events with `isComposing` / `insertCompositionText`), and if it does, handle the text on `compositionend`.
  evidence: `MoneyField.change()` rewrites `element.value` on every `input` event, including composition ones. Not verified: in jsdom no composition happens, and it's unknown whether Android keyboards compose on the decimal keypad. Settled by the manual check on an Android phone.

- source_spec: `docs/design/epic2/story4/design-note-money-input-field.md` (code review, 2026-11-20)
  summary: Manually check the money field on Android and iOS at 360 px (design note risk 1): typing, the caret, paste, Backspace and Delete next to a comma, and the iPhone "," decimal key in a non-US region.
  evidence: No page uses `app-money-field` before 2.4-T5c, so the change has only the jsdom tests. The §7 question on the iPhone "," is still open.

## Deferred from: code review of design-note-add-and-edit-item-form-tests.md (2026-11-20)

- **A 404 on Edit closes the form with no message, but that is still an open BA question.** The form test "a 404 on Edit emits gone, with no banner" (`src/client/src/app/features/my-items/item-form/item-form.spec.ts`) and the page test "a 404 on Edit closes the form and loads the list again" assume the Provider sees no message. Section 7 of the 2.4-T5b design note asks the BA whether "We can't find that. It may have been deleted." should show. If the BA says yes, update both tests before or during 2.4-T5c.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-5-t1b-item-picker-tests.md`
  summary: The Item picker's scrim must emit `closed` even with rows selected (no `dirty` on the sheet); no picker test covers it.
  evidence: Unverified (medium if true). The scrim is `aria-hidden` and found only by its `.scrim` class, which the 2.5-T1b tests may not use. Settle it in the 2.5-T1c review or by hand in the browser: select rows, tap beside the sheet, the picker closes and returns nothing.
- source_spec: `_bmad-output/implementation-artifacts/spec-2-5-t1c-item-picker.md`
  summary: The Item picker and My Items don't announce search results to screen readers (no `role="status"` with a count or "No items found.").
  evidence: Medium. Typing in Search changes the rows with no live region in either list; Customers has one (`customers-page.html`, `.counter`). One shared fix for both item lists.
- source_spec: `_bmad-output/implementation-artifacts/spec-2-5-t1c-item-picker.md`
  summary: At 200% text on a 360 px phone the shared item row leaves only a few letters per line for the name, price and tax chip ("repai / r", "$150. / 00", "Ta / xa / bl / e"), in the Item picker and on My Items.
  evidence: Medium. Seen on the 2.5-T1c harness screenshot at 200% (nothing is cut, but words break); the badge, paddings and the 48 px end column grow with the text. The fix is in the shared row (2.4-T4c), not in the picker.

## Deferred from: code review of spec-2-4-t5c-build-the-add-and-edit-item-form.md (2026-11-23)

- source_spec: `_bmad-output/implementation-artifacts/spec-2-4-t5c-build-the-add-and-edit-item-form.md` (code review, 2026-11-23)
  summary: The recompiled `epic-2-context.md` drops still-valid technical decisions (duplicate phone 409 with saveAnyway, Version token, Signal Forms with NSwag) and uses screen ids like P-09.
  evidence: Review of 2.4-T5c; the file was regenerated by bmad-build from the planning artifacts and should be checked against them before it is relied on.
- source_spec: `_bmad-output/implementation-artifacts/spec-2-5-t2c-add-item-from-picker.md`
  summary: `company-profile-draft.service.spec.ts` "keeps nothing in localStorage" is flaky in the full client run.
  evidence: Unverified cause (medium if true). It failed once in five full `ng test` runs on 2026-11-24 (expected 0, got 1) and passes alone; the 2.5-T2c diff never touches `localStorage`. Settle by finding which spec leaves a `localStorage` key behind in the same worker.
- source_spec: `_bmad-output/implementation-artifacts/spec-2-5-t2c-add-item-from-picker.md`
  summary: A create whose answer is lost (weak signal) can leave a duplicate or an unintended item in My Items when the Provider retries checked or unchecks and saves from the Item picker.
  evidence: Real (medium): the server may commit the create while the client shows "Couldn't save…"; Try again sends a second create, and unchecking returns the item as one-time although it is already saved. Settle with an idempotency key on `POST /api/catalog-items` (server and client).
- source_spec: `_bmad-output/implementation-artifacts/spec-2-5-t2c-add-item-from-picker.md`
  summary: The Item picker's list scroll position is lost after the Add new item form closes; a long list starts at the top again.
  evidence: Real (low): the picker's sheet is destroyed while the form shows (one sheet at a time) and created again on return; the search text is kept, the scroll offset is not. Settle by keeping the offset in a signal and restoring it after render.
- source_spec: `_bmad-output/implementation-artifacts/spec-3-1-t2b-add-job-button-and-new-job-form-tests.md`
  summary: The New Job tests have no case for a Save tapped twice while `create` is still on its way, a pending state, or a server error other than "no signal".
  evidence: Real (medium): every test answers `create` at once with `of()` or `throwError`, so a build that forgets `busy` and `saving` on the footer, or sends twice on a double tap, passes all 29. The design note fixes the set at 29 tests, so add these to 3.1-T2c (with a `Subject` as the answer) or a follow-up tests task.
- source_spec: `_bmad-output/implementation-artifacts/spec-3-1-t2b-add-job-button-and-new-job-form-tests.md`
  summary: The New Job tests do not cover closing Choose customer or the Add visit sheet without choosing, a message going away after the field is fixed, focus on the Job description or Visits when only they are invalid, or a Customer with several phones or no email.
  evidence: Real (low to medium): a build that clears the Customer or drops values when a sheet is closed, or leaves a stale message, passes all 29. The rule for choosing a Customer without an Address first and one with an Address second is also not settled by the design note (ask the BA/QA intern).
- source_spec: `_bmad-output/implementation-artifacts/spec-3-1-t2b-add-job-button-and-new-job-form-tests.md`
  summary: When Stories 3.2 and 3.3 add the real `app-choose-customer` and `app-add-visit-sheet` to `NewJobPage`, the spec stand-ins added with `overrideComponent({ add })` will match the same selectors.
  evidence: Unverified (medium if true): two components matching one selector is Angular's NG0300 error, which would break all 27 form tests. Settle in 3.2 or 3.3 by removing the real components in the override (`remove` then `add`) or by using a shared testing helper.
- source_spec: `_bmad-output/implementation-artifacts/spec-3-1-t2b-add-job-button-and-new-job-form-tests.md`
  summary: `sign-up-page.spec.ts` "shows the layout: title, lead, both fields, hint, sign-in link and button" is flaky in the full client run.
  evidence: Unverified cause (medium if true). It failed once in a full `ng test` on 2026-11-24 and passed in the next run of its folder (62 of 62); the 3.1-T2b diff touches no sign-up file. Settle by running the full suite several times and reading the failure message.
- source_spec: `_bmad-output/implementation-artifacts/spec-3-1-t2b-add-job-button-and-new-job-form-tests.md`
  summary: The New Job tests do not pin the Address rules: only the characters letters, digits and `. , ' " & / ( ) ! - #`, and up to 250 characters ("Use up to 250 characters.").
  evidence: Real (medium): the Job Address keeps the Customer Address rules, but no test sends a 251-character or invalid Address, so a form that accepts them passes all 29. Add the tests in 3.1-T2c, or a follow-up. The feature code for these rules is in `features/customers/`, and features must not import from each other, so the rule needs moving to a shared level first.

## Deferred from: code review of design-note-customer-list-email.md (2026-11-24)

- source_spec: `docs/design/epic3/story2/design-note-customer-list-email.md`
  summary: The server README's endpoint table has no row for `GET /api/customers` (`?archived`, `archivedCount`, the row `{ id, name, email, phones, firstAddress }`); only `POST /api/customers` and `GET /api/customers/{id}` are listed.
  evidence: Pre-existing since Story 2.2 (low): the contract is documented only in the controller remarks and `openapi.json`. Settle by adding the row to `src/server/README.md`.
- source_spec: `docs/design/epic3/story2/design-note-customer-list-email.md`
  summary: The client's `searchCustomers` and `CustomerRow` (`features/customers/customer-search.ts`) ignore the new list email, and no test pins that the Customers and Archived customers screens neither show nor search it.
  evidence: Real (low), from `bmad-review` of 3.2-T1: Choose customer (Story 3.2) will show the email and may search it (open question in the 3.2-T1 note). Settle in the Choose customer task: give it its own row mapping, or extend the shared search on purpose, and add a spec that the Customers screens stay as they are.
  closed: Done in 3.2-T2c (`design-note-choose-customer-build.md`, 4.2): `matchCustomers` (now `shared/customers/customer-search.ts`) gives Choose customer the Customer and its phone; `searchCustomers` maps it to the same `{ id, name, meta }` rows. Pinned by `customer-search.spec.ts` (no email in a row, an email finds nobody) and one test each in `customers-page.spec.ts` and `archived-customers-page.spec.ts`.

## Deferred from: code review of design-note-choose-customer-tests.md (2026-11-25)

- source_spec: `docs/design/epic3/story2/design-note-choose-customer-tests.md`
  summary: No test for a search made only of formatting characters (`(`, `-`, spaces) or a padded search (`'  ana '`) on Choose customer.
  evidence: Not in card #221; the shared rule (`searchCustomers`, a text with no digit matches no phone, the text is trimmed) is already tested on the Customers tab. Settle in 3.2-T2c if it gives Choose customer its own search.
  closed: 3.2-T2c reuses the same rule through `matchCustomers`, and `customer-search.spec.ts` checks that both functions find the same Customers; no own search.
- source_spec: `docs/design/epic3/story2/design-note-choose-customer-tests.md`
  summary: No test for a failed Save in New customer opened from Choose customer (no signal, 5xx, 400 field errors): the sheet stays open with the values, no `chosen`, no "Customer saved.".
  evidence: Not in card #221; the shared Customer form's own spec covers its failure states. Settle in 3.2-T2c if it changes what the form does after Save in this flow.
  closed: 3.2-T2c changes only the toast text and the duplicate banner's first action (`savedMessage`, `chooseDuplicate`); a failed Save behaves as on the Customers tab, covered by `customer-form.spec.ts`.
- source_spec: `docs/design/epic3/story2/design-note-choose-customer-tests.md`
  summary: **Choose {name}** for a duplicate that is not in the loaded list (archived, or added on another device): the 409 carries only `{ id, name }`.
  evidence: Unverified (medium if true): the build may then emit a Customer without email or phones. The test allows a `GET /api/customers/{id}` but does not cover this case. Settle with the BA in 3.2-T2c (read the Customer, or not offer Choose for an archived one).
  closed: Done in 3.2-T2c (4.6): from the loaded list, else `GET /api/customers/{id}` (an archived Customer can be chosen, the card's Open 2); a failed read keeps the form open with a toast. Tested in `choose-customer.build.spec.ts` (read, failed read, double tap, late answer after Discard, failed list).
- source_spec: `docs/design/epic3/story2/design-note-choose-customer-tests.md`
  summary: Opening Choose customer a second time: whether the list is fetched again and whether the previous search text is cleared is not pinned.
  evidence: Not in card #221 (low). The Customers tab loads on every visit; settle in 3.2-T2c with one test.
  closed: 3.2-T2c (4.4): the host removes the screen on `chosen` and `closed`, so each opening is a new component that loads the list with an empty search; no test, as decided in the design note.
- source_spec: `docs/design/epic3/story2/design-note-choose-customer-tests.md`
  summary: One `app-choose-customer` and one `ChosenCustomer` after 3.1 and 3.2 meet in `main`: 3.1-T2c should import `ChooseCustomer` and `ChosenCustomer` from `features/jobs/choose-customer/` and not add a placeholder of its own (its spec stands in with a local stub and a local `ChosenCustomer`).
  evidence: From `bmad-review` of 3.2-T2b: two components with the same selector would not compile in one template. Settle with the 3.1 developer when the contract is confirmed.
- source_spec: `docs/design/epic3/story2/design-note-choose-customer-tests.md`
  summary: Choose customer when every Customer is archived (`items: []`, `archivedCount > 0`): "No customers yet." or the Customers tab's "All your customers are archived."?
  evidence: Not in card #221; the tests answer `archivedCount: 0` so they decide nothing. Settle with the BA in 3.2-T2c.
  closed: Decided by the BA on 25 Nov 2026 (`epics.md` Story 3.2): "All your customers are archived.", no Search field, New customer at the bottom, as on the Customers tab. Built and tested in the 3.2-T2c follow-up (`design-note-choose-customer-build.md`, section 10; the all-archived test in `choose-customer.spec.ts`).

## Deferred from: code review of design-note-choose-customer-build.md (2026-11-25)

- source_spec: `docs/design/epic3/story2/design-note-choose-customer-build.md`
  summary: The Choose customer panel is `aria-modal` but does not keep Tab inside: keyboard and screen-reader users can Tab to the page behind it (the shell, the New Job page).
  evidence: Real (medium for keyboard users), from `bmad-code-review` and `bmad-review` of 3.2-T2c. The New Job page (3.1-T2c) hides its form while the panel shows; a focus trap like `Sheet`'s, or `inert` on the page behind, belongs with wiring the panel into that page.
- source_spec: `docs/design/epic3/story2/design-note-choose-customer-build.md`
  summary: **Choose {name}** shows no busy state while `GET /api/customers/{id}` reads a Customer not in the list; a second tap is ignored, Save and Save anyway stay enabled (a save then wins and the late read chooses nothing).
  evidence: From `bmad-review` of 3.2-T2c (low). The read happens only for a Customer archived or added elsewhere; a spinner needs a new `CustomerForm` input for the banner's first action.
- source_spec: `docs/design/epic3/story2/design-note-choose-customer-build.md`
  summary: The shared Customer form still builds the Customers tab route `/customers/{id}` for **Open existing customer**, so `shared/customers/` knows a feature's URL.
  evidence: Pre-existing (moved as is in 3.2-T2c, low). Settle by passing the link in from the Customers screens when the form gets another host that needs the link.

## Deferred from: code review of spec-3-1-t2c-add-job-button-and-new-job-form.md (2026-11-25)

- source_spec: `_bmad-output/implementation-artifacts/spec-3-1-t2c-add-job-button-and-new-job-form.md`
  summary: A `400` that mixes errors of the four parts with a Visit's own error (`visits[0].date`) shows only the parts' texts, and a Visit's error is a banner that does not name which Visit it means.
  evidence: Real (low now, medium once Visits are typed in Story 3.3): `toJobError` returns `fields` and drops the other text; the banner text ("Choose today or a later date.") does not say which of up to 5 Visits. Settle in 3.3 by mapping `visits[n]` to its card.

## Deferred from: Visit endpoints (3.3-T1a, 3.3-T1b)

- source_spec: `_bmad-output/implementation-artifacts/spec-3-3-t1a-visit-endpoints-tests.md`
  summary: Add a `JobRepository` test on SQL Server that proves the Visit concurrency rules, and an API test of `409` for add and delete.
  evidence: Only a mocked `SaveChangesAsync` returning false is tested. Two contexts loading one Job should show the second save returning false after two adds, two updates of one Visit, and a delete after an add, and a delete and an update of the same Visit in either order; `FindAsync` should return null for another Provider's Job. Design note risk 6 records the gap; it needs the 3.3-T1b repository.
- source_spec: `_bmad-output/implementation-artifacts/spec-3-3-t1a-visit-endpoints-tests.md`
  summary: Decide what a Provider does with a Job whose 5 Visits are all dated before today.
  evidence: The 5-Visit limit refuses a 6th Visit and the past lock refuses deleting a past one, so no Visit can be added. A product decision for the BA/QA intern (design note section 7); not verified with the client.
- source_spec: `_bmad-output/implementation-artifacts/spec-3-3-t1b-visit-endpoints.md`
  summary: Update `.claude/rules/server.md` for 3.3-T1b (no 23-hour limit, the Visit lock, `VisitRuleErrors.cs`, `JobRepository.FindAsync`, `AddVisitVersion`).
  evidence: The rules file still describes Visits as "up to 23 hours" and misses the new file and method; agent-context edits are done in flow step 6.

## Deferred from: merging 3.3-T3 into 3.5-T2c on the Job screen (2026-11-30)

- source_spec: `docs/design/epic3/story3/design-note-save-visits-on-the-job-screen.md` (risk 6) and `docs/design/epic3/story5/design-note-job-status-chips-build.md`
  summary: A Visit save that gets `400 validation.failed` with `job.locked` on `jobId` (the Job was completed or canceled on another device) shows a plain danger banner with the code's text and no action, and the Job screen still shows the Job as Active with **Add visit**. It should read the Job again, as a status rule `400` of Cancel job or Move to Active does (no banner, the screen then shows the Job as it is), or show the amber banner with **Reload**.
  evidence: Real (medium), found when merging `feature/3.4-the-job-screen` (3.3-T3) into `task/job-status-chips-#240` (3.5-T2c): `toVisitError` maps `job.locked` to `banner` (`features/jobs/visit-errors.ts`), and `JobPage.onFailed` sets the banner only. Not in this task; it changes the 3.3-T3 mapping and its tests, so it needs its own small task, agreed with the 3.3-T3 author.

## Deferred from: code review of design-note-job-status-chips-build.md (2026-11-27)

- source_spec: `docs/design/epic3/story5/design-note-job-status-chips-build.md` (risk 3, section 7)
  summary: The phone's Back with the Job menu (or "Cancel this job?") open leaves the Job screen instead of closing the menu, as My Items does with `OverlayHistory`.
  evidence: Real (low), recorded in the note's risks and as a question for the BA/QA intern; not in the story, the card or the tests. If the BA wants My Items' behaviour, give the Job screen one history entry for its menu and dialog with `shared/history/overlay-history.ts`.
- source_spec: `docs/design/epic3/story5/design-note-job-status-chips-build.md` (decision 4, option B1)
  summary: While Move to Active (or Try again, or Reload) is on its way, nothing on the screen shows it: there is no dialog, and **…** does nothing while busy. On a slow signal the Provider may think the tap was lost.
  evidence: Real (low), from `bmad-review` of 3.5-T2c (adversarial lens). The layouts draw no busy state for it; options: a busy look on the chip or the card, or **…** shown disabled through `ScreenHeaderService.setMenu`. A UX question for the BA/QA intern before building.
- source_spec: `docs/design/epic3/story5/design-note-job-status-chips-tests.md`
  summary: The two entries below from 3.5-T2b (a second tap while a status change is on its way; the `404`, another `400` and the `500`) are resolved by 3.5-T2c: the busy state and the reload of a `404` are built and tested; a failed reload shows the screen's load error, as for any read.
  evidence: Resolved; kept for the history of the decision (agreed with the developer on 2026-11-27).

## Deferred from: code review of design-note-job-status-chips-tests.md (2026-11-27)

- source_spec: `docs/design/epic3/story5/design-note-job-status-chips-tests.md` (section 4.1)
  summary: No test pins that Cancel job in the dialog, Move to Active, Try again or Reload sends one request when tapped twice while the first is on its way (busy state on the dialog and the banner buttons).
  evidence: Real (medium for 3.5-T2c), from `bmad-code-review` of 3.5-T2b (Blind Hunter, Edge Case Hunter). A second tap would send a stale version and get `409` or a refusal. Not in the story, the card or the approved test list; `ConfirmDialog` and `Banner` already have `busy`. Add a test with a `Subject` that never answers in 3.5-T2c, or as a follow-up test task.
- source_spec: `docs/design/epic3/story5/design-note-job-status-chips-tests.md` (section 4.1)
  summary: What the Job screen shows when Cancel job or Move to Active answers `404 resource.not_found` (the Job was deleted on another device), a `400` with any other code or no errors, or when the reload after a refused change fails or Try again fails again.
  evidence: Unverified (medium if left undefined), from `bmad-code-review` and `bmad-review` of 3.5-T2b: the server documents the `404` (3.5-T1b, data flow 3); neither the story nor the card says what the screen does. Proposed: the "This job no longer exists." state of 3.4-T1b for the `404`; the "Couldn't save…" banner for another `400` and for a second failed Try again; the load error with Try again for a failed reload. A question for the BA/QA intern, with the `500` of section 7; 3.5-T2c should read this entry with the note.

## Deferred from: code review of design-note-job-statuses.md (2026-11-26)

- source_spec: `docs/design/epic3/story5/design-note-job-statuses.md` (risk 1)
  summary: A Visit `PUT` loaded before a cancel (or a payment) on another device still saves on the now Canceled or Completed Job: `Job.UpdateVisit` checks `job.locked` on the loaded Job but raises only the Visit's version, so the Job row and its concurrency token are not part of the save.
  evidence: Real (medium), from `bmad-code-review` of 3.5-T1b (Blind Hunter, Edge Case Hunter); the same as 3.5-T1a triage row 22, judged not critical then. A fix need not change the 3.3 contract: mark the Job's `Version` as modified with its current value on a Visit update, so the save becomes `UPDATE Jobs SET Version = @same WHERE Id = @id AND Version = @read` and a Job canceled meanwhile gives `409` (found by `bmad-review`, adversarial lens). It changes the 3.3 Visit update path and needs a repository race test, so it is left for a separate task.
- source_spec: `docs/design/epic3/story5/design-note-job-statuses.md` (decision D1)
  summary: Add `Cancel_with_the_default_date_throws_an_ArgumentException_and_changes_nothing` to `JobStatusTests`, as the `Complete` one; and reword the 3.5-T1a test summaries that still say the tests fail "until 3.5-T1b" or that the actions answer `501` (`JobStatusTests`, `JobLockedVisitTests`, `CancelJobCommandHandlerTests`, `MoveToActiveCommandHandlerTests`, `JobsControllerTests.Statuses`).
  evidence: From `bmad-code-review` of 3.5-T1b (Verification Gap): removing the `Cancel(default)` guard fails no test. The files are the 3.5-T1a tests (another developer's), which this task must not change; for their author.

## Deferred from: overlapping Visits warning (3.3-T4)

- source_spec: `_bmad-output/implementation-artifacts/spec-3-3-t4-overlapping-visits-warning.md`
  summary: Leave the Visits of Canceled Jobs out of `GET /api/visits?date=` (`VisitListReader`: `job.Status != JobStatus.Canceled`) and add its test (reader and API).
  evidence: Decision B2 of `docs/design/epic3/story3/design-note-overlapping-visits-warning.md`. `JobStatus.Canceled` comes with Story 3.5 (`feature/3.5-job-statuses`) and does not exist on this branch, so every status counts for now. Whichever of 3.3-T4 and 3.5 merges second adds the filter and the test; until then a Canceled Job's Visit would still warn (harmless, but wrong).
- source_spec: `_bmad-output/implementation-artifacts/spec-3-3-t4-overlapping-visits-warning.md`
  summary: The Job screen (3.3-T3) must pass the edited Visit's id as `visitId` to `app-visit-sheet`, or every Edit visit there warns about itself.
  evidence: `GET /api/visits?date=` returns the saved Visit being edited too, and the sheet leaves out only the Visit whose id equals `visitId` (review finding B3).
  closed: Done when Stories 3.6 and 3.7 were brought together (2026-12-01), after the bug was found in a manual check: `job-page.html` passes `editedVisitId()` as `visitId`. Tested in `job-page-visits.spec.ts` ("Overlap warning": no warning about the edited Visit itself, still one about another Visit at the same time).
- source_spec: `_bmad-output/implementation-artifacts/spec-3-3-t4-overlapping-visits-warning.md`
  summary: The server keeps sub-second Visit times sent by a hand-made API call, and the client's `formatTime` throws on them (the Visit card and the overlap warning).
  evidence: Neither `VisitValidator` nor `JobRules` truncates `TimeOnly` to the minute, and `TIME_PATTERN` in `shared/formatting/time.ts` accepts only `HH:mm` or `HH:mm:ss`; the app itself always sends `HH:mm:ss` (review findings E1, E2).

## Deferred from: code review of spec-3-6-t1-edit-and-delete-job-endpoints.md (2026-11-30)

- source_spec: `_bmad-output/implementation-artifacts/spec-3-6-t1-edit-and-delete-job-endpoints.md`
  summary: Epics 4–6 must replace the constant `false` of `hasDraftDocuments` and `hasExpenses` in `JobRepository.GetAsync` and extend `JobRules.CanBeDeleted` with the documents' statuses, and add their rows to the Job delete.
  evidence: Real (high once documents or Expenses exist): the 3.6-T2 delete dialog names what a delete also removes from these two flags; left as they are, a delete removes Drafts or Expenses without the Provider being told. Marked with a TODO in `JobRepository.GetAsync` (bmad-review of 3.6-T1, adversarial finding 5).
  closed: `hasDraftDocuments` was made real in 5.1-T1 (a Draft Estimate and a Pending Invoice, removed with their Job). `hasExpenses` is made real in 6.1-T1 (`spec-6-1-t1-expense-model-and-add-api.md`): `JobRepository` reads it as "the Job has at least one Expense" and the `TODO(Epic 6)` is gone; the Expenses go with their Job by the cascade of `FK_Expenses_Jobs_JobId`. `JobRules.CanBeDeleted` stays as it is on purpose: Expenses never stop a delete (FR25, Design Note 6.1-T1, decision B).

- source_spec: `_bmad-output/implementation-artifacts/spec-3-6-t2-edit-and-delete-job-screen.md`
  summary: The `shared/history/` entry in `.claude/rules/client.md` should list the Job page (Visit sheet and Edit job) among the `OverlayHistory` users.
  evidence: Review row 24; the entry names only My Items and the provider shell's sheet.
- source_spec: `_bmad-output/implementation-artifacts/spec-3-6-t2-edit-and-delete-job-screen.md`
  summary: The dependency rule in `.claude/rules/client.md` should allow (or the code should avoid) features injecting shell services from `layout/provider-shell/` (`ScreenHeaderService`, now `AppHistoryService` in `job-page.ts`).
  evidence: Review row 25; the rule lists only `shared/`, `auth/`, `api/` and `config/` as targets, while the Job page already used `ScreenHeaderService`.
- source_spec: `_bmad-output/implementation-artifacts/spec-3-6-t2-edit-and-delete-job-screen.md`
  summary: Archiving a Customer opened from the Customers list leaves the list twice in history; `customer-page.ts` `onArchived` could use `AppHistoryService.backTo('/customers')`.
  evidence: Review row 26; `onArchived` calls `navigateByUrl('/customers', { replaceUrl: true })` (pre-existing, not caused by 3.6-T2).

## Deferred from: review of spec-3-7-t1-jobs-list-endpoint.md (2026-11-29)

- source_spec: `_bmad-output/implementation-artifacts/spec-3-7-t1-jobs-list-endpoint.md`
  summary: `GET /api/jobs` returns every Job a Provider ever made, with no paging; add paging or a server filter by tab (or a date window for Completed and Canceled) once a Provider's list grows to a few thousand Jobs.
  evidence: The card asks for no paging (design note risk 4). At about 1,000 Jobs the answer is about 300 KB, fine on 4G; it grows by roughly 1,000 to 1,500 Jobs a year per Provider.

## Deferred from: bringing Stories 3.6 and 3.7 together (centred load error, 2026-12-01)

- source_spec: `_bmad-output/implementation-artifacts/spec-3-7-t3-centred-load-error-on-every-screen.md`
  summary: Remove the banner look of `ScreenState` (`errorLook="banner"`, `errorText`, `errorHint`, `DEFAULT_ERROR_TEXT`, `.error-hint`) or make `centered` the default, and retire `layouts/state_error_360.png`.
  evidence: After the merge every screen that can fail to load passes `errorLook="centered"`, and the Item picker never reaches `error`, so no screen uses the banner look. A new screen that forgets the input would still get the old red banner with "Check your connection." (design note 3.7-T3, section 9).

## Deferred from: spec-3-8-t1-home-endpoint.md (2026-11-30)

- source_spec: `_bmad-output/implementation-artifacts/spec-3-8-t1-home-endpoint.md`
  summary: Add an index on Jobs `(ProviderId, Status)` (one migration) if `GET /api/home` turns out slow for a Provider with several thousand Jobs; the query does not change. Measure Home first.
  evidence: Design note 3.8-T1 (decision G, risk 5): the query checks the Active status for every Job of the Provider, so its work grows with the whole history; at 1,000 to 1,500 Jobs a year this is not measurable now.

- source_spec: `_bmad-output/implementation-artifacts/spec-3-8-t2-home-screen.md`
  summary: The `/api/providers` stub in `src/client/src/app/app.routes.spec.ts` uses a person's first name as test data; replace it with a business name.
  evidence: Found in the 3.8-T2 review (finding 15); CLAUDE.md forbids real people's names in the project. The line predates 3.8-T2, which only fixed its own `/api/home` stub.

- source_spec: `_bmad-output/implementation-artifacts/spec-3-8-t2-home-screen.md`
  summary: "‹ Home" goes back through the history, so after Home → Job → another tab → browser Back to the Job, a tap on "‹ Home" opens that other tab instead of Home.
  evidence: bmad-review of 3.8-T2 (adversarial lens, finding 1): the Job's history entry keeps `{ from: 'home' }`, and `AppHistoryService.back` steps to the previous entry, whatever it is. Needs the previous in-app URL in `AppHistoryService` (shared shell code) or always navigating to `/home`; rare (browser Back onto a Job), so left for a decision.

## Deferred from: review of spec-4-1-t1-estimate-create-and-read-endpoints.md (2026-12-01)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-1-t1-estimate-create-and-read-endpoints.md`
  summary: Set an upper limit for a Line item's quantity (for example 9,999) together with the 20-item limit in Story 4.2, after asking the BA/QA intern.
  evidence: Design note 4.1-T1 (questions for the BA/QA intern): `quantity` is only checked as above 0, so `int.MaxValue` is accepted and the subtotal reaches about 2 trillion, past the exact range of JavaScript numbers; the item count limit also comes in 4.2.
  closed: Done in 4.2-T1 (`spec-4-2-t1-estimate-line-item-limits.md`, issue #360): the BA set the limit at 999. `EstimateRules.QuantityMax = 999` and `MaxItems = 20` are checked by `EstimateValidator` (`estimate.item_quantity_out_of_range`, `estimate.too_many_items`), guarded in `Estimate.Create` and by the CHECK `CK_EstimateLineItems_Quantity` (migration `AddEstimateLineItemQuantityCheck`); the largest subtotal is about $19.98 billion, far inside the exact range of JavaScript numbers.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-2-t1-estimate-line-item-limits.md`
  summary: Update `.claude/rules/server.md`: the Line item codes are now published, and `EstimateRules.cs` has `MaxItems` and `QuantityMax`.
  evidence: Review of 4.2-T1: the Application/Estimates entry still says "the Line item codes are not published in the Api yet"; CLAUDE.md flow step 6 updates the rules files.
  closed: Done in 4.2-T1 after the review (server.md and client.md updated).

## Deferred from: spec-4-1-t2-estimate-form.md (2026-12-01)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-1-t2-estimate-form.md`
  summary: Publish the nine `estimate.item_*` codes in Story 4.2 (`estimate.item_name_required`, `_name_too_long`, `_name_invalid`, `_price_required`, `_price_out_of_range`, `_type_required`, `_taxable_required`, `_quantity_required`, `_quantity_out_of_range` on `items[i].*`): add them to the server's `ErrorCodes` with their texts in `error-messages.ts`, regenerate the client, and show each under its Line item row.
  evidence: Design note 4.1-T2 build, decision 5, and design note 4.1-T1, section 5a, item 1: the codes are returned in `errors[].code` but are not in `ErrorCodes` or `ApiProblemDetailsCode`. The form of 4.1-T2 has no Line item rows to show them on, so an item error on create shows the general "Couldn't save…" banner; the server still refuses a bad item.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-1-t2-estimate-form.md`
  summary: Pin the Approved, Not approved and Canceled chips of `shared/estimates/estimate-statuses.ts` (word and family) in the first story that makes those statuses (4.6 approve or reject, 4.10 cancel with the Job).
  evidence: Review of 4.1-T2 (verification gap): only Draft is asserted; mapping Not approved to Approved would pass every test today.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-1-t2-estimate-form.md`
  summary: Unverified (would be medium): `OverlayHistory.exit()` and the form's close wait for the next router event with no timeout; if a real browser's step back produced none, the form could hang. Add a timeout or `takeUntilDestroyed` if the manual Back checks or QA see it.
  evidence: Review of 4.1-T2 (edge case and blind hunters). The router answers a same-URL popstate with NavigationSkipped and a Back with End, Cancel or Error, and the tests pass; only a browser check settles it. **Partly resolved** by the mentor's review of PR #369 (2026-12-02): `exit()` resolves after `OVERLAY_EXIT_FALLBACK_MS` (3 s) with no router answer. The form's `backToJob()` still waits for the router with no timeout; it follows a real navigation (`Location.back()` to another URL, or `navigateByUrl`), which the router always answers.

## Deferred from: bmad-review of the 4.1-T2 build (2026-12-01)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-1-t2-estimate-form.md`
  summary: Give the Estimate screen and the new Estimate form a not-found state for a `404` (the Job or the Estimate is gone, or the URL's `jobId` is not the Estimate's Job), as the Job screen has ("This job no longer exists."), instead of "Couldn't load… Try again"; settle it with Delete draft (4.11) or Delete job (3.6), whichever comes first.
  evidence: Raised by all review layers of 4.1-T2. Today a `404` is reached only by a typed or stale URL (the app links only to existing ones) and the server keeps Providers apart, so it was rejected as low for this task.

## Deferred from: bmad-review of the mentor's review fixes for PR #369 (4.1-T2, 2026-12-02)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-1-t2-estimate-form.md`
  summary: When `OverlayHistory.exit()` resolves by its 3 s fallback and the router then answers the step back late, that answer can still cancel the navigation that follows (the race `exit()` was built against). Settle it only if a router version is ever seen staying silent: for example, have `exit()` tell the caller it timed out, so the caller checks the URL before it navigates.
  evidence: bmad-review (adversarial and edge case lenses). Today the router answers at once (`NavigationSkipped`), so the fallback never fires in the app; the tests reach it only by muting `Location.back()`.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-1-t2-estimate-form.md`
  summary: When the form is sent away from a Job that takes no new Estimate and that navigation does not happen, it shows "Couldn't load. Check your signal and try again.", though the network was fine. Give it its own words, or a link to the Job, when the texts of Story 4.1 are next reviewed (the review fixes added no new texts).
  evidence: bmad-review (adversarial lens). A navigation that resolves `false` happens only when another navigation takes over; Try again reads the Job again and repeats the check.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-1-t2-estimate-form.md`
  summary: `OVERLAY_EXIT_FALLBACK_MS` (3 s) is a judgment call with no log: a router that goes silent after an Angular update would be hidden behind it. Add a log line when the app has client logging.
  evidence: bmad-review (adversarial lens). The client has no logging or telemetry yet.

## Deferred from: spec-4-2-t2-item-picker-choose-items.md (2026-12-01)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-2-t2-item-picker-choose-items.md`
  summary: DESIGN.md still describes the toast as a dark block with no icon and the picker's round selection mark; update it once the BA answers whether every toast becomes the white card with the check.
  evidence: Design note 4.2-T2 build, risks 1 and 2; the rules say DESIGN.md is not edited in a build task.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-2-t2-item-picker-choose-items.md`
  summary: The picker's look at 360 px and 200% text (the square box, the limit flag, Cancel and Save, the checkbox row at large text) has no manual check until 4.2-T3 wires the picker into the Estimate form.
  evidence: Design note 4.2-T2 build, risk 4; the picker has no caller yet.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-2-t2-item-picker-choose-items.md`
  summary: Decide what the picker does with no room left (`roomLeft` 0 or below: "You can add 0 more items." today) and whether Add new item respects `roomLeft` (today it returns one more item even at the limit).
  evidence: The card's BA questions 3 and 2; unverified (medium): depends on whether 4.2-T3 opens the picker when the Estimate is full.
  closed: The BA's answer of 2 Dec 2026 (question 3): with no room left Add new item is inactive. Built in the review fixes of PR #374 (`design-note-item-picker-choose-items-build.md`, section 10): `roomLeft` 0 or below counts as 0, no row ticks, Add new item is inactive (`aria-disabled`) and its tap shows the limit text; the new items count toward the limit. The text for N = 0 stays with question 2 (entry below).

- source_spec: `_bmad-output/implementation-artifacts/spec-4-2-t2-item-picker-choose-items.md`
  summary: Fix the limit text for N = 1 ("You can add 1 more items.") and N = 0 ("You can add 0 more items.", now shown when there is no room left and a row or Add new item is tapped) once the BA gives the wording.
  evidence: The card's BA question 2, still open after the BA's answer of 2 Dec 2026 to questions 1 and 3.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-2-t2-item-picker-choose-items.md`
  summary: Add a test that a second `saved` from the form before the picker is removed shows "Saved to My Items." only once.
  evidence: `ItemPicker.onItemSaved` guards it, but no test covers it; the form's busy state makes it unreachable today.
  closed: Tested in the review fixes of PR #374: "shows "Saved to My Items." once and adds one item when the form reports two saves…" in `item-picker.spec.ts`; the guard is now "the form is still open" (`adding`), since the picker no longer returns after the form's Save.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-2-t2-item-picker-choose-items.md`
  summary: Add `expect(...toast()?.icon).toBe(false)` to the failure and "Coming soon" toast tests in `provider-sheet.service.spec.ts` and `screen-header.spec.ts` (or check for no `svg` in the outlet in the "Coming soon" test of `provider-shell.spec.ts`).
  evidence: Their files belong to other developers, who agreed to the one `{ icon: false }` argument only; dropping it there would show a green check on a failure with no failing test.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-2-t2-item-picker-choose-items.md`
  summary: Add new item is now shown while rows are ticked, and its Save returns only the new item, so the ticked rows are dropped; decide whether the ticked items come too (new one last) and whether the total respects `roomLeft`.
  evidence: The card's BA question 1 (mockup screen 6); `ItemPicker.onItemAdded` returns `[newItem]`; no test ticks rows before Add new item (bmad-review, edge-case and adversarial lenses).
  closed: The BA's answer of 2 Dec 2026 (question 1): after Add new item and Save the picker comes back with the earlier ticks kept and the new item ticked on top; the picker's Save returns them all in tap order, within `roomLeft`. Built and tested in the review fixes of PR #374 (`design-note-item-picker-choose-items-build.md`, section 10).

## Deferred from: the review fixes of PR #374 (4.2-T2, 2026-12-02)

- source_spec: `docs/design/epic4/story2/design-note-item-picker-choose-items-build.md` (section 10)
  summary: A new item saved to My Items gets a picker-only id (`new-N`), not the server's id; if a caller ever reloads `items` while the picker is open, the item shows twice and both rows can be ticked.
  evidence: Real (low), from `bmad-review` (edge-case and adversarial lenses). No caller reloads the list while the picker is open (4.2-T3 passes it once); settle in 4.2-T3 if it does.

- source_spec: `docs/design/epic4/story2/design-note-item-picker-choose-items-build.md` (section 10)
  summary: A `roomLeft` that changes while the picker is open: a raised room leaves an earlier limit text shown until the next untick; a `NaN` room counts as no limit.
  evidence: Unverified (low), from `bmad-review` (edge-case and adversarial lenses). 4.2-T3 passes a fixed whole number for each opening; a lowered room while the form is open is handled and tested.

- source_spec: `docs/design/epic4/story2/design-note-item-picker-choose-items-build.md` (section 10)
  summary: With no room left and no items, the empty state still says "Add your first item." while Add new item is inactive; and after the form's Save nothing tells a screen reader that the new item was added and ticked (no toast for a one-time item). Questions for the BA/QA intern.
  evidence: Real (low), from `bmad-review` (adversarial lens). Depends on whether 4.2-T3 opens the picker when the Estimate is full; the layouts draw neither.

- source_spec: `docs/design/epic4/story2/design-note-item-picker-choose-items-build.md` (section 10)
  summary: Cancel and Discard on the Add new item form while its save is on its way drop the answer: the item is in My Items with no toast and no row.
  evidence: Real (low), from before this change (2.5-T2c), from `bmad-review` (adversarial lens); the form's own close rules, not the picker's.

## Deferred from: 4.3-T2 build (tax line, totals and "Set up tax rate", 2026-12-02)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-3-t2-estimate-tax.md`
  summary: Check the look by hand against `layouts/estimate-tax/` at 360 px and 200% text: the tax line wrapping at large text, the ✕ "Close" on the pop-up's title row, "‹ Estimate" on its own row on Tax & Time zone, More active there.
  evidence: jsdom has no layout (risk 7 of the tests note); the build was verified by `npm run check` only.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-3-t2-estimate-tax.md`
  summary: After a reload on Tax & Time zone opened from the Estimate, "‹ Estimate" still shows (the router state survives the reload) but opens an empty form, since the kept draft died with the shell.
  evidence: Accepted in the build note (section 5, risk 2): the items were never saved.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-3-t2-estimate-tax.md`
  summary: The draft mark stays in the form's history entry after the draft is taken; it is harmless (the service holds nothing to match it), but a later Forward to that entry reads a stale mark.
  evidence: `EstimateDraftService.take` always empties the service, so a stale mark can never restore anything.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-3-t2-estimate-tax.md`
  summary: Keep the draft over a reload or a tab the phone killed on Tax & Time zone (for example in `sessionStorage` by its id), or say that the items could not be kept, instead of an empty form with no word.
  evidence: Real (medium), from `bmad-review` (adversarial lens); the build note accepted the loss (risk 2); a stored copy of the Line items needs a decision on where Customer prices may be kept.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-3-t2-estimate-tax.md`
  summary: `ProviderShell` imports `EstimateDraftService` from a feature, as it already does `CompanyProfileDraftService` and `TaxAndTimeZoneService`; record the exception in `.claude/rules/client.md` or provide such drafts through a `shared/` token.
  evidence: Real (low), from `bmad-review` (adversarial lens); the dependency rule says only lazy imports reference a feature.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-3-t2-estimate-tax.md`
  summary: Move the "state of the navigation, else of the history entry" read, now in `JobPage.openedFromHome`, `EstimateFormPage.draftMark` and `TaxAndTimeZonePage.returnTarget`, into one `shared/history/` helper.
  evidence: Real (low), from `bmad-review` (adversarial lens) and the build review; three copies of one rule can drift.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-5-t1-one-estimate-per-job.md`
  summary: When Epic 5 adds Invoices, add `&& !job.invoice` to the client's `canAddEstimate` (`shared/estimates/estimate-rules.ts`) and replace `NoJobInvoiceReader` with a real `IJobInvoiceReader` query through the isolation filter.
  evidence: Until then the server never refuses an Estimate for an Invoice. Once the reader is real, the client would offer **Add estimate** on a Job with an Invoice, and Save would be refused with `job.invoiced`, sending the form back to the Job with the toast "This job already has an invoice." (Design Note 4.5-T1, risks 2 and 6).
- source_spec: `_bmad-output/implementation-artifacts/spec-4-5-t1-one-estimate-per-job.md`
  summary: Close in Epic 5 the gap between the `job.invoiced` check and the Estimate save: the create handler checks `HasInvoiceAsync` before saving, with no constraint behind it. For example, make Invoice creation take the Provider's number the way `Estimate.Create` does (`TakeNextEstimateNumber` raises `Provider.Version`), so concurrent creates conflict and the loser is `resource.changed_elsewhere`, or check again inside the save.
  evidence: An Invoice created between the check and the Estimate save would leave a Job with both. This can't happen before Epic 5, and the unique index guards only one Estimate per Job, not the Invoice. Documented on `IJobInvoiceReader`.
- source_spec: `_bmad-output/implementation-artifacts/spec-4-4-t2-edit-and-delete-on-the-estimate-screen-and-form.md`
  summary: Decide whether Edit and Delete of a Draft Estimate must be hidden when its Job is Canceled or Completed (the new form already leaves for such a Job).
  evidence: Unverified (would be medium); `estimate-form-page.ts` checks only the Estimate's status. Settle it by checking whether the server lets a Canceled or Completed Job keep a Draft Estimate that can be edited (4.4-T1 checks only `estimate.not_draft`).

## Deferred from: 4.6-T1 build (estimate link API, 2026-12-04)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-6-t1-estimate-link-api.md`
  summary: No API test proves that a lost Generate link save (`GenerateEstimateLinkStatus.ChangedElsewhere`) answers `409 resource.changed_elsewhere`; only the handler and the repository race are tested.
  evidence: Real (low), from the 4.6-T1 verification-gap review. Closing it needs a substituted `IEstimateRepository` in `ApiFactory` that returns `ChangedElsewhere`; the mapping is one line, the same as for Edit.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-6-t1-estimate-link-api.md`
  summary: A link sent to the wrong person can't be stopped or replaced: the token is kept for good (the BA's decision of 4 Dec 2026), so the only way is to wait for the 7 days. Question for the BA: is a "New link" (a new token) needed?
  evidence: Real, by design (4.6-T1 blind review). The Design Note notes that a hash column or a new token can be added later without breaking links already sent. Today Cancel then Move to Active stops the link early, but the next Generate brings the same token back (4.6-T1 `bmad-review`).

## Deferred from: 4.6-T2 build (estimate screen with Generate link and Copy link, 2026-12-05)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-6-t2-estimate-screen.md`
  summary: A link that expires while the Estimate screen stays open still shows Copy link and "The link works until …" with a past date; the screen reads again only when it is opened again.
  evidence: Real (low; the date tells when, Design Note 4.6-T2 build, risk 4; edge-case review). Fix later by reading again on return to the foreground (as Home does) or treating `linkExpiresAt <= now` as no link.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-6-t2-estimate-screen.md`
  summary: The read-only link field grows with the link through `field-sizing: content`, which Safari doesn't support yet; there it stays two rows and scrolls at 200% text.
  evidence: Real (low; blind review). Check on an iPhone at large text; if it matters, size the field from the link length.
  closed: Done in the 4.6-T2 QA fixes (`design-note-estimate-screen-build.md`, section 9): the field (now `estimate-link-field`, under the sheet) has `rows="1"`, and where `field-sizing` is unknown the component sets its height from the link's `scrollHeight` whenever its width changes, so it fits its link in every browser: one row when the link fits, more only when it wraps. Checked in Chrome with `field-sizing` and with it switched off; not yet on a real iPhone.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-6-t2-estimate-screen.md`
  summary: The shared `Banner` sets the native `disabled` on its focused action while `busy`, so Try again drops the focus to the page during the request on every screen that uses it.
  evidence: Real (low; 4.6-T2 `bmad-review`, adversarial). Pre-existing in `shared/ui/banner/banner.ts`; the fix (aria-disabled with a tap guard) changes every banner, so it belongs to its own task. Where the focus goes when the banner appears is not part of this: it goes to the banner itself, as on every other screen, so its words are read, and Try again is the next Tab stop (the developer's decision after the 4.6-T2 QA check, A1; the handoff that said Try again takes the focus was wrong).

- source_spec: `_bmad-output/implementation-artifacts/spec-4-7-t2-customer-estimate-page.md`
  summary: No test pins that the service worker's `enabled` in `app.config.ts` depends on the start path; only `isCustomerPath` and `ngsw-config.json` are tested.
  evidence: Real (low), from the 4.7-T2 verification-gap review. Reverting `enabled` to `!isDevMode()` passes every test; closing it means moving the expression into a pure exported function and testing it.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-13-t2-estimates-tab.md`
  summary: The Estimates & Invoices screen copies the Jobs list's tabs (`document-tabs` from `job-tabs`) and its list styles (✕ clear, group title, cards gap, skeleton card) instead of sharing them.
  evidence: Real (low; 4.13-T2 build review, blind hunter). The copy was the Design Note's choice (section 4.3 item 2) to keep Story 3.7's code untouched; a later change to one tablist or list style can drift from the other. Fix: a shared tabs component in `shared/ui` (tab list, id prefix, panel id) and the shared rules in `styles/_list-page.scss`, used by Jobs and Estimates & Invoices.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-13-t2-estimates-tab.md`
  summary: Ctrl, Cmd or middle click on an Estimate card opens a new browser tab without the router state, so it shows "‹ Job" and marks Jobs, and `opened` still writes the pending search.
  evidence: Real (low; desktop only; 4.13-T2 bmad-review, adversarial and edge-case lenses). Every card link that passes a return target in router state (Home's Visit card, the Estimate form's Tax link) has the same gap. Fix: ignore modified clicks in `opened`, and fall back to a return target in the URL if a new tab must keep it.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-13-t2-estimates-tab.md`
  summary: The main nav, when no tab is requested, marks the tab twice: by `routerLinkActive` and by the `isUrlTab` bindings; and the `@if (activeTab())` switch re-creates the tab links, so a focused tab link loses focus when an Estimate from the list opens or closes.
  evidence: Possible (low; 4.13-T2 bmad-review, adversarial and edge-case lenses). The two-branch template keeps the frozen "follows the navigation" test green; one link per tab with one computed active flag needs that test reworked first.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-13-t2-estimates-tab.md`
  summary: The Estimates tab reads `GET /api/estimates` on every visit, also on ← Back from an Estimate and when it opens on `?tab=invoices`, so Back shows the skeleton again and loses the scroll position.
  evidence: Real (low; 4.13-T2 bmad-review, adversarial lens). The Jobs and Customers tabs read on every visit the same way. Fix: keep the last list in `EstimatesListService` and refresh it behind the shown list; read only while the Estimates tab is open.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-13-t2-estimates-tab.md`
  summary: Smaller points from the 4.13-T2 review: the counter's `role="status"` is created with its text (may not be announced); the card link's accessible name is all its text run together; the order inside a day relies on the server's order with no client test; a created date after the Provider's today would show "Tomorrow"; `?q=` stays in the URL on the Invoices tab and will pre-fill an Invoices search in Epic 5; the tabs stacked at large text do not move with ↑ ↓.
  evidence: Possible (low; 4.13-T2 bmad-review, adversarial and edge-case lenses). Each matches the Jobs list or the Customers list today; fix them together with the shared tabs and list styles above.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-13-t2-estimates-tab.md`
  summary: At 200% text the Estimate screen opened from the Estimates tab shows its worded back as "‹ Estim…": the shared screen header (worded back from 4.6-T2) truncates the label instead of wrapping it.
  evidence: Real (low; 4.13-T2 manual check, 360 px at 200% text). Not this task's code; fix in `layout/provider-shell/screen-header` so a stacked worded back wraps or fits, as `estimates_large_text` draws "‹ More".

## Deferred from: 4.8-T1 build (approve and reject from the link, 2026-12-06)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-8-t1-approve-and-reject-from-the-link.md`
  summary: The client's auth interceptor still sends the Provider's access token (and refreshes it on 401) on `/api/public` calls; take `/api/public` out of it when 4.8-T2 builds the Customer's page.
  evidence: Decided at the 4.8-T1 design stop: the server now ignores a token under `/api/public` (`HttpCurrentProvider`), so sending it only leaks it to a route that does not need it.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-8-t1-approve-and-reject-from-the-link.md`
  summary: `FK_EstimateEvents_Providers_ProviderId` is Restrict (SQL Server refuses a second cascade path); an account deletion added later must delete a Provider's events (or rely on the cascade through Estimates in the same statement) and be tested.
  evidence: Real only once a Provider can be deleted; today no production code deletes a Provider (4.8-T1 verification-gap and blind reviews).

- source_spec: `_bmad-output/implementation-artifacts/spec-4-8-t1-approve-and-reject-from-the-link.md`
  summary: The answer does not look at the Job's status, and `Job.Complete` does not stop the Estimate's link, so a Draft with a working link on a Completed Job could still be answered. Decide in Epic 5 when Complete is wired: stop the link on Complete, or refuse the answer.
  evidence: Real once a Job can be completed; today no production code calls `Job.Complete` (4.8-T1 `bmad-review`, adversarial lens).

- source_spec: `_bmad-output/implementation-artifacts/spec-4-8-t1-approve-and-reject-from-the-link.md`
  summary: On Reject, a stale version is `409 resource.changed_elsewhere` (reload); the 4.8-T2 page must keep the typed comment across that reload.
  evidence: Real for 4.8-T2; the server checks the version before the comment by design (4.8-T1 `bmad-review`).

- source_spec: `_bmad-output/implementation-artifacts/spec-4-8-t1-approve-and-reject-from-the-link.md`
  summary: Question for the BA: does an approval need evidence beyond the time and day (for example IP or browser), for a Customer who later says they never approved?
  evidence: Open product question from the 4.8-T1 `bmad-review`; the event row is the place to add it.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-8-t1-approve-and-reject-from-the-link.md`
  summary: After Cancel, Move to Active and Generate link the same token can answer again, so one Estimate can have several answer events; the first reader of the events (4.10 or 5.1) must take the latest, or an event must mark the cycle.
  evidence: Real by design (Reactivate clears the answer, the token is kept); nothing reads the events yet (4.8-T1 `bmad-review`).

- source_spec: `_bmad-output/implementation-artifacts/spec-4-12-t1-estimate-follows-its-job.md`
  summary: Every build rewrites `src/server/ServiceProvider.Api/openapi.json` with LF line endings while the working copy is CRLF, so the file shows as modified with no content change; add a `.gitattributes` rule (`eol=lf`) or normalise the generator's line endings.
  evidence: `git diff --ignore-cr-at-eol` is empty while `git status` lists the file after `dotnet build` (4.12-T1 `bmad-review`, adversarial lens).

- source_spec: `_bmad-output/implementation-artifacts/spec-4-12-t1-estimate-follows-its-job.md`
  summary: After 4.10-T1 (the answer email outbox) and 4.12-T1 are merged, add a test that an answer followed by Cancel job, Move to Active and Delete job before the worker runs deletes the unsent event and the worker goes on without an error.
  evidence: Delete job removes `EstimateEvents` by `ON DELETE CASCADE` (4.12-T1), and the outbox lives on those rows on another branch; 4.10-T1 handles "a claimed event that is gone" only for a claimed one (4.12-T1 `bmad-review`, adversarial lens).
- source_spec: `_bmad-output/implementation-artifacts/spec-4-11-t1-revise-a-not-approved-estimate.md`
  summary: Revise doesn't check the Job's status; once Epic 8 adds Job.Complete, a Completed Job's Not approved Estimate could be revised into a Draft the Customer can approve.
  evidence: Unverified (medium): Job.Complete has no caller outside tests today, so no Job can be Completed; settle it when Epic 8 wires Complete (refuse Revise with job.completed_locked, as create does).
- source_spec: `_bmad-output/implementation-artifacts/spec-4-11-t1-revise-a-not-approved-estimate.md`
  summary: Deleting a revised Draft, or its Job, cascades away its EstimateEvents with the Customer's rejection comment.
  evidence: The cascade and "a Draft can be deleted" are 4.8-T1 and 4.4-T1 rules, already reachable after Move to Active; Revise adds one more path to them (4.11-T1 note, risk 4). Decide with 4.10 (email) or 5.1 whether answered Estimates keep their events.
- source_spec: `_bmad-output/implementation-artifacts/spec-4-11-t1-revise-a-not-approved-estimate.md`
  summary: Nothing records that a revise happened or what the rejected version was; the Story 4.11 status timeline (UX-DR24) may need a "Revised" entry.
  evidence: Revise writes no event by design (4.11-T1 note, decision 2); the BA question is in section 7 of the note. A new event type needs a migration of CK_EstimateEvents_Type.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-11-t2-revise-form-with-the-customers-comment.md`
  summary: Add the Customer's-page test that, after a Revise, the open page shows "This estimate was just updated." and, after Refresh, the answer line is gone and Reject and Approve are back.
  evidence: The design note (risk 5) expects it as a test only, but the spec made it conditional and it was not written; the 4.7-T2 version check and the 4.11-T1 comment rule are covered separately.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-10-t1-email-to-the-provider.md`
  summary: An answer email whose last (3rd) try was claimed but never finished (a crash, a stop in the middle of a pass, or a database error in the claim or in that event's own mark: since the PR B review the other events of the pass still get their try) is never marked given up or logged, and a stop also uses up a try of every claimed event not reached yet; a sweep in the claim (a 3rd try whose lease ended → `EmailFailedAt` + the gave-up log) or a release of unreached claims on stop would close it.
  evidence: The crash case was accepted in Design Note 4.10-T1 decision 2; the stop case needs several events in one pass plus two earlier failures (4.10-T1 `bmad-build` review, finding 7).

- source_spec: `_bmad-output/implementation-artifacts/spec-5-1-t1-invoice-created-on-approval.md`
  summary: After approved, Cancel job, Move to Active, an edit of the Draft and a second approval (or a delete of that Draft and a new Estimate approved), the kept Pending Invoice still has the first approval's Line items, totals and day; and a Reject after Cancel and Move to Active leaves that Invoice Pending. The rejected case is a dead end: approved, Cancel job, Move to Active, then the Customer rejects the Draft from the link; the Estimate is Not approved, Revise is refused (`estimate.invoiced`, the Estimate is locked while the Job has an Invoice), Delete of the Estimate is refused and the Job can't be deleted, and the Provider's only move is Cancel job and Move to Active again, which gives the same locked Draft. Today the only exit for both cases, approved again and rejected, is deleting the Invoice (board 5.8 "Delete & add again" = epics 5.9), which is not built yet. Decide whether the Invoice follows the Estimate (5.5 or 5.8) and ask the BA.
  evidence: Decision 1 keeps the existing Invoice and no code refreshes it (`AnswerEstimateCommandHandler` adds an Invoice only when `job.Invoice is null`); 5.1-T1 `bmad-build` review, blind and edge-case layers. The rejected dead end was named in the mentor's review of PR #490.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-1-t1-invoice-created-on-approval.md`
  summary: `npm audit --audit-level=high` in `src/client` fails with 1 critical (cross-spawn) and 9 moderate advisories in transitive packages; update them in a dependency task.
  evidence: Seen on 2026-12-07 during 5.1-T1 with `package.json` and `package-lock.json` unchanged by the task, so it is not caused by it.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-1-t1-invoice-created-on-approval.md`
  summary: `EstimateRepository.FindCustomerAsync` (`dbContext.Customers.SingleOrDefaultAsync(customer => customer.Id == customerId)`, used by Estimate create) loads the Customer's two owned collections, Phones and Addresses, in one query, so it returns Phones x Addresses rows, and EF logs `MultipleCollectionIncludeWarning` for it. The fix is one line: add `.AsSplitQuery()` before `SingleOrDefaultAsync`.
  evidence: Seen with a temporary EF diagnostics probe during the mentor's review of PR #490 (5.1-T1); older code (4.1-T1), not changed by this PR. The rows stay few (a Customer has a handful of phones and addresses), so it is low priority; `JobRepository.FindAsync` and `PublicEstimateRepository.FindInvoiceSourceAsync` got the same fix in that review.

- source_spec: `docs/design/epic5/story1/design-note-invoice-part-of-the-job-screen.md`
  summary: The stub Invoice screen at `/jobs/:jobId/invoices/:id` takes any `:id` and any `:jobId` and never checks that the Invoice belongs to that Job; Story 5.3's page loads the Invoice (`GET /api/invoices/{id}`, 404 for another Provider's id) and must check the Job in the URL against `invoice.jobId` (a mismatch is a not-found).
  evidence: 5.1-T2 `bmad-build` review: the stub reads no data, so nothing is exposed today; the check belongs to the page that loads the data.

- source_spec: `docs/design/epic5/story1/design-note-invoice-part-of-the-job-screen.md`
  summary: The stub Invoice screen shows only its header, with an empty body; if the empty screen should say something until Story 5.3 (one line such as "Coming soon", as the Estimate's Revise did), add it then.
  evidence: 5.1-T2 `bmad-build` review: the stub is expected until 5.3, and the BA question 1 in the note was answered "title and back only".

- source_spec: `_bmad-output/implementation-artifacts/spec-5-2-t1-add-an-invoice-directly-in-a-job-server.md`
  summary: Create invoice and Create estimate now check the Job's `Version` in their save (5.2-T1, decision H), which stops a document on a Job changed before the save; the other side is open: a Cancel job (or Complete) that saves after a create has read the Job. Story 5.4 (5.4-T1, #482) must close it when Cancel loads the Invoice and changes its status, with a test of a create racing a Cancel.
  evidence: 5.2-T1 `bmad-build` review: `CarryStatusToDocuments` does not touch the Invoice yet, so today the Invoice stays Pending either way and nothing breaks; the guard of decision H covers one side only.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-2-t2-invoice-form-and-add-invoice-on-the-job-screen.md`
  summary: Add `hasInvoice` to the Jobs list item (`JobListItemResponse`, `GET /api/jobs`) in 5.6, and pass it to `canAddEstimate` in Choose job (`shared/documents/job-choice.ts` `jobsToChoose`) and in Add estimate of the Estimates list (`estimates-and-invoices-page.ts`), which pass `false` today; Choose job for Invoices (5.6) needs it anyway.
  evidence: 5.2-T2 design note, decision D1: until then Choose job of the Estimates list can offer a Job that has an Invoice, and Save is refused with `job.invoiced` (handled: Choose job opens again with "That job can't take an estimate any more. Choose another job."). A server change, out of scope for a client task.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-2-t2-invoice-form-and-add-invoice-on-the-job-screen.md`
  summary: Before the document form gets a sixth mode (Edit invoice, 5.7; then Revise invoice, 5.12), collect the differences of its modes in `shared/documents/document-form-page/document-form-page.ts` into one `Record<FormMode, ModeSpec>`: what it reads, the open gate (`awayTargetOf`) and required status, the "‹ back" target, where Save goes, the draft key, `canDelete`, the pinned comment, the Job field, and Save active with no changes. The failure handling (`onSaveFailed`) stays a function for each mode or a `switch` that must cover every mode. Estimate: about 250–300 changed lines in the page, no spec changes.
  evidence: PR #519 review: the five modes (new, edit, revise, fromList, newInvoice) are spread over about 40 `this.mode === …` / `editsEstimate()` conditions and nested ternaries; only `saveRequest` has a `switch` that must cover every mode, so a new mode that misses one condition silently falls into an Estimate branch with no compile error. A `Record` over `FormMode` makes the compiler ask for every field of a new mode. Not a blocker; kept out of the 5.2-T2 stack to keep its scope.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-2-t2-invoice-form-and-add-invoice-on-the-job-screen.md`
  summary: Together with the mode table above, replace the document form's lifecycle flags (`saving`, `reloading`, `deleting`, `awayFailed` signals and the plain `sending` and `leaving` fields, with about 40 guards such as `if (this.sending || this.leaving || this.reloading)`) by one `phase` signal: a union with a `kind` (`loading`, `editing` with its failure, `saving`, `reloading`, `deleting`, `leaving` with the toast to show after it, `loadFailed`) and one `transition(event)` with a `switch` that must cover every phase. The overlays (tax prompt, Discard, Delete, Item picker, Choose job) keep their own small state. No state machine library. Estimate: about 150–200 more changed lines.
  evidence: PR #519 review discussion: the flags allow combinations that must never happen (saving and reloading at once, a toast after `leaving` was reset), which is where the 5.2-T2 reviews found bugs (a saved Invoice whose screen did not open left an active Save; toasts over a form that had not left). The five Estimate form specs and the Invoice form spec test behaviour, not flags, so they cover the refactor.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-t1-expense-model-and-add-api.md`
  summary: Add an over-the-top amount (`1000000.00`) to the CHECK theory of `AddExpensesMigrationTests`, so the upper bound of `CK_Expenses_Amount` is tested.
  evidence: Real (low): the test refuses only 0 and -1, so a CHECK without `<= 999999.99` passes every test while `decimal(9,2)` still holds 1,000,000.00. Left because 6.1-T1 does not change its committed tests (bmad-review of 6.1-T1, verification gap).
  closed: done in 6.1-T1 at the developer's request: the theory, renamed `An_amount_of_0_or_less_or_over_999999_99_is_refused_by_the_CHECK`, also refuses `1000000.00`.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-t1-expense-model-and-add-api.md`
  summary: Raise the local `dotnet-ef` tool in `dotnet-tools.json` to EF Core's 10.0.16 and the versions in `.claude/rules/server.md`.
  evidence: Real (low): EF Core is 10.0.16 since 530c59de, the tool is 10.0.14 and warns on every migration; the `AddExpenses` snapshot already carries ProductVersion 10.0.16.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-t1-expense-model-and-add-api.md`
  summary: `ChangePasswordTests.Logs_contain_no_email_or_password` fails now and then in a full `dotnet test` run with "Cannot access a disposed object" while writing to a logger.
  evidence: Real (low, flaky): it failed once in the full Release run of 6.1-T1 (`System.AggregateException: An error occurred while writing to logger(s)`) and passed 3 of 3 runs on its own; not related to the Expenses. A logger that outlives its test host is the likely cause; it can fail CI at random.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-t2-add-expense-sheet-and-expenses-part.md`
  summary: The Add expense sheet's Enter block and read-only fields while saving have no test (also untested in job-form and visit-sheet).
  evidence: Removing the `(keydown.enter)` bindings or `readonly(...)` in expense-sheet leaves every test green.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-t2-add-expense-sheet-and-expenses-part.md`
  summary: The Expenses part's Total row is an `<li>` in the same list as the expenses, so a screen reader counts it as one more expense.
  evidence: `expenses-part.html` puts Total in the `<ul>`; the committed part and page specs read rows through `li` incl. Total, so a fix needs a test change.
  closed: Done in 6.3/6.4/6.5-T1 (`spec-6-3-t1-expenses-fold-and-job-profit.md`): the Total row is a `<p>` under the list, inside the same card; `expenses-part-fold.spec.ts` checks that the list holds only expenses.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-t2-add-expense-sheet-and-expenses-part.md`
  summary: `.claude/rules/client.md` does not say the Job page owns the Add expense sheet, its history entry, the merge with `version` + 1 and the reload.
  evidence: The 6.1-T2 rules entry names the new files and `addExpense` only.

## Deferred from: 5.3-T1 build (invoice link API, 2026-12-08)

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-t1-invoice-link-api.md`
  summary: The story that builds the Customer's Invoice page and `GET /api/public/invoices/{token}` (tracker Story 5.9, card #480; `epics.md` numbers it 5.10, Customer opens the Invoice link) must add that path (and any action under it) to the log redaction: `EstimateLinkTokenRedactor` hides only `/api/public/estimates/{token}`, so an Invoice token in a public request path would reach the request logs.
  evidence: Design Note 5.3-T1, risk 4. No public Invoice route exists in 5.3-T1, so no token reaches a log path today; the Invoice token is stored as it is (not hashed), so a logged one would open the Customer's Invoice and Pay from 5.9/5.10.

## Deferred from: 5.3-T2 build (Invoice screen, 2026-12-10)

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-t2-invoice-screen.md`
  summary: `shared/documents/document-sheet/document-sheet.scss` is over the Angular component style budget (6.36 kB against the 5 kB warning limit in `angular.json`); split its sections into partials or child components, or raise the budget on purpose, before it reaches the error limit.
  evidence: `npm run build` warns "document-sheet.scss exceeded maximum budget. Budget 5.00 kB was not met by 1.36 kB with a total of 6.36 kB." The file was already over the limit before 5.3-T2, which added about 150 bytes (the end slot). `customer-estimate-page.scss` (6.28 kB) and `company-profile-form.scss` (5.50 kB) give the same warning. A warning only: `npm run check` passes.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-t2-invoice-screen.md`
  summary: The Generate link and Copy link logic (`generate()`, `copyLink()`, the `generating`, `failed` and `copyFailed` states, and the focus moves after them) is repeated in `features/estimates/estimate-page/estimate-page.ts` and `features/invoices/invoice-page/invoice-page.ts`; move it into one shared helper in `shared/documents/` when Story 5.7 (Edit invoice) or 8.9 (Paid in cash) next changes this logic.
  evidence: 5.3-T2 review (triage row 14): the Invoice screen was built as the Estimate screen's twin per Design Note 5.3-T2, and only `readsAgainAfterGenerate` and `worksUntilOf` were shared, so a change to the link flow must be made in both pages or they drift apart.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-4-t1-invoice-follows-its-job.md`
  summary: A Job canceled while an Invoice is being made directly for it can keep a Pending Invoice: Cancel job reads the Job with no Invoice, the direct create saves its Invoice (it checks the Job's Version but does not raise it), then the cancel save passes its own Version check. Close it with the Estimate create's same window (5.2), e.g. by having the document creates raise the Job's Version or by a save-time check.
  evidence: bmad-review of 5.4-T1 (edge-case lens). `IJobRepository.GuardVersion` checks the Job's Version without raising it, so the cancel save that read the Job before the create still succeeds; the window is the time between two taps on one phone, so it was not fixed in 5.4.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-7-5-8-t1-edit-delete-and-add-again-of-an-invoice-server.md`
  summary: Edit and Delete of an Invoice check only that the Invoice is Pending, not the Job's status, so if Epic 8 lets a Job be completed while its Invoice is still Pending, the Invoice could be edited, or deleted with no way back (Add again refuses a Completed Job).
  evidence: maybe-false, unverified medium (5.7/5.8-T1 review rows 1–2): `Job.Complete` has no caller outside tests today; settle it when Epic 8 decides whether Complete needs a Paid Invoice.
  
- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-t2-invoice-screen.md`
  summary: When the Job is deleted in another tab, its Pending Invoice (or Draft Estimate) goes with it: Generate link gets `404`, the read again gets `404` too, and the screen shows "Couldn't load. Check your signal and try again." with a Try again that can never work. Fix it in both screens (Invoice and Estimate) together with the shared link-flow helper above: check `isNotFound` and show a text of its own, or go to the Jobs list, since the Job is gone as well. The text and where to go are the BA's decision.
  evidence: Mentor's review comment on PR #533. Both pages turn every failed read into the generic load error; `isNotFound` (`api/api-errors.ts`) is not checked there. Not a blocker; recorded rather than fixed in 5.3-T2.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-9-t1-public-invoice-endpoint.md`
  summary: Add the tests of the Invoice's public read (`PublicInvoicesControllerTests`, `PublicInvoiceReaderTests`) that use the real Edit and Delete of an Invoice instead of fixtures once 5.7-T1 and 5.8-T1 (#546, #547) are merged: an Edit raising `Version` seen on `/version`, and a deleted Invoice's link giving the same `404`.
  evidence: Design Note 5.9-T1, decision 9: the tests set `Version` and delete the row through the database, so a later change to how an Edit raises `Version` is caught only by 5.7/5.8-T1's own tests.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-9-t1-public-invoice-endpoint.md`
  summary: Tie the Invoice answer columns `PaidOn`, `RejectedOn` and `CustomerComment` to the status with a domain guard and a database CHECK, in the tasks that write them: 5.10-T1 for `RejectedOn` and the comment, 8.2 for `PaidOn`.
  evidence: Review of 5.9-T1 found nothing stops both dates being set, a Paid Invoice with no `PaidOn`, or a comment with no `RejectedOn`. The public read only hides the comment while `RejectedOn` is null. Nothing writes these columns yet, so the writer should own the invariant rather than 5.9-T1 guessing its rules. Also for 5.10-T1: a Rejected Invoice canceled with its Job and moved back to Active becomes Pending but keeps `RejectedOn` (and the comment), so after Generate link the page would show a rejection on a Pending Invoice; the move back to Active must clear them.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-5-t2-invoices-tab.md`
  summary: When 5.6 makes **Add invoice** check the Jobs before it opens the new Invoice form or the no-Job message (as Add estimate does today), widen the tab guard of `checkJobsAndOpen` in `estimates-and-invoices-page.ts`: it now goes on only when the open tab is `'estimates'`; make it go on only on the tab where the Add was tapped, keeping the tab-change count check (`tabChanges`). Add the Invoices copies of the Add estimate tab-switch tests in `estimates-and-invoices-page.spec.ts`: Add invoice, then a switch to Estimates: no form and no message; a switch to Estimates and back during the check: still no form and no message; a failed check after a switch: the jobs banner on Estimates; Try again on Estimates that works: the banner goes and no Invoice form opens.
  evidence: 5.5-T2 (developer's question after PR #541): today Add invoice only shows the "Coming soon" toast at once, with no read and nothing to open, so a tab switch cannot interrupt it and a test would only pin a toast that 5.6 replaces. Once Add invoice reads the Jobs, the same race as Add estimate exists: a check that answers after a switch must not open the form.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-6-t1-add-an-invoice-from-the-invoices-list.md`
  summary: When `canAddEstimate` and `canAddInvoice` give different answers for a Jobs list item, add a form test that fails if `[kind]` is dropped from `<app-choose-job>` in `document-form-page.html`.
  evidence: 5.6-T1 review (triage 19): today both rules give the same answer for a list item, so no test can observe the `kind` input of Choose job on the form; the filter itself is covered by `choose-job.spec.ts` and `job-choice.spec.ts`.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-10-5-11-t1-reject-an-invoice-emails-to-the-provider-and-revise-api.md`
  summary: Fix the missing separator ("a Pay of a Canceled one) already answered") in the `InvoiceRule.cs` line, and the tree column of the new Reject and Revise lines, in `.claude/rules/server.md`.
  evidence: 5.10/5.11-T1 review (triage 17): the Invoice lines edited by this task read wrongly; the fix edits an agent rule file, so it is deferred.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-9-t2-customer-invoice-page-and-payment-page.md`
  summary: Add a test that `CustomerInvoiceStore` drops a read answered for a token that is no longer current.
  evidence: The `loads` guard in `customer-invoice.store.ts` is untested (the token-change test uses synchronous reads); the race needs two tokens in one document, which no UI produces today.

- source_spec: `_bmad-output/implementation-artifacts/spec-gh-636-ci-checks-a-pull-request-needs.md`
  summary: Watch the first push-to-main run after the CI task (#636) merges: `Save the tested api and migrator images`, the gha cache write, `Publish images` and `Deploy to staging` must run, not skip. Unverified; would be high if they skip. Also note how much the cache write adds to `Smoke test` and `Web image` on these pushes: the first write (on the throwaway branch) added about 4.5 minutes; if repeat writes stay above about 1.5 minutes, the cache saves less than it costs and the three Docker actions should go.
  evidence: Review finding VG2 of the CI task (#636); these steps run only on `main` and cannot run before the merge.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-3-t1-expenses-fold-and-job-profit.md`
  summary: Correct the comment on `tooMany` in `expense-sheet.ts`: it calls the behaviour temporary "until Story 6.3 hides Add expense at 20".
  evidence: 6.3/6.4/6.5-T1 review: Add expense is now hidden at 20, and the sheet still closes with no banner when the 20th expense came from another device (decision 5). Only the comment is wrong; the approved spec kept the expense sheet unchanged.
  closed: Done in 6.3/6.4/6.5-T1 after the review, with the developer's agreement: the comment now says when `tooMany` still happens.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-3-t1-expenses-fold-and-job-profit.md`
  summary: Correct the XML doc of `Total` in `InvoiceSummaryResponse.cs` ("copied from the approved Estimate") and generate `openapi.json` and the client again.
  evidence: 6.3/6.4/6.5-T1 review: an Invoice can be made without an Estimate and can be edited, so the text is wrong; it is older than this task.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-3-t1-expenses-fold-and-job-profit.md`
  summary: Give the client's lists drawn with `list-style: none` the role `list`, so VoiceOver in Safari announces them as lists.
  evidence: 6.3/6.4/6.5-T1 `bmad-review`: Safari is known to drop the list meaning of a `<ul>` with `list-style: none` unless it has `role="list"`, and no list of the client has the role. Not checked on an iPhone; a check with VoiceOver on the Job screen's Expenses settles it.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-6-t1-emails-to-the-provider-new-layout-and-job-link.md`
  summary: When a new event type is added to `EstimateEventType` or `InvoiceEventType` (for example "viewed"), give it its `CustomerActionKind` and words in `CustomerActionEmail` and the switch in its outbox's `FindAsync`, and add it to `Every_*_type_is_known_to_this_outbox` in the two outbox test classes. Also decide then whether an event with no email should be settled instead of left with `EmailSentAt` and `EmailFailedAt` both empty: for example a dedicated exception for "no email for this type" that `SendAnswerEmailsHandler` catches and answers with `MarkFailedAsync` and the `GaveUp` log, while any other exception (the database down) stays a retried try.
  evidence: 6.6-T1 review: an unknown event type throws in `FindAsync` after the claim has used a try; the general catch only logs `EventFailed`, so after three tries the event is never claimed again and shows no failure in the database. Marking every exception as failed would give up on a good email after a short database outage, so the split needs its own task.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-7-t2-notifications-screen-bell-dot-and-tab-dots.md`
  summary: Make a header back with `alwaysUrl` replace the current entry instead of adding one, so the phone's Back after it does not return to the screen just left. Today `ScreenHeader.backTo` calls `router.navigateByUrl(url)` with no `replaceUrl`. Decide whether every `alwaysUrl` back replaces (the Job screen's "‹ Jobs" and Estimates & Invoices' "‹ More" opened from Notifications) or only some, for example through `AppHistoryService.backTo`, which already replaces when the entry before is not the target; then check each screen that uses it.
  evidence: 6.7-T2 review (adversarial): after "‹ More" on Estimates & Invoices opened from Notifications, the phone's Back opens Estimates & Invoices again. The behaviour is older than 6.7-T2: `alwaysUrl` came with the Job screen's "‹ Jobs" (`job-page.ts`), so it is recorded rather than changed in this task.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-3-t6-delete-a-customer-with-no-jobs.md`
  summary: Make the deadlock checks of `EstimateRepository`, `InvoiceRepository` and `PublicInvoiceRepository` run: catch `Exception` in place of `DbUpdateException`, and let `SaveFailure.IsDeadlockVictim` also look inside an `InvalidOperationException`; with a test that makes a real deadlock.
  evidence: Found while 2.3-T6 was prepared, with a real deadlock in a test: with no retry set up, EF Core throws a deadlock as an `InvalidOperationException` around the `DbUpdateException`, so `catch (DbUpdateException) when (IsDeadlockVictim)` never runs and the request ends as a `500` instead of a lost save. Nothing is half saved. Deadlock handling was out of scope of 2.3-T6, so the three files are unchanged.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-3-t6-delete-a-customer-with-no-jobs.md`
  summary: In `CreateEstimateCommandHandler` and `CreateInvoiceCommandHandler`, change the comment "(a Customer is never deleted)" to "(a Customer with a Job can't be deleted)".
  evidence: 2.3-T6 review: a Customer with no Jobs can be deleted since Story 2.3. The conclusion of both comments still holds, because an Estimate or Invoice always has a Job. The two files were out of scope of 2.3-T6.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-3-t6-delete-a-customer-with-no-jobs.md`
  summary: In Edit customer, let **Keep it** of the archive dialog also take away the banner of an archive that failed before, as **Keep it** of the delete dialog does.
  evidence: 2.3-T6 review: after a failed archive, Archive customer and then Keep it leave "Couldn't save…" with **Try again**, which archives with no second question. Older than 2.3-T6 (2.3-T3).

- source_spec: `_bmad-output/implementation-artifacts/spec-2-3-t6-delete-a-customer-with-no-jobs.md`
  summary: Make `AddNotificationsMigrationTests.Deleting_a_Provider_deletes_its_notifications_and_tab_times_but_not_another_Providers` stable, for example with a database of its own (`SqlServerTestDatabase.GetOwnMigratedDatabaseConnectionStringAsync`).
  evidence: 2.3-T6 checks, 17 Dec 2026: the test failed with "Transaction … was deadlocked on lock resources with another process" in 1 of 11 runs of `ServiceProvider.Infrastructure.Tests` with the new `CustomerDeleteTests` and in 1 of 8 runs without them, so it is older than 2.3-T6. It deletes a Provider in the database that the other test classes write to at the same time.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-3-t6-delete-a-customer-with-no-jobs.md`
  summary: Give `CustomerService.load` a time limit and a status text, for **Reload** in Edit customer and for the read after a refused delete.
  evidence: 2.3-T6 review: while the Customer is read, the form is locked (nothing can be tapped while a request is on its way), and on a connection that hangs it stays locked with no text. Reload has done this since 2.1-T3.

- source_spec: `_bmad-output/implementation-artifacts/spec-2-3-t6-delete-a-customer-with-no-jobs.md`
  summary: Decide what the phone's Back does while Edit customer sends a Save, an Archive or a Delete. New job holds it through `requestClose()`; Edit customer does not.
  evidence: 2.3-T6 review: Back leaves the card, the request still goes on, and a failed or refused one is not reported. The same for Save and Archive before 2.3-T6.

- source_spec: `_bmad-output/implementation-artifacts/spec-gh-637-speed-up-server-tests.md`
  summary: Add a check that every RateLimiting policy is raised on the shared ApiFactory hosts (the test-project/filter check is done: TestInfrastructureSyncTests).
  evidence: Both lists are kept by hand (a comment and a string list); a new test project or policy would be skipped or fail by order without a signal.

- source_spec: `_bmad-output/implementation-artifacts/spec-gh-713-list-order-lock-lines-and-spacing.md`
  summary: Check in a real browser that the Taxable label of a Line item row is as tall as the one of a My Items row.
  evidence: Review of #713: jsdom drops a `padding` with variables, so `document-line.spec.ts` and `item-row.spec.ts` read the stylesheet text. A more specific rule would bring BUG-063 back with the tests green. The client has no browser-based tests.
