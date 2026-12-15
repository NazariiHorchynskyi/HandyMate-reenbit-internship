---
title: '6.6-T1 Emails to the Provider: new layout, link to the Job, and Invoice emails'
type: 'feature'
created: '2026-12-15'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'e6a754220959c1a1d5fe44c3e7d5636a16edf2d8'
context:
  - '{project-root}/docs/design/epic6/story6/design-note-emails-to-the-provider-new-layout-and-job-link.md'
  - '{project-root}/.claude/rules/server.md'
  - '{project-root}/layouts/provider-emails/emails_to_the_provider.png'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Provider's emails for a Customer's answer (Estimate approved or rejected, Invoice rejected or paid) are two plain classes with no greeting, box, sign-off or link, and the Invoice-paid subject carries an amount the story does not have. Story 6.6 (issue #586) wants one email with a new layout and a plain-text link to the Job.

**Approach:** Build exactly what the design note says (sections 2 and 4): one `CustomerActionEmail` replaces `EstimateAnswerEmail` and `InvoiceAnswerEmail`; port `IJobLinkBuilder` implemented by `ClientLinkBuilder` (`{Client:BaseUrl}/jobs/{jobId}`); both outboxes also read the Job id. Client: two tests only.

## Boundaries & Constraints

**Always:**
- Texts (issue #586 and the mockup): subject "{Customer} approved|rejected estimate {number}", "… rejected|paid invoice {number}" (one line, no amount); sentence per event: "… approved estimate E-0001. The invoice is ready in the app.", "… rejected estimate E-0001 and asked for a change.", "… rejected invoice I-0001 and asked for a change.", "… paid invoice I-0001. The job is now Completed."; next step: "See the estimate and the invoice in the job:", "Revise the estimate in the job:", "Revise the invoice in the job:", "See the job and its profit:"; link "Open the job in HandyMate"; "Thanks," "The HandyMate team"; no footer (dropped on 15 Dec 2026: the mockup shows one, the BA decided to leave it out).
- Box rows: Job, Customer, Total ("$1,234.56"), "Approved"|"Rejected"|"Paid" with MM/DD/YYYY, and Comment for a rejection. "Rejected" follows the event type (also a NotApproved Estimate).
- Customer name is the copy on the document. Everything the Customer or Provider typed is HTML-escaped; comment line breaks kept; the subject is one line.
- The link is only `{Client:BaseUrl}/jobs/{jobId}`, no token or query, the only `<a>`; plain text elsewhere shows it as text, not a button. Product name is one constant. Inline styles and a plain table, no template engine, no new package.
- The email goes only to the document owner's account email. Claim, retry, give-up, isolation and no-event-for-own-actions behaviour stay as built; log names and the config key stay.
- New `.cs` files follow `src/server/.editorconfig`; `dotnet format --verify-no-changes` and a Release build with 0 warnings pass at the end of each phase.

**Never:**
- Change events, migrations, worker, policy, API, `openapi.json`, `.env.example`, docker-compose or Bicep; add `App:BaseUrl`.
- Change the not-found text ("This job no longer exists.") or write in-app notifications (Story 6.7).
- Commit, push or stage anything. Start the next phase without the developer's word.

**Phases (decided by the developer):** two phases with a stop between them.
- Phase 1, tests: compiling stubs (`CustomerActionEmail`, `IJobLinkBuilder` and its `ClientLinkBuilder` member throw `NotImplementedException`; the old classes stay until phase 2) and the failing tests, including the two client tests. Every new test compiles and fails on an assertion or a stub; every existing test still passes. No EF configuration or migration. STOP and report which tests fail and which pass; wait for "continue".
- Phase 2, implementation: make the tests pass, delete the old classes and tests, update docs, run all checks. The bmad-build review runs once, after phase 2.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Each of 4 events | Event row with Job | One email with that subject, sentence, box, next step, link, no footer | N/A |
| Rejection comment | `"<b>x</b>\nline 2"` | Escaped, `<br>` for the break, in the box and plain text | N/A |
| Hostile names | Customer name with line break or markup | One-line subject; escaped body | N/A |
| Document or Job gone | Event without its row | Nothing sent (`FindAsync` returns null) | Handler as today |
| Wrong owner | Event of another Provider | No mix: every join matches the event's Provider | N/A |
| Link | Any event | Exactly one `<a href="{BaseUrl}/jobs/{jobId}">`; text has the same address; no `?`, no token | N/A |
| Client | Signed out on `/jobs/{id}`; deleted Job | Sign-in then the same Job (not Home); not-found screen | Small fix only if the return URL is lost |

</frozen-after-approval>

## Code Map

- `Application/Email/EstimateAnswerEmail.cs`, `InvoiceAnswerEmail.cs`, `EstimateAnswerEmailData.cs`, `InvoiceAnswerEmailData.cs` -- replaced by `CustomerActionEmail` (`Create(CustomerActionEmailData)`), a `CustomerActionKind` enum and `CustomerActionEmailData` (id-only `ToString`; adds `JobId`/link); reuse `AnswerEmails/AnswerEmailText` (`FormatMoney`, `FormatDate`, `Encode`, `NormalizeBreaks`, `OneLine`).
- `Application/Invoices/IInvoiceLinkBuilder.cs`, `Estimates/IEstimateLinkBuilder.cs` -- pattern for the new `IJobLinkBuilder` (in `Application/Jobs/`, `Uri JobPageLink(Guid jobId)`).
- `Infrastructure/Client/ClientLinkBuilder.cs` -- implements it; `JobPagePath = "/jobs"` constant with a comment like `/e` and `/i`; register in `Infrastructure/DependencyInjection.cs` (lines 160–163).
- `Infrastructure/Persistence/EstimateAnswerEmailOutbox.cs`, `InvoiceAnswerEmailOutbox.cs` -- `FindAsync` select adds `job.Id`, builds the link, calls `CustomerActionEmail.Create`; constructor takes `IJobLinkBuilder`; claim and marks unchanged.
- `Application/AnswerEmails/AnswerEmailToSend.cs`, `SendAnswerEmailsHandler.cs`, `IAnswerEmailOutbox.cs` -- unchanged.
- Tests to replace or update: `Application.Tests/Email/EstimateAnswerEmailTests.cs` and `InvoiceAnswerEmailTests.cs` (→ `CustomerActionEmailTests`), `Infrastructure.Tests/Persistence/EstimateAnswerEmailOutboxTests.cs` and `InvoiceAnswerEmailOutboxTests.cs` (subject, body, link; claim/retry/isolation cases stay green), `Infrastructure.Tests/Client/ClientLinkBuilderTests.cs`, `Application.Tests/AnswerEmails/SendAnswerEmailsHandlerTests.cs` (data class use), `Api.Tests/Controllers/PublicEstimatesControllerTests.Email.cs`, `PublicInvoicesControllerTests.Email.cs`, `JobsControllerTests.InvoiceEditDelete.cs` (subject text), `ArchitectureTests/IgnoreQueryFiltersTests.cs` if classes change.
- Client (`src/client/src/app`): `auth/auth.guard.ts` + `auth.guard.spec.ts` and `features/auth/sign-in/sign-in-page/sign-in-page.spec.ts` (sign-in returns to `/jobs/{id}`; `toSafeReturnUrl` in `auth/return-url.ts`); `features/jobs/job-page/job-page.spec.ts` line 413 already covers the 404 text (add a test only if a route-level case is missing).
- Docs after build: `.claude/rules/server.md` (Email, Client, AnswerEmails entries) and `epic-6-context.md` if needed.

## Tasks & Acceptance

**Execution:**
- [x] `tests/*` -- failing tests per the matrix and the design note: `CustomerActionEmailTests` (4 events, subject, sentence, box rows, next step, link, no footer, escaping, breaks, 1 `<a>`), `ClientLinkBuilderTests` (job link, trailing slash, no token), outbox tests (Job id link, no footer, owner's email only), API email tests, two client tests -- compile against stubs
- [x] `Application/Email/CustomerActionEmail*.cs`, `Application/Jobs/IJobLinkBuilder.cs`, `Infrastructure/Client/ClientLinkBuilder.cs` -- add (stubs first if phased), delete the old classes and tests
- [x] Both outboxes and DI -- read Job id, build link and message
- [x] Client tests (sign-in return to `/jobs/{id}`; not-found of a deleted Job); fix only if a test shows the Job route is lost
- [x] `.claude/rules/server.md` -- update Email, Client and AnswerEmails entries
- [x] Run the CLAUDE.md "Commands" checks (server format, Release build, tests, vulnerable packages; client `api:generate` (no change expected), `npm run check`)

**Acceptance Criteria:**
- Given any of the four events, when the worker runs, then the account email gets one message that matches the mockup text and rows, with the one Job link and no token.
- Given the full test run, then all old claim, retry, give-up and isolation tests pass and `openapi.json` is unchanged.
- Given the stack runs locally, when a Customer answers, then the email in Mailpit looks like the mockup (manual check).

## Implementation Notes

- Phase 1 (2026-12-15), by a subagent: `CustomerActionKind`, `CustomerActionEmailData`, a throwing `CustomerActionEmail.Create`, `IJobLinkBuilder` and a throwing `ClientLinkBuilder.JobPageLink`; tests for the email, the link builder, both outboxes, two API email tests, two client tests. On the stubs 43 new server tests failed (Application 31, Infrastructure 10, Api 2); the client tests already passed (the Job route keeps the way back on sign-in; no client fix).
- Phase 2 (2026-12-15), by a subagent, checked against the diff: `CustomerActionEmail.Create` (inline styles, plain table, one `<a>` with no style), `ClientLinkBuilder.JobPageLink` (`JobPagePath = "/jobs"`), both outboxes read the Job id and build the link; the four old email classes and their two test files deleted; handler tests moved to the new data class; `server.md` updated. The comment is in curly quotes as in the mockup.
- Verification: format clean, Release build 0 warnings, `openapi.json` unchanged. `dotnet test -c Release`: Application 1106/1106, Architecture 22/22, Infrastructure 632 (2 skipped), Domain and Api fail only on the missing `Europe/Kyiv` time zone. `PasswordResetTests` fail at random (a disposed `EventLogInternal` logger, a different test each run; code not touched here). Client `npm run check` passes. Review patch: a real-route test in `app.routes.spec.ts`. The Mailpit check is not done.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | blind, edge | Plain-text `Job:`, `Customer:` and footer lines take values raw, so a line break could forge a row | low | The old plain text did the same; the Job description, Customer name and business name are one-line fields checked on Save | rejected (low) |
| 2 | edge | Blank Customer name or U+2028 in the subject | false | The Customer name is required and `OneLine` handles CR and LF, the header injection characters | rejected (false) |
| 3 | edge | Empty or whitespace comment on a rejection shows an empty quote row | false | A rejection's comment is required and trimmed on the server (`CleanComment`), so it is never blank | rejected (false) |
| 4 | edge, blind, gap | Estimate outbox maps any non-approved type to Rejected; the Invoice one throws; the Invoice unknown-type guard is untested | low | `CK_EstimateEvents_Type` and `CK_InvoiceEvents_Type` allow only the two names, so no row with another type can exist or be tested; the old Estimate class did the same | rejected (low) |
| 5 | edge, blind | `Client:BaseUrl` empty or not absolute breaks the link | false | `ClientOptionsValidator` fails the start of the application for it | rejected (false) |
| 6 | blind | A Customer's comment can hold a URL beside the trusted link | low | The comment was already in the old email; the story puts it in the box; mail clients link URLs themselves | rejected (low) |
| 7 | blind | Product name hardcoded | false | Design note decision 5: one constant on purpose | rejected (false) |
| 8 | blind | Fixed sentences ("The invoice is ready", "now Completed") | false | The texts are the story's; approval creates the Invoice and a Pay completes the Job (Stories 5.1, 5.9) | rejected (false) |
| 9 | blind | Paid subject has no amount | false | Design note risk 1 records it | rejected (false) |
| 10 | blind | Link is plain text, not a button | false | Story 6.6: the link is plain text, not a button | rejected (false) |
| 11 | blind | Outbox code duplicated | false | Design notes of 5.10/5.11 choose one outbox per kind | rejected (false) |
| 12 | blind | Test workarounds (unused theory parameters, no whitespace-only name, no markup in job title) | low | Cosmetic; the escaping is tested in `CustomerActionEmailTests` | rejected (low) |
| 13 | blind | Retry sends an old "Revise" text | false | The link is the Job's address, which never changes; the text follows the event | rejected (false) |
| 14 | blind | Docs: `client.md` and CLAUDE.md | false | No client code, package or folder changed; `server.md` is updated | rejected (false) |
| 15 | gap, blind, edge | Client guard test uses its own route table, so the real `/jobs/:id` route is not proven | medium | `auth.guard.spec.ts` mounts `jobs/:id` itself; the real table was untested for it | patch (a test in `app.routes.spec.ts` on the real routes) |
| 16 | edge | No client test for a deleted Job | false | `job-page.spec.ts` (404 "This job no longer exists.") already covers it, as the spec's Code Map says | rejected (false) |

## Design Notes

Plain strings with inline styles: the HTML is one table box inside simple paragraphs; the plain text mirrors it (Job, Customer, Total, date, comment lines, then the next step, the address, sign-off; no footer). The `Create` method throws `ArgumentOutOfRangeException` for an unknown kind, as the old Invoice one did.

## Verification

**Commands:** run from `src/server`
- `dotnet format ServiceProvider.slnx --verify-no-changes` -- exit 0
- `dotnet build ServiceProvider.slnx -c Release` -- 0 warnings; `openapi.json` unchanged
- `dotnet test ServiceProvider.slnx -c Release` -- all pass (Docker required); the two `Europe/Kyiv` time zone failures on this machine are not caused by this task
- from `src/client`: `npm run check`

**Manual checks:**
- Mailpit (http://localhost:8025): the four emails match the mockup; the link opens the Job after sign-in.
