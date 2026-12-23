# Design Note: BUG-046. The server deletes an archived Customer
**Task:** [BUG-046 The server deletes an archived Customer](https://github.com/Reenbit/camp-2026-mmartsinko/issues/711) (Story 2.3: "Delete or archive a Customer")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-22

## 1. What this touches
An archived Customer can't be deleted (Story 2.3, PRD), but the server deletes one who has no Jobs. No screen offers this delete: it happens when the Customer is archived on another device while Edit customer is open, or through a direct `DELETE /api/customers/{id}`.

The fix changes the decision "Archived on another device: the delete goes ahead" in the [design note of the Customer delete](design-note-delete-customer.md).

**Server:**
- `DELETE /api/customers/{id}` refuses an archived Customer with the existing `409 customer.cannot_be_deleted`.
- No new error code and no migration.

**Client:**
- **Edit customer:** after the refusal of an archived Customer, the yellow banner says "This customer is archived now and can't be deleted."

## 2. Data flow
1. Edit customer is open on the first device, with **Delete customer**.
2. The Customer is archived on a second device.
3. On the first device the Provider confirms the delete, and the client sends `DELETE /api/customers/{id}`.
4. The server deletes only a Customer who is the Provider's own, has no Jobs and is not archived. For an archived one it deletes nothing and answers `409 customer.cannot_be_deleted`.
5. The client does what it does today after this `409`: the dialog closes, the yellow banner shows with no button, **Delete customer** goes, and the Customer is read again.
6. The read says that the Customer is archived, so the banner text becomes "This customer is archived now and can't be deleted." Everything typed stays, and **Archive customer** stays.
7. When the form closes, the card shows the Customer as archived, from that read.

## 3. Alternatives

### A. Where the server refuses

#### Option A1: in the `DELETE … WHERE` statement
- **Pros:**
  - One more condition. The rules and the delete stay one statement, so an archive at the same moment can't get in between.
- **Cons:**
  - The answer doesn't say which rule stopped the delete.

#### Option A2: the handler reads the Customer before the delete
- **Pros:**
  - The handler knows which rule stopped the delete.
- **Cons:**
  - An archive between the read and the delete is missed.
  - One more query for each delete.

### B. How the client learns that the Customer is archived

#### Option B1: a new error code
- **Pros:**
  - The answer is exact, and the right text shows at once.
- **Cons:**
  - About 20 files: the status, the error code, the generated files and their tests.

#### Option B2: from the read the client already makes after the refusal
- **Pros:**
  - No change of the API contract. About half the files.
- **Cons:**
  - If that read fails, the text about a Job stays.

### C. What the banner shows while the Customer is being read

#### Option C1: the text about a Job at once, replaced when the read answers
- **Pros:**
  - The flow of the refused delete stays as it is; one branch is added after the read.
- **Cons:**
  - For an archived Customer the wrong text shows for a moment.

#### Option C2: no banner until the read answers
- **Pros:**
  - Only the right text is ever shown.
- **Cons:**
  - The dialog closes with no message for a moment, and on a weak signal for longer.
  - The flow of the Job refusal changes too.

## 4. Chosen approach and why
1. **Where the server refuses: A1.**  
   **Reason:** it keeps the way the delete already works, with no race and no new query.

2. **How the client learns: B2.** The developer chose it before this note.  
   **Reason:** the case needs two devices within a moment, so a new error code is more than it is worth.

3. **The banner: C1.**  
   **Reason:** the Provider always sees at once that the delete didn't happen, and the Job refusal stays unchanged.

4. **The form** behaves as after a Job was added (Story 2.3): it stays open, **Delete customer** goes, **Archive customer** stays.  
   **Reason:** one behaviour for a refused delete. Archiving an archived Customer again changes nothing.

5. **A Customer who is archived and also has a Job** gets the archived text.  
   **Reason:** it is true, and "You can archive instead" would not be.

6. **Layouts:** none.  
   **Reason:** the banner is the one of `layouts/delete-customer/delete_refused_360.png`, with another text.

7. **Tests, committed failing first.**
   - **Database:** an archived Customer with no Jobs is not deleted; a renamed one still is (today one test covers both as deleted).
   - **API:** `409 customer.cannot_be_deleted` for an archived Customer, who is still there (replaces the test that expects the delete).
   - **Client:** the archived text after the read; what was typed stays; the Job text is unchanged for a Customer who is not archived.

**Also updated:** the comments that say an archived Customer is deleted (handler, repository port, controller remarks and with them `openapi.json` and the generated client), the class comment of the form, `src/server/README.md`, `.claude/rules/server.md`.

## 5. Risks and impact
1. **A failed read after the refusal:** an archived Customer gets "This customer has a job now…", which is not true.
   - **Mitigation:** accepted. It takes an archive on another device and a lost signal within a moment, and nothing is deleted.
2. **A direct API caller** that deleted archived Customers now gets `409`.
   - **Mitigation:** the only client doesn't offer this delete.
3. **The description of `customer.cannot_be_deleted`** speaks only of a Job.
   - **Mitigation:** its summary and the remarks of the endpoint are extended to archived Customers.
4. **Data of another Provider.**
   - **Mitigation:** unchanged: the statement runs through the isolation filter, and the answer stays `404`.

## 6. Technologies
- .NET – 10, ASP.NET Core, EF Core – 10.0.16, SQL Server – 2022.
- Angular – 22.3 (signals, `OnPush`), TypeScript – 6.0.
- NSwag – 14 for the generated client.
- Tests: xUnit – 2.9.3, Testcontainers – 4.16.0, Vitest – 5.
- No new packages.

## 7. Questions for the BA/QA intern
Nothing blocks the work.

- **Requirements:** Story 2.3 has no rule for a Customer archived on another device while Edit customer is open. Is "This customer is archived now and can't be deleted." the right text, with the form open as after a Job was added? Built with: yes.
- **Testing:** the QA cases of Story 2.3 need a case with two devices for this.

## 8. Estimate
0.5 hour.

- failing tests, server and client – 0.15 h;
- the server condition, the client text and the comments – 0.1 h;
- checks and review – 0.25 h.
