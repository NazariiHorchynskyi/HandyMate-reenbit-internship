# Design Note: 2.3-T5. Add archivedCount to Customer list endpoint response
**Task:** [2.3-T5 Add archivedCount to Customer list endpoint response](https://github.com/Reenbit/camp-2026-mmartsinko/issues/137) (Story 2.3: "Delete a Customer")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-17

## 1. What this touches
The Customer list endpoint, `GET /api/customers`, starts to provide archive. By default it returns only active Customers. With `?archived=true` it returns only archived Customers, for the Archived customers screen. Every answer gets `archivedCount`, the number of the Provider's archived Customers, so the Customers tab can draw "Archived (N)" from the same request and hide the link at 0. Only the server and the contract change. The screens come with the archive client task.

- **Application** (`Customers/ListCustomers/`):
  - `ListCustomersQuery` gets `Archived`;
  - `ICustomerListReader.ListAsync(archived, …)` returns a new read model, `CustomerList(Items, ArchivedCount)`;
  - `CustomerListItem` is unchanged.
- **Infrastructure:** `CustomerListReader` gets the archive condition and the count.
- **Api:** `CustomersController.ListAsync` takes `[FromQuery] bool archived = false`, and `CustomerListResponse` gets `ArchivedCount`.
- **Contract and client:** `openapi.json` and the generated client (`listCustomers(archived?)`).
- **Not changed:**
  - The card read (`GET /api/customers/{id}`) still returns archived Customers.
  - The duplicate phone check still finds archived Customers.
  - The `ProviderIsolation` filter.
  - The database: no new column, no index and no migration.

## 2. Data flow
1. The client calls `GET /api/customers` (the Customers tab) or `GET /api/customers?archived=true` (the Archived customers screen). JwtBearer checks the token. Without a valid one the answer is `401 auth.unauthorized`.
2. ASP.NET Core binds `archived`. If it is missing, it is `false`. A value that isn't a boolean (`?archived=yes`) fails binding with a plain `400 validation.failed`. Only a broken client can send that.
3. `CustomerListReader` runs two queries through the `ProviderIsolation` filter:
   - **Rows:** `ArchivedAt == null` when `archived` is `false`, and `ArchivedAt != null` when it is `true`. The same projection, order (`Name`, then `Id`) and row shape as now: `{ id, name, phones, firstAddress }`.
   - **Count:** for the active list, `COUNT(*)` of the Provider's Customers with `ArchivedAt != null`. For the archived list, the number of its rows, which is the same number without a second query. Both lists carry the same number.
4. The answer is `200` with `{ items: [...], archivedCount }` and `Cache-Control: no-store`.
   - The Customers tab uses `items` and `archivedCount`. No rows with `archivedCount > 0` is the "All your customers are archived." state.
   - The Archived customers screen uses `items` and ignores `archivedCount`.

**Example:** a Provider has Customers A and B (active) and C (archived).
- `GET /api/customers` gives `{ items: [A, B], archivedCount: 1 }`.
- `GET /api/customers?archived=true` gives `{ items: [C], archivedCount: 1 }`.
- After Restore of C, both answers have `archivedCount: 0`, and C is back in the first list.

## 3. Alternatives

### A. Scope: only the count, or the count with the archive filter

#### Option A: the count, the active-only default and `?archived=true`, in this task
- **Pros:**
  - The count alone is wrong without the filter. Archived Customers would still show in the list and in search, while the link says they are archived.
  - It is the whole list contract of the archive design notes, built in one place with one set of tests.
- **Cons:**
  - Broader than the title, which names only `archivedCount`.

#### Option B: only `archivedCount`; the filter and the parameter in another task
- **Cons:**
  - Two contract changes and two client regenerations for one endpoint.
  - Between them, the list shows archived Customers next to the "Archived (N)" link.

### B. How `archivedCount` is computed

#### Option A: a separate `CountAsync` next to the list query
- **Pros:**
  - Simple SQL that reads only `ProviderId` and `ArchivedAt`.
  - The list query keeps its projection and its test.
- **Cons:**
  - Two round trips. The count and the rows can differ for a moment if an archive happens between them; the next load fixes it.

#### Option B: one query that loads every row of both kinds and counts in memory
- **Cons:**
  - The active list would carry every archived row's phones and Address only to be counted, which is more data on every visit to the tab.

#### Option C: a separate endpoint, `GET /api/customers/archived-count`
- **Cons:**
  - Two requests and two loading and error states for one screen. The archive design note already turned this down.

### C. How the archived list is asked for

#### Option A: `?archived=true` on the same endpoint
- **Pros:**
  - The contract agreed in both archive design notes.
  - One endpoint, one response type and one generated method.
- **Cons:**
  - A boolean that changes what the list contains.

#### Option B: a separate route, `GET /api/customers/archived`
- **Cons:**
  - A second action and a second generated method returning the same shape. The route also looks like a Customer id.

### D. An index for the archive condition

#### Option A: none; keep `(ProviderId, Name)`
- **Pros:**
  - No migration. The index still finds the Provider's rows in name order, and `ArchivedAt` is checked on those few hundred rows.
- **Cons:**
  - The count reads every row of the Provider (hundreds).

#### Option B: a filtered index, or `(ProviderId, ArchivedAt, Name)`
- **Cons:**
  - A migration and a second index to keep in step, for lists the database reads in microseconds today. The archive design note also chose no new index.

## 4. Chosen approach and why
1. **A. Option A: the count, the active-only default and `?archived=true` in this task.**  
   **Reason:** the count only makes sense once archived Customers leave the main list. Both archive design notes agreed the three together as one contract.
2. **B. Option A: a separate `CountAsync`.**  
   **Reason:** the list query stays as it is, and the count is a cheap scalar. The archived list needs no count query: its rows are the archived Customers. A moment of difference between the rows and the count of the active list is harmless, because every archive and restore reloads the list.
3. **C. Option A: `?archived=true` on the same endpoint.**  
   **Reason:** it is the agreed contract, and it keeps one generated client method.
4. **D. Option A: no new index.**  
   **Reason:** the existing index serves the list, and the data is small. No migration means no snapshot conflicts with parallel Epic 2 work.

**Endpoint:** `GET /api/customers?archived=false|true` returns `200`, `400` (unreadable `archived` only), `401` or `500`. The handlers log no names or phones.

## 5. Risks and impact

2. **A breaking change to the default list.** Archived Customers disappear from `GET /api/customers` without the parameter. The only caller is the Customers tab, which is still being built, so nothing breaks. The default matches what the tab needs.
3. **Isolation.** Both queries go through the `ProviderIsolation` filter and never use `IgnoreQueryFilters`. Tests use two Providers: another Provider's archived Customers are never counted or listed.
4. **Private data.** The row shape is unchanged, so the email, the On-site contact and the private notes are still never selected. The SQL projection test and `PrivateNotesTests` keep guarding this. `archivedCount` is only a number.
5. **The count and the rows of the active list can differ for a moment** if an archive or restore happens between the two queries. The list is reloaded after every archive and restore, so a wrong number lasts until the next load at most.
6. **Shared files.** `CustomersController`, `CustomerListResponse`, `openapi.json` and the generated client are already shared by the list and archive endpoints on the base branch. This task only changes the list action and its response, and the contract and client are regenerated, not merged by hand.

**Tests:**
- **Handler:** `archived` is passed to the reader, and the result is returned.
- **Reader** (SQL Server container):
  - the default list has active Customers only, and `archived = true` has archived Customers only, both A–Z;
  - `archivedCount` is the same for both, and 0 when nothing is archived;
  - archive and restore move a Customer between the lists;
  - isolation;
  - the query never selects private columns.
- **API:**
  - both lists and `archivedCount`;
  - `?archived=yes` gives `400`;
  - another Provider's archived Customers are never listed or counted;
  - `no-store` and `401`.

## 6. Technologies
Nothing new. .NET 10 and ASP.NET Core 10 (query binding), EF Core 10 (`CountAsync` and the existing projection), SQL Server 2022, NSwag 14, and xUnit, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing` and `Testcontainers.MsSql` for the tests.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
**2 hours.**

- query, handler, read model and reader: 0.5 h;
- controller, response, `openapi.json` and the generated client: 0.5 h;
- handler, container and API tests: 0.75 h;
- checks and updating the note: 0.25 h.

