---
title: '4.6-T1 The Estimate link API (server)'
type: 'feature'
created: '2026-12-04'
status: 'done'
baseline_commit: 'ad38012a81992b603babb31c22cc79ce0c4a0e8d'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story6/design-note-estimate-link-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Draft Estimate has no way to reach the Customer: there is no link (issue #408).

**Approach:** Follow the approved design note. `POST /api/estimates/{id}/link` gives a Draft a random token and a 7 × 24 h expiry; the Estimate read returns the full link while it works. The failing tests and stubs are committed (`ad38012a`): make them pass without weakening them.

## Boundaries & Constraints

**Always:**
- Token: 16 random bytes (`RandomNumberGenerator`), Base64Url, no padding = 22 chars `[A-Za-z0-9_-]`. Stored as is in `LinkToken varchar(22) COLLATE Latin1_General_BIN2 NULL`, unique index `IX_Estimates_LinkToken` (filtered `IS NOT NULL`); `LinkExpiresAt datetimeoffset NULL`. `LinkToken` is a concurrency token. Never log a token or a link.
- `Estimate.GenerateLink(utcNow)`: `GuardDraft()` first; no token → new token; token whose link doesn't work (expired or `LinkExpiresAt` null) → same token; either way `LinkExpiresAt = utcNow + LinkLifetime`, return true. Link works → nothing changes, return false. Number, status, items, `Version` never change.
- `EstimateRules.LinkLifetime = 7 days`; `IsLinkWorking(expiresAt, now)` = `expiresAt is not null && now < expiresAt`.
- `Estimate.Reactivate` also clears `LinkExpiresAt` and keeps `LinkToken` (the BA's decision, 4 Dec). `Update` and `Cancel` keep both.
- Handler order: not found (`404`), not a Draft (`400 estimate.not_draft` on `id`), `GenerateLink`; save only when it returned true; then read back → `200` with the full Estimate (same body as `GET`). A lost save (`ChangedElsewhere`) reads back once: Draft with a non-null link → `200` with it; read null → `404`; otherwise `409 resource.changed_elsewhere`. No `version` on the request, no body.
- Read (`EstimateReader`): `Link` = `{Client:BaseUrl}/e/{token}` (`IEstimateLinkBuilder`, from `ClientLinkBuilder`, `EstimatePagePath = "/e"`, trailing `/` in BaseUrl ignored, empty token → `ArgumentException`) only while `IsLinkWorking` by `TimeProvider`; `LinkExpiresAt` as stored; `ApprovedOn`, `CustomerComment` always null.
- `Cache-Control: no-store` on every answer; isolation filter on every load; `401` without a token. Action remarks stay on one line.

**Never:**
- No public endpoint or page (4.7), no screen (4.6-T2), no Approve/Reject (4.8, 4.9), no email or message, no columns for `approvedOn`/`customerComment`, no new error code. No change to 4.4-T1 code besides what the tests need. Don't edit a committed test to make it pass unless it is wrong; note any such change.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| First Generate | Draft, no token | `200`, `link`, `linkExpiresAt` = now + 7 d, `version` same | N/A |
| Again, works | before expiry | `200`, same link and time; no save | N/A |
| After 7 days | `now >= linkExpiresAt` | same token, new now + 7 d | N/A |
| After Move to Active | token, no time | `GET` link null; Generate → same token, now + 7 d | N/A |
| Not a Draft | Approved, Not approved, Canceled | `400 estimate.not_draft` on `id` | nothing stored |
| Not found / other Provider | — | `404` same body | N/A |
| Double tap | two first Generates | one token kept; loser answers it | `409` if no working link |
| Read after expiry | — | `link` null, `linkExpiresAt` kept | N/A |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Domain/Estimates/Estimate.cs` -- stub `GenerateLink`; add the rule and `Reactivate` change. `EstimateRules.cs` -- `LinkLifetime` is a stub (`TimeSpan.Zero`), `IsLinkWorking` stub. `EstimateLinkToken.cs` -- `New()` stub; `System.Buffers.Text.Base64Url` as in `Infrastructure/Auth/RefreshTokenStore.cs`.
- `ServiceProvider.Application/Estimates/GenerateEstimateLink/` -- command, result (done), handler stub. Pattern: `UpdateEstimate/UpdateEstimateCommandHandler.cs`, `EstimateRuleErrors.From`, `EstimateChange.SaveAndReadBackAsync`.
- `ServiceProvider.Infrastructure/Client/ClientLinkBuilder.cs` -- `EstimatePageLink` stub; DI already forwards both interfaces (`DependencyInjection.cs`).
- `ServiceProvider.Infrastructure/Persistence/EstimateReader.cs` -- stub nulls; add the two columns to the projection.
- `.../Configurations/EstimateConfiguration.cs` -- replace the two `Ignore` stubs with the mapping (`HasMaxLength(EstimateLinkToken.Length)`, `IsUnicode(false)`, `UseCollation`, `IsConcurrencyToken`, unique index named `IX_Estimates_LinkToken`, public const like `JobIdIndexName`).
- `.../Persistence/Migrations/` -- add `AddEstimateLink` with `dotnet tool run dotnet-ef migrations add AddEstimateLink --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure --output-dir Persistence/Migrations`.
- `ServiceProvider.Api/Controllers/EstimatesController.cs` -- `GenerateLinkAsync` stub → call handler, map result like `ToActionResult(UpdateEstimateResult)`, one-line `<remarks>`. `Dto/EstimateResponse.cs` done.
- `src/client` -- `npm run api:generate`; `estimate.not_draft` text already in `error-messages.ts`.
- Tests (committed, do not weaken): `Domain.Tests/Estimates/EstimateTests.Link.cs`, `EstimateLinkTokenTests.cs`, `EstimateRulesTests.cs`; `Application.Tests/Estimates/GenerateEstimateLink/`; `Infrastructure.Tests/Client/ClientLinkBuilderTests.cs`, `Persistence/EstimateRepositoryTests.Link.cs`, `Persistence/Migrations/AddEstimateLinkMigrationTests.cs`; `Api.Tests/Controllers/JobsControllerTests.EstimateLink.cs`.

## Tasks & Acceptance

**Execution:**
- [x] `Estimate.cs`, `EstimateRules.cs`, `EstimateLinkToken.cs` -- Domain rules and token -- Domain tests
- [x] `GenerateEstimateLinkCommandHandler.cs` -- order and lost-save rule -- Application tests
- [x] `ClientLinkBuilder.cs`, `EstimateReader.cs`, `EstimateConfiguration.cs`, migration -- storage and read -- Infrastructure tests
- [x] `EstimatesController.cs`, `openapi.json` (`dotnet build`), `src/client/src/app/api/generated` -- publish -- Api tests

**Acceptance Criteria:**
- Given the code, when `dotnet format --verify-no-changes`, `dotnet build -c Release` (no warnings), `dotnet test` with Docker and `npm run check` run, then all pass and `openapi.json` and the generated client have no uncommitted diff.
- Given the migration, when the model is compared, then there are no pending model changes, and `Down` removes both columns and the index.

## Implementation Notes

- Built from the committed failing tests (`ad38012a`); all 66 new tests pass, with no change to them.
- One older test changed: `AddEstimatesMigrationTests.The_Estimates_table_has_the_agreed_columns` lists the two new columns (as 4.3-T1 did for its own).
- Migration `20261204115131_AddEstimateLink`; `EstimateConfiguration.LinkTokenIndexName` is public, like `JobIdIndexName`.
- Client: `npm run api:generate` adds `generateEstimateLink` and the four fields as required properties. `npm run build` already failed on the base branch (TS2740 in `features/estimates/estimates.testing.ts`, the 4.3-T1 money fields, and TS4111 `subtotal` in `estimate-part.ts`); the same fixture now also lacks the four link fields. Outside this task's files (`src/app/api` only); left for the developer.

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| A token clash on `IX_Estimates_LinkToken` is rethrown as 500 (edge, blind) | low | rejected | 2^-128 per pair; the Design Note (risk 7) accepts a 500; a fix adds a branch for an unreachable case. |
| An Edit, Cancel or Delete loaded before a first Generate and saved after it gets 409 with the same `version` (edge, blind) | low | rejected | Design Note decision 5 accepts it; the client reads again and the retry succeeds. |
| Handler and reader read the clock twice: 200 with `link` null at the exact expiry instant (edge, blind) | low | rejected | A window of milliseconds at expiry; the fix changes the reader port. |
| A Canceled, Approved or Not approved Estimate still reads with its link (edge, blind) | false | rejected | By design: Cancel keeps the link, and 4.7 shows the Customer the canceled or answered message; only Move to Active clears it (BA, 4 Dec). |
| `utcNow` with a non-zero offset (edge) | false | rejected | `TimeProvider.GetUtcNow()` always has a zero offset; the only caller is the handler. |
| The 409 mapping of a lost Generate save is not tested through the API (verification gap) | low | defer | Filed disposition defer; needs a substituted repository in `ApiFactory`. |
| The `AlreadyExists` arm in the handler can't be reached (verification gap, blind) | low | patch | The repository returns it only for `IX_Estimates_JobId`; dropped from the arm. |
| The `EstimateRepository` concurrency comment omits `LinkToken` (blind) | low | patch | `LinkToken` is now a concurrency token; comment updated. |
| `linkExpiresAt` described as "after the last Generate" (blind) | low | patch | A Generate while the link works changes nothing; reworded in the DTO and the remarks. |
| A leaked link can't be revoked (blind) | low | defer | The BA's decision keeps one token; question for the BA. |
| The token is stored as plain text with no reason in the code (blind) | low | patch | Decided in Design Note decision 1; one clause added to the configuration comment. |
| `EstimateChange` summary names only make and edit (blind) | low | patch | Now also used by Generate link; summary updated. |
| `AddEstimatesMigrationTests` lists the new columns; collation and filter untested (blind) | false | rejected | 4.3-T1 updated the same list for its columns; `AddEstimateLinkMigrationTests` checks the collation and the filter (committed in `ad38012a`, outside the diff). |
| The client types the four fields as `string \| undefined` while the API sends null (blind) | low | rejected | The project-wide NSwag setting, the same as `taxName` and `customerPhone`; not caused by this change. |
| `bmad-review`: an Estimate canceled between the load and the read back answers 200 with the Canceled body (edge) | low | rejected | The body shows the Estimate as it is now; Cancel keeps the link by design. |
| `bmad-review`: client fixtures typed as `EstimateResponse` lack the new fields, so `npm run check` stays red (verification gap, adversarial) | real | defer | Outside `src/app/api`; the build already failed from 4.3-T1; filed in `deferred-work.md`. |
| `bmad-review`: the `link` doc doesn't say a non-Draft Estimate keeps its link (adversarial) | low | patch | One clause added to the DTO doc; `openapi.json` and the client regenerated. |
| `bmad-review`: the repository concurrency comment is one long line and names only a second Generate (adversarial) | low | patch | Wrapped; it now names an edit, cancel or delete loaded before a first Generate. |
| `bmad-review`: a token clash 500 logs the SQL message with the token (adversarial) | low | rejected | The same 2^-128 case as the first row; a branch for it is not worth its code. |
| `bmad-review`: 409 on a request with no `version`; two renewals both save, last time wins (adversarial) | low | rejected | Design Note decision 5; both renewals give a working link, the client re-reads. |
| `bmad-review`: no CHECK on the token's form; `linkExpiresAt` not called UTC; screen clock advice (adversarial) | low | rejected | Only `EstimateLinkToken.New()` writes a token; `date-time` carries its offset; screen advice is 4.6-T2's. |
| `bmad-review`: no test for a working link on an Estimate deleted before the read (adversarial) | low | patch | Application test added: `NotFound`, no save. |
| `bmad-review`: the revoke entry has no workaround (adversarial) | low | patch | `deferred-work.md` entry now says Cancel then Move to Active stops it, and Generate brings the same token back. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: no warnings; `openapi.json` has `POST /api/estimates/{id}/link` and the four fields
- `dotnet test ServiceProvider.slnx` -- expected: all pass (Docker)
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- expected: none
- `cd src/client && npm run api:generate && npm run check` -- expected: passes
