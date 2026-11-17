# Design Note: 2.3-T2. Add the endpoints to archive and restore a Customer
**Task:** [2.3-T2 Add the endpoints to archive and restore a Customer](https://github.com/Reenbit/camp-2026-mmartsinko/issues/123) (Story 2.3: "Delete a Customer")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-17

## 1. What this touches
The server side of Archive. The client chose archive with reactivation and no delete (decision D6, 12 Nov). A Customer gets `ArchivedAt` (null when active) and two endpoints set and clear it. An archived Customer leaves the default list and search and can still be read by id. The contract follows the 2.3-T1 note (Roman), which I agree with.

- **Domain:** `Customer.ArchivedAt`, `Archive(utcNow)`, `Restore()`.
- **Application:** `ArchiveCustomer/` and `RestoreCustomer/` handlers (answering with `CustomerChangeResult`), `ArchivedAt` on `CustomerDetails`.
- **Infrastructure, Api, contract:** mapping and migration `AddCustomerArchivedAt`; two actions in `CustomersController`; `archivedAt` on `CustomerResponse`; `openapi.json` and the generated client.
- **List:** the list (2.2-T2, Nazarii) does not exist yet. This task adds the `archived` filter and `archivedCount` to it after it is merged (agreed with Nazarii).
- **Not here:** the Archive and Restore screens (2.3-T1 design, 2.3-T3 build).

## 2. Data flow
**Archive:** `POST /api/customers/{id}/archive`, no body.
1. JwtBearer checks the token (`401` without one).
2. `FindAsync` loads the Customer through the isolation filter. An unknown id and another Provider's id give the same `404`.
3. Already archived: `200` with the card unchanged, nothing saved, `Version` unchanged (a repeat is safe).
4. Otherwise `Archive(utcNow)` sets `ArchivedAt`, raises `Version` by 1 and saves.
5. A lost race (another save changed the row): the existing `409 resource.changed_elsewhere`, handled in `CustomerRepository` as for `PUT`. No retry.
6. `200` with the full card (`archivedAt`, new `version`) and `no-store`.

**Restore:** `POST /api/customers/{id}/restore`, the same with the opposite state.

**Read:** `GET /api/customers/{id}` works for archived Customers and returns `archivedAt`. `POST` and `PUT` answers carry it too.

**Edit:** `PUT` is not changed and does not block an archived Customer: the client hides Edit. The raised `Version` still protects a form that was open during the archive: its next `PUT` gets the existing `409 resource.changed_elsewhere`.

**List (after 2.2-T2):** `GET /api/customers?archived=false` by default; `archived=true` returns archived Customers only, A–Z. The Archived screen has the same search as the main list (2.3-T1), so `archived=true` works with whatever search 2.2-T2 builds (in the browser or a `search` parameter). The answer is an object `{ items, archivedCount }` (shape agreed by Roman and Nazarii on 17 Nov), where `archivedCount` is this Provider's archived Customers, whatever `search` and `archived` say. It draws the link **Archived (N)** (2.2-T1 and 2.3-T1).

**Data:** `Customers.ArchivedAt` `datetimeoffset`, null, no default; existing rows stay active. No index: the `(ProviderId, Name)` index of 2.2-T2 serves the active list. No endpoint deletes a Customer. There is no body, so no field validation: a repeat answers `200`, and restore never checks phones because the duplicate phone rule only warns.

## 3. Alternatives
### A. Endpoint shape
- **Option A: `POST /{id}/archive` and `/restore`.** Pros: clear names, no `DELETE` on Customers, the shape Roman proposed. Cons: `POST` is not idempotent by definition; here it is by design.
- **Option B: `PUT` and `DELETE /{id}/archive`.** Pros: idempotent verbs. Cons: a `DELETE` on a Customer reads like a delete, which the task forbids.

### B. Hiding archived Customers
- **Option A: an explicit condition in the list query.** Pros: only the list needs it; read by id, archive, restore and the duplicate check need no change. Cons: a later reader (a Customer picker) must remember it, so the reader takes the scope as a required parameter.
- **Option B: a second named query filter (as the 2.1-T2 note expected).** Pros: hidden everywhere by default. Cons: archived Customers must stay readable, so it would be switched off in most paths.

### C. Version and repeats
- **Option A: `Version` rises only on a real change, no `version` in the request.** Pros: a repeat is safe; forms open elsewhere notice. Cons: a lost race gives `409` with no retry.
- **Option B: the request carries `version`.** Pros: same as an edit. Cons: a repeat sends an old version and gets `409`.

### D. Editing an archived Customer
- **Option A: the server does not block it; the client hides Edit.** Pros: no new code or text, `PUT` unchanged. Cons: the API can still edit an archived Customer.
- **Option B: `409 customer.archived`.** Pros: an exact answer. Cons: a new code, status, guard and client text for a case the client already prevents.

### E. The list part
- **Option A: build the rest now, add the filter and count after 2.2-T2.** Pros: no idle time, Nazarii's list is not held up. Cons: the task finishes only after 2.2-T2.
- **Option B: wait and do it all once.** Pros: one pass. Cons: idle time, and 2.3-T3 waits too.

## 4. Chosen approach and why
1. **A.A.** Clear names and no `DELETE` on Customers.
2. **B.A.** Archived Customers must stay readable by id, so a global filter would be switched off almost everywhere. Only the isolation filter stays global.
3. **C.A.** A repeat is safe by construction. A lost race reuses the `PUT` handling in `CustomerRepository`; a retry would be new code for a rare case.
4. **D.A.** The client hides Edit, and the raised `Version` stops forms already open. It can be closed later with one check if needed.
5. **E.A.** No idle time and no change to Nazarii's task.
6. The write goes through the repository like the edit (write guard and race handling stay), and the answer is the full card so the page can update itself.

**Tests** (the minimum, about 150 lines): Domain (`Version` rises only on a real change); one API flow (archive, repeat `200`, `GET` shows `archivedAt`, `PUT` with the old version `409`, restore; another Provider's id `404`); container (the migration keeps an existing Customer active); architecture (no `[HttpDelete]`); one list test after 2.2-T2 (default list skips archived Customers, `archived=true` returns only them, `archivedCount`). No separate handler tests: the API flow covers them, and the lost race is not tested on its own.

## 5. Risks and impact
1. **Dependency on 2.2-T2.** The filter and count cannot be built until the list exists; their shape is a proposal until then. 2.3-T3 also waits.
2. **List shape.** 2.2-T1 describes the list as a bare array, while 2.3-T1 agrees `{ items, archivedCount }` with Nazarii. If 2.2-T2 still ships a bare array, my part changes the list answer and the generated client. I will check with Nazarii that his list is an object (even without the count) before I start it.
3. **Isolation.** Archive and restore load through the isolation filter; another Provider's Customer is `404`. Tests cover it.
4. **Forgetting the scope later.** With no global filter, a future reader could list archived Customers; the required scope parameter is the guard.
5. **Editing through the API.** `PUT` accepts an archived Customer. Only the client prevents it, and a form open during the archive gets `409`; the 2.1-T3 client shows its existing reload text.
6. **Contract and shared files.** `archivedAt` changes the generated type, and `openapi.json` and the client may conflict with 2.2-T2; only new entries are added.
7. **Epics still say "Delete".** QA must not write Delete cases (open on 2.3-T1).

## 6. Technologies
Only what the project already uses: .NET 10, ASP.NET Core 10, EF Core 10 on SQL Server 2022, NSwag 14, xUnit, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing`, `Testcontainers.MsSql`.

## 7. Questions for the BA/QA intern
- **Requirements:** should archived Customers' phones count in the duplicate phone warning? The documents do not say. D5 makes no distinction and aims to avoid duplicates, so I keep them counted ("Open existing customer" opens the archived card, as in 2.3-T1). Please confirm. Until it is confirmed, the duplicate check is not touched: nothing is built for this case, and a different answer is built only after it.
- **Testing:** a repeat (archive of an archived Customer, restore of an active one) answers `200` with the same `version`, not `409`. Please confirm.
- Archive is always allowed: the documents put no condition on it (the old guard was for Delete). For confirmation only.

## 8. Estimate
3 hours.

- Domain, migration and persistence (with tests) - 0.75 h;
- Handlers, endpoints and contract (with tests) - 0.75 h;
- Container test, architecture test, manual check - 0.5 h;
- The `archived` filter and `archivedCount` with a test, after 2.2-T2 is merged - 1 h.
