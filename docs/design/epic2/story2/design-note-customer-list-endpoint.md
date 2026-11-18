# Design Note: 2.2-T2. Add the Customer list and search endpoint
**Task:** [2.2-T2 Add the Customer list and search endpoint](https://github.com/Reenbit/camp-2026-mmartsinko/issues/120) (Story 2.2: "Customer list and search")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-17

## 1. What this touches
One read endpoint for the Customers tab, `GET /api/customers`. It returns all of the signed-in Provider's Customers A–Z by name. Each row is small: the id, the name, the phones and the first Address. It never has the email, the On-site contact or the private notes. Search runs in the browser over these rows, as the Customer list design note decided. So the server has no search parameter, and the client task of this story builds the search. Only the server and the contract change here. Archived Customers come with the archive task.

- **Application** (`Application/Customers/ListCustomers/`): `ListCustomersQuery`, `ListCustomersQueryHandler`, the row type `CustomerListItem` and the port `ICustomerListReader`.
- **Infrastructure:** `CustomerListReader` (one SQL query with a projection), the index `(ProviderId, Name)` in `CustomerConfiguration`, and the migration `AddCustomerNameIndex`.
- **Api:** `GET` in `CustomersController`, plus `CustomerListResponse` and `CustomerListItemResponse`.
- **Contract and client:** `openapi.json` and the generated client (a new `listCustomers` method on `CustomersClient`).

## 2. Data flow
1. The client calls `GET /api/customers` when the Customers tab opens, and again on **Try again** or **Refresh**. JwtBearer checks the token. Without a valid one the answer is `401 auth.unauthorized`.
2. `CustomerListReader` runs one query through the `ProviderIsolation` filter:
   - **Order:** by `Name`, then by `Id`, so equal names keep a stable order.
   - **Row** (a projection in SQL, so the email, notes and On-site contact columns are never read):
     - `phones`: all of the Customer's phones as 10 digits, in their saved order. Empty when there are none.
     - `firstAddress`: the text of the Address at position 0. Null when there are no Addresses.
3. The answer is `200` with `{ items: [{ id, name, phones, firstAddress }] }` and `Cache-Control: no-store`. A Provider with no Customers gets `{ items: [] }`.
4. In the browser (the client task), rows are filtered as the Provider types:
   - **Name:** contains the text, ignoring case and accents.
   - **Phone:** the digits typed are found anywhere in any phone.
   - **Meta line:** the matching phone, else the first phone, else `firstAddress`.
   
   The server plays no part in this step.

**Example:** Mike Lee has the phones `5550101111` and `5552345678`. His row is `{ id, name: "Mike Lee", phones: ["5550101111", "5552345678"], firstAddress: "12 Oak St" }`. Typing `234` shows the second phone, with no request to the server.

## 3. Alternatives

### A. Where search runs

#### Option A: on the server, with `?search=`
- **Pros:**
  - The match rules are tested against real SQL, and the list can grow without paging the browser.
- **Cons:**
  - Each pause in typing sends a request, which is slow outdoors on a weak signal. The client must wait for a pause and drop the answers to older requests.

#### Option B: the server returns every row with its phones, and the browser filters
- **Pros:**
  - Results are instant as you type and need no network after the first load. This was decided in the Customer list design note.
  - The server has one simple query and no search rules.
- **Cons:**
  - Every phone of every Customer goes to the browser on each visit (hundreds of rows, about 100 bytes each).
  - The name and phone search tests the task asks for move to the client task. On the server, only the list itself is tested.
  - Above a few thousand Customers the list needs paging or a server search.

### B. Answer shape

#### Option A: an object, `{ items: [...] }`
- **Pros:**
  - The archive task can add `archivedCount`, and paging can add a cursor later, without breaking the contract or the generated client. The archive design note asks for this shape.
- **Cons:**
  - One more level in the client than a bare array.

#### Option B: a bare array
- **Cons:**
  - Archive and paging would each need a breaking change.

### C. The meta line

#### Option A: the server picks it, as one `phone` or `address`
- **Cons:**
  - The browser could not show "the phone that matched", because it would not have the other phones.

#### Option B: return `phones[]` and `firstAddress`, and the client picks
- **Pros:**
  - It is the only way that works with search in the browser.
- **Cons:**
  - The rule "first phone, else first Address" lives in the client.

### D. The `(ProviderId, Name)` index

#### Option A: add it now
- **Pros:**
  - The list reads one index range for the Provider, with the names already in order. The phones join can still add a sort step in SQL Server, but over one Provider's rows only. The Customer model note and the list design note both planned it here.
  - It replaces `IX_Customers_ProviderId`, because EF Core drops the foreign key index when another index starts with the same column. So there is still one index.
- **Cons:**
  - One more migration that touches the model snapshot, which the duplicate-phone and archive branches also touch.

#### Option B: no index
- **Cons:**
  - A scan of the foreign key index and a sort by name on every list load. That is cheap at hundreds of rows, but it goes against what both earlier notes planned.

## 4. Chosen approach and why
1. **A. Option B, search in the browser.**  
   **Reason:** decided by the developer and in the Customer list design note. Search is instant and keeps working on a weak signal once the list has loaded, which matters on site.
2. **B. Option A, `{ items }`.**  
   **Reason:** archive (`archivedCount`, `archived`) and paging fit in later without a breaking change.
3. **C. Option B, `phones[]` and `firstAddress`.**  
   **Reason:** it follows from A. The browser needs every phone to show the one that matched.
4. **D. Option A, the `(ProviderId, Name)` index.**  
   **Reason:** it serves the only query of this endpoint and keeps what was planned.

**Endpoint:** `GET /api/customers` returns `200`, `401` or `500`. It takes no parameters and has no `400`. The handler logs no names or phones.

## 5. Risks and impact
1. **The tests differ from the task's test list.** The task asks for handler and API tests for name search and phone search. With search in the browser, those become client tests in the client task. The server tests cover sorting, the row content and isolation. QA should know this.
2. **The archive design note's contract.** It proposes `GET /api/customers?search=…&archived=…`. `search` won't exist. `archived` and `archivedCount` are still added by the archive task, on top of `{ items }`. This needs to be agreed with Roman.
3. **Isolation.** The reader goes through the `ProviderIsolation` filter and never uses `IgnoreQueryFilters`. Tests use two Providers whose Customers share a name and a phone: each Provider sees only its own.
4. **Private data.** The query is a projection, so `Email`, `PrivateNotes` and the On-site contact are never selected. The row types have no such properties, and the existing architecture test fails if a `PrivateNotes` property is added to them.
5. **Size and staleness.** The whole list loads on every visit to the tab. That is fine for hundreds of Customers. Paging stays open, as the task says. A Customer added on another device shows up only after a reload or **Refresh**, as the list design note says.
6. **Archived Customers.** Until archive is built, every Customer is listed. The archive task adds `ArchivedAt == null` to this query.
7. **Merges with other branches.** The model snapshot, `openapi.json` and the generated client may conflict with the duplicate-phone branch (its `AddCustomerPhoneNumberIndex` migration) and with the archive work. This branch starts from the Customer model merge and doesn't have the list design note yet. It should be rebased on `feature/2.2-customer-list` before the PR. If the duplicate-phone migration lands first, this migration is regenerated after it.

**Tests:**
- **Handler** (NSubstitute): it returns what the reader gives.
- **Reader** (SQL Server container):
  - A–Z order, ignoring case, and equal names ordered by id;
  - phones in saved order;
  - `firstAddress` is the Address at position 0, or null;
  - a Customer with no phones and no Addresses;
  - isolation;
  - the migration and the index.
- **API:**
  - `200` with the order and the row content;
  - no `email`, `privateNotes` or On-site fields in the rows;
  - another Provider's Customers are never listed;
  - an empty list;
  - `no-store` and `401`.

## 6. Technologies
Nothing new. The task uses what the project already has: .NET 10 and ASP.NET Core 10, and EF Core 10 (a projection over owned collections, an index migration with `dotnet-ef`). It also uses SQL Server 2022, NSwag 14, and xUnit, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing` and `Testcontainers.MsSql` for the tests.

## 7. Questions for the BA/QA intern
- **Testing:** name and phone search will be tested in the client task, not with server tests as the task lists. Is that acceptable for QA?

## 8. Estimate
**2.5 hours.**

- query, handler and row types: 0.5 h;
- reader, index, migration and container tests: 0.75 h;
- endpoint, `openapi.json` and the generated client: 0.5 h;
- handler and API tests: 0.5 h;
- checks and updating the note: 0.25 h.

For comparison, the Customer model task (three endpoints, two child tables, 13 error codes) was estimated at 6 h and took about 2.5 h. This task is one read endpoint with no validation.
