---
title: '2.3-T5 Add archivedCount and the archived filter to the Customer list endpoint'
type: 'feature'
created: '2026-11-17'
status: 'done'
baseline_commit: 'c3915defe690c81c521513772213db06b0e3b8f2'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic2/story3/design-note-archived-count-in-customer-list.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `GET /api/customers` returns every Customer, archived ones included, and the Customers tab cannot know how many are archived, so it cannot draw "Archived (N)" or the Archived customers screen.

**Approach:** Add `?archived=false|true` (default `false`): active Customers only by default, archived only with `true`. Every answer gains `archivedCount`, the Provider's archived Customers whatever `archived` says, from a separate count query (design note decisions A.A, B.A, C.A, D.A).

## Boundaries & Constraints

**Always:** The archive condition is an explicit `ArchivedAt` condition in the list reader, and the port takes `archived` as a required parameter. Both queries run through the `ProviderIsolation` filter. Same row shape, projection, order (`Name`, then `Id`) and `Cache-Control: no-store` as today. Summaries and remarks stay on one line. `openapi.json` and the generated client are regenerated, not edited.

**Never:** No global query filter for archived Customers, no `IgnoreQueryFilters`. No change to the card read, archive/restore or the duplicate phone check. No migration or index. No search or paging parameters. No new error code. No client screens. No logging of rows.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Default list | active A, B; archived C | `200 { items: [A, B], archivedCount: 1 }` | N/A |
| Archived list | `?archived=true`, same data | `200 { items: [C], archivedCount: 1 }` | N/A |
| Explicit false | `?archived=false` | same as the default | N/A |
| Nothing archived | active only | `archivedCount: 0`; `archived=true` gives empty `items` | N/A |
| All archived | archived only | default: empty `items`, `archivedCount` > 0 | N/A |
| Restore | C restored | C back in the default list, `archivedCount: 0` | N/A |
| Other Provider | another Provider has archived Customers | never listed or counted | N/A |
| Unreadable value | `?archived=yes` | `400 validation.failed` | existing invalid-model-state factory |
| No token | any | `401` | existing |

</frozen-after-approval>

## Code Map

Under `src/server/`.
- `ServiceProvider.Application/Customers/ListCustomers/ListCustomersQuery.cs` -- empty record; becomes `ListCustomersQuery(bool Archived)`.
- `.../ListCustomers/ICustomerListReader.cs` -- `ListAsync(CancellationToken)` becomes `ListAsync(bool archived, CancellationToken)` returning the new `CustomerList`.
- `.../ListCustomers/CustomerList.cs` (new) -- read model `CustomerList(IReadOnlyList<CustomerListItem> Items, int ArchivedCount)`. `CustomerListItem` unchanged (keeps its id-only `PrintMembers`).
- `.../ListCustomers/ListCustomersQueryHandler.cs` -- passes `query.Archived`, returns `CustomerList`.
- `ServiceProvider.Infrastructure/Persistence/CustomerListReader.cs` -- add `Where(c => archived ? c.ArchivedAt != null : c.ArchivedAt == null)` before the existing order and projection; then `CountAsync(c => c.ArchivedAt != null)`. Sequential awaits (one DbContext).
- `ServiceProvider.Api/Dto/CustomerListResponse.cs` -- add `int ArchivedCount` with `<param>` doc; `From(CustomerList)`.
- `ServiceProvider.Api/Controllers/CustomersController.cs` (`ListAsync`, line ~69) -- `[FromQuery] bool archived = false`, `[ProducesResponseType<ApiProblemDetails>(400, ApiProblems.ContentType)]`, update summary and remarks. Binding errors already become `400 validation.failed` via `InvalidModelStateResponseFactory` in `Api/DependencyInjection.cs`.
- Tests: `tests/ServiceProvider.Application.Tests/Customers/ListCustomers/ListCustomersQueryHandlerTests.cs`, `tests/ServiceProvider.Infrastructure.Tests/Persistence/CustomerListReaderTests.cs` (helpers `ListAsync`, `SaveNewAsync`; archive via `Customer.Archive(UtcNow)`), `tests/ServiceProvider.Api.Tests/Controllers/CustomersControllerTests.cs` (list tests ~line 437, archive flow ~272, helpers `CreateAsync`, `SendAsync`, `AssertOkNoStoreAsync`, `AssertValidationFailedAsync`), `tests/ServiceProvider.Api.Tests/Dto/CustomerListResponseTests.cs`.
- Client: only `src/client/src/app/api/generated/api-client.ts` (no other caller of `listCustomers` yet).

## Tasks & Acceptance

**Execution:**
- [x] Application: query, port, `CustomerList`, handler -- the contract the reader and API share
- [x] Infrastructure: reader condition and count -- the behaviour
- [x] Api: controller parameter and docs, response field; rebuild `openapi.json`
- [x] Tests: handler (passes `archived`, returns the reader's result); reader on the container (both lists A–Z, same count for both, 0 when none archived, restore moves a Customer back, isolation, existing projection test still sees no private columns); API (matrix rows incl. `400` and another Provider); response `ToString`
- [x] Client: `npm run api:generate`

**Acceptance Criteria:**
- Given the repository checks, when `dotnet format --verify-no-changes`, `dotnet build -c Release`, `dotnet test -c Release` and `npm run check` run, then all pass, and the committed `openapi.json` and generated client match the build.
- Given an archived Customer, when it is read by id, then it is still returned (no regression).

## Implementation Notes

- `ArchivedCount` has `[JsonNumberHandling(Strict)]` (as `Version` in `CustomerResponse`); without it `openapi.json` typed it as integer-or-string and NSwag generated a useless type.
- A bad `?archived=` value is refused by model binding before the action runs, so that `400` has no `no-store`; it carries no personal data.
- The `401` row is covered by the existing `No_token_returns_401` theory (`GET /api/customers`).
- Reader tests archive and restore through `CustomerRepository`, as the endpoints do.
- `.claude/rules/server.md` lists `CustomerList` under `ListCustomers/`.
- After the follow-up review: the Where is chosen in C# (plain `IS NULL` / `IS NOT NULL`), and the archived list takes its count from its rows (no second query).

## Spec Change Log

## Review Triage Log

First review (blind, edge-case and verification-gap layers). The verification-gap layer found no gaps.

| Finding | Verdict | Evidence | Route |
|---|---|---|---|
| Count and rows can differ for `archived=true` if an archive lands between the two queries (edge, blind) | low | Real but needs an archive in the same instant by the only user; the design note accepted it (count decision), and the fix adds a branch. | rejected |
| DTO `ToString` test name says it shows row ids, but the default `PrintMembers` prints only the collection type (edge, blind) | low | Confirmed: `CustomerListResponse` has no `PrintMembers`. Rename the test. | patch |
| A real person's name as sample data in the new DTO test (blind) | low | New use in this diff; the same name already appears in many older test files. | patch (new use); defer (older files) |
| `.claude/rules/server.md` does not list `CustomerList` (blind) | low | Real; the fix edits a rules file. Done in the follow-up below. | fixed later |
| The `400` test does not check the field (blind) | false | The binding factory returns `ValidationFailed()` without field errors, so there is no field to check. | rejected |
| No tests for `?archived=`, `True`, `1`, repeated values (blind) | low | Only a hand-made request sends these; the generated client sends `true` or `false`. Binding refuses or accepts them as ASP.NET Core does. | rejected |
| The API isolation test has no positive control (blind) | false | A count that is always 0 fails `List_has_active_Customers_by_default_...` (expects 1); the reader test checks the other Provider's count of 2. | rejected |
| `401` not tested with `?archived=true` (blind) | false | `[Authorize]` applies to the whole controller and runs before binding, so a query value changes nothing. | rejected |
| Handler summary names only Story 2.2 (blind) | low | Confirmed, a one-word fix. | patch |
| Opaque decision letters and line numbers in the spec (blind) | rejected | The fix edits this build's spec. | rejected |
| No `minimum: 0` on `archivedCount` (blind) | low | Cosmetic in the schema; the fix needs an attribute or a transformer. | rejected |

Follow-up review (`/bmad-review`: adversarial, edge-case and verification-gap lenses; no verification gaps). Fixed: the archived list takes `archivedCount` from its rows (no count query, no race there); the archive condition is chosen in C#; the SQL test runs for both values and checks the condition and the count query; the real name removed from the touched tests and the deferred entries; the `!` in `SetArchivedAsync` and the raw JSON comparison in the API test replaced; the empty-list handler test covers both values; `.claude/rules/server.md` updated; the done 2.2-T2 archive entry removed from `deferred-work.md`. Not taken: an index on `ArchivedAt` (design note: no index), `no-store` on the binding `400` (no personal data), a null `archived` in the generated client (client task), `review_loop_iteration` (no loopback ran), a duplicate-phone test for archived Customers (the BA question on that rule is still open).

## Verification

**Commands:**
- `dotnet format ServiceProvider.slnx --verify-no-changes` (in `src/server`) -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: 0 warnings; `openapi.json` shows `archived` and `archivedCount`
- `dotnet test ServiceProvider.slnx -c Release` (Docker running) -- expected: all pass
- `npm run api:generate && npm run check` (in `src/client`) -- expected: success
