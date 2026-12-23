# Design Note: 2.3-T6. Delete a Customer with no Jobs
**Task:** [2.3-T6 Delete a Customer from the card: guard, cascade, endpoint and the Delete customer button](https://github.com/Reenbit/camp-2026-mmartsinko/issues/638) (Story 2.3: "Delete or archive a Customer")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-17

## 1. What this touches
A Provider can delete a Customer they added by mistake, as long as the Customer has no Jobs. With a Job, in any status, the Customer can only be archived. Nothing else is ever deleted with a Customer.

The rules are the BA's of 17 Dec 2026: Story 2.3 and Story 3.2 in `epics.md`, the Customer card and New Job in `EXPERIENCE.md`, and the BA's comment with the flows in the issue. They replace the rule the task card was written for (documents decide, and the Jobs are deleted too).

**Server:**
- `DELETE /api/customers/{id}`, with the new error `409 customer.cannot_be_deleted`.
- `canBeDeleted` in every answer that returns the Customer card.
- A new Job for a Customer deleted at that moment answers "customer not found", not `500`.
- No migration.

**Client:**
- **Edit customer:** **Delete customer**, its confirm dialog and its two banners.
- **Customer card:** Delete, Archive and Save of a Customer who is gone close the form, and the card says so. No toast after Archive.
- **New job:** when the chosen Customer is gone, Choose customer opens again with a banner.

**Not in scope:** Restore and its toast, the texts of a failed Archive, and the new names in Choose customer ("Add customer" in place of "New customer", BUG-029).

### What comes from the first build
The first build follows the old rule. It stays on the local branch `task/delete-customer-design-and-tests-#638`, is not merged, and is only read.

| Part | Taken as it is | Dropped | New |
| --- | --- | --- | --- |
| Server: rule | | the shared document rule in `JobRules`; loading and removing the Jobs | "the Customer has no Jobs" |
| Server: delete | the route, `204`, `404`, the error code | `404` from a lost save answered as `204`; `409 resource.changed_elsewhere` | one `DELETE` statement with the rule in it |
| Server: card | `canBeDeleted` as a required argument of `CustomerDetails.From` | the query over document states | one `EXISTS` on Jobs; `false` for an archived Customer |
| Server: races | the new Job of a deleted Customer | the changes in creating an Estimate or an Invoice; every deadlock change | |
| Client: buttons | one component with both buttons, the order, the spinner | the grey button and the reason under it | Delete is left out when not allowed |
| Client: dialog | the texts, **Keep it** on top, one request at a time, **Try again** | | |
| Client: failures | the structure of the failure handling | "Couldn't save…" after a failed delete | "Couldn't delete…", the "has a job now" banner, the form that closes |
| Client: after the delete | the Customers list in place of the card | the toast | no toast after Archive either |
| Client: New job | | | all of it |
| Layouts | the button and the dialog | the other seven | two (section 4, decision F) |

## 2. Data flow

### Opening Edit customer
1. The card reads the Customer with `canBeDeleted`: no Jobs, and not archived.
2. With `true`, **Delete customer** (white, red text and border) is above **Archive customer**. With `false`, there is only **Archive customer**.
3. An archived card has no **Edit**, so it has no Delete either.

### Deleting
1. **Delete customer** opens "Delete Robert Hill?" with "This can't be undone.", **Keep it** and **Delete customer**. The name is the saved one, not the one being typed.
2. **Keep it** closes the dialog, and everything typed stays.
3. **Delete customer** shows a spinner and sends `DELETE /api/customers/{id}`, with no body and no `version`. Nothing can be tapped or closed until the answer.
4. The server deletes the Customer only if they are the Provider's own and have no Jobs. Phones and addresses go with the row (the database cascades).
5. `204`: the Customers list opens in place of the card, with no toast. The list, its search and Choose customer read the server each time, so the Customer is gone from all of them.

### When the delete fails
The dialog closes.

| Answer | What the Provider sees |
| --- | --- |
| No connection, `500` | Red banner "Couldn't delete. Check your signal and try again." with **Try again**, which deletes again with no second question. Everything typed stays |
| `409 customer.cannot_be_deleted` | Yellow banner "This customer has a job now and can't be deleted. You can archive instead.", no button. The Customer is read again, **Delete customer** goes, **Archive customer** and everything typed stay |
| `404 resource.not_found` | The form closes, and the card shows "This customer no longer exists." |

After a `409` the form takes only `canBeDeleted` from the new read: a full rebuild would drop what was typed. The card takes the whole answer when the form closes, so **Delete customer** doesn't come back on the next **Edit**.

### Saving a New job whose Customer was deleted
1. `POST /api/jobs` answers `400 validation.failed` with `job.customer_not_found` on `customerId`, as today.
2. The form clears the Customer and opens Choose customer. The Address, the description and the Visits stay.
3. Choose customer reads the list again and shows the yellow banner "This customer is no longer available. Choose another one." above the search, also while the list loads, is empty or fails.
4. The banner goes when a Customer is chosen or the screen is closed. Closed without a choice, the form shows "Choose a customer." under Customer, as after any Save without one.

## 3. Alternatives

### A. How the server refuses to delete a Customer with a Job
Today the key from Job to Customer is `ON DELETE NO ACTION`: the database already refuses to delete a Customer who has a Job. It can't cascade, because SQL Server allows only one cascade path to Jobs. So no race can lose a Job; the question is only how the answer is made.

#### Option A1: load the Customer, check for Jobs, remove, save
- **Pros:**
  - The same shape as deleting a Job.
- **Cons:**
  - The save checks the Customer's `version`, so a change of the details on another device stops the delete. The BA says that only Jobs stop it, so the save needs a repeat.

#### Option A2: one `DELETE … WHERE` the Customer has no Jobs
- **Pros:**
  - The rule and the delete are one statement, with no `version`. My Items already deletes this way.
- **Cons:**
  - It doesn't go through the save guard of Provider isolation. The isolation filter still limits it to the Provider's own rows, as for My Items.

#### Option A3: just delete, and read the database's refusal
- **Pros:**
  - The least code.
- **Cons:**
  - An expected answer becomes a database error each time.

### B. New job for a Customer who was deleted
Today a Customer deleted before Save gives the `400` above. One deleted between the server's check and its insert (milliseconds) breaks the key and gives a `500`.

#### Option B1: change only the client
- **Pros:**
  - No change in the Job code of the server.
- **Cons:**
  - In the short race the Provider sees "Couldn't save…", and only **Try again** brings the right answer.

#### Option B2: the client, and the broken key answered as the same `400`
- **Pros:**
  - One answer for one situation. `JobRepository` already does this for an Expense of a deleted Job.
- **Cons:**
  - A few lines in two shared files.

### C. The Customer is gone when the Provider taps Delete, Archive or Save
The card already has the "This customer no longer exists." state, used by a failed read and a failed Restore. The form shows the same text as a red banner and stays open.

#### Option C1: the form asks the card to read the Customer again, as Edit job does
- **Pros:**
  - Exactly the way of Edit job.
- **Cons:**
  - One more request, and without a signal the card shows "Couldn't load" instead of the answer already known.

#### Option C2: the form tells the card that the Customer is gone
- **Pros:**
  - The text shows at once, from the state Restore already uses.
- **Cons:**
  - One more output of the form.

### D. The deadlock handling of the first build
A deadlock is when two saves wait for each other and the database stops one of them. The first build changed four repositories and `SaveFailure` for it, because its delete locked the Jobs and their documents too.

#### Option D1: keep it for the delete and for a new Job
- **Pros:**
  - The rare deadlock gives the exact answer at once.
- **Cons:**
  - A change in the shared `SaveFailure`, and tests that make real deadlocks, for a case of milliseconds.

#### Option D2: drop it all
- **Pros:**
  - Nothing is half saved, and **Try again** gives the right answer.
- **Cons:**
  - In that rare case the Provider sees "Couldn't delete…" or "Couldn't save…" once.

### E. Edit job
Edit job can't change the Customer: the form has no Customer part, the request has only the description and the address, and the server sets the Customer only when a Job is created. A Customer with a Job can't be deleted either. So the race doesn't exist there, and there is nothing to choose or build.

### F. Layouts
#### Option F1: draw every state of the BA's flows
- **Pros:**
  - A full set in the repository.
- **Cons:**
  - A copy of the four pages the BA has already drawn.

#### Option F2: only the screens that look new
- **Pros:**
  - Four files, two of them already drawn.
- **Cons:**
  - The other states are only in the BA's flows in the issue.

### G. The Address after another Customer is chosen
The BA's rules of 17 Dec say that the Address stays as entered. Story 3.1 says that choosing a Customer always replaces the Address, also one typed by hand.

#### Option G1: the Address stays until a Customer is chosen, then Story 3.1 applies
- **Pros:**
  - One rule for choosing a Customer. The address of the deleted Customer doesn't end up on another Customer's Job.
- **Cons:**
  - An address typed by hand is replaced.

#### Option G2: the Address stays also after another Customer is chosen
- **Pros:**
  - The strictest reading of the new rule.
- **Cons:**
  - The Job can be saved with the deleted Customer's address, and nothing on the screen points it out.

### H. The Customer was archived on another device while Edit customer is open
The BA's rules say both "an archived Customer can't be deleted" and "only Jobs stop the delete".

#### Option H1: the delete goes ahead
- **Pros:**
  - The Provider has confirmed it, and nothing is lost: the Customer has no Jobs.
- **Cons:**
  - The server deletes an archived Customer, although no screen offers it.

#### Option H2: the server refuses
- **Pros:**
  - The archived rule has no exception.
- **Cons:**
  - There is no text for this answer: "has a job now" would be untrue.

## 4. Chosen approach and why
The developer approved these options at the review of this note (17 Dec 2026).

1. **How the server refuses: A2.** When the statement deletes nothing, the server looks once whether the Customer exists: no is `404`, yes is `409 customer.cannot_be_deleted`. A Job inserted at the same moment breaks the key `FK_Jobs_Customers_CustomerId`, and that is the same `409`.  
   **Reason:** "only Jobs stop it" is then exactly what the statement says, and no repeat is needed.
2. **New job: B2.** `JobRepository` reports the broken key as a lost save, and `CreateJobCommandHandler` checks the Customer again. On the client `toJobError` gets its own kind for `job.customer_not_found`. The server checks the Customer only when every field is valid, so this error always comes alone.  
   **Reason:** the Provider gets the same screen however close the two devices were.
3. **The Customer is gone: C2,** for Delete, Archive and Save, and also for **Reload** after "This was changed on another device", which the BA doesn't list.  
   **Reason:** the answer is already known. Without **Reload**, the old banner would stay in one place, and a Customer deleted in the middle of a Save comes through exactly there.
4. **Deadlocks: D2.** One finding goes to `deferred-work.md`: in `main`, the deadlock checks of `EstimateRepository`, `InvoiceRepository` and `PublicInvoiceRepository` never run, because EF Core wraps the error in another exception.  
   **Reason:** the delete now touches one Customer and their phones and addresses. The finding is older than this task.
5. **Edit job:** nothing is built.
6. **Layouts: F2,** in `layouts/delete-customer/`, 360 px:

   | Layout | State |
   | --- | --- |
   | `delete_button_360` | from the first build: Delete customer above Archive customer |
   | `delete_confirm_360` | from the first build: the dialog |
   | `delete_refused_360` | new: the yellow banner, and only Archive customer |
   | `choose_customer_gone_360` | new: the yellow banner above the search |

   200% text is checked on the built screens.  
   **Reason:** the red banner, the spinner, "This customer no longer exists." and the list are parts the app already has.
7. **The Address: G1.**  
   **Reason:** a wrong address on a Job costs more than typing one again. The BA is asked to confirm.
8. **Archived on another device: H1.** `canBeDeleted` is `false` for an archived Customer, so no form offers it, also after **Reload**.  
   **Reason:** only the moment between two devices is left, and the Provider gets what they confirmed.  
   **Replaced on 2026-12-22:** the server now refuses to delete an archived Customer ([design note](design-note-delete-archived-customer.md)).
9. **`canBeDeleted`** is in the answers of create, read, edit, archive and restore. It is a required argument, and it is read before the save.  
   **Reason:** the card shows the answer of an edit or a restore without reading again.
10. **`409` with its own code,** not the `400` of a Job delete.  
    **Reason:** the task card asks for it, and Customers already have such a `409` (`customer.duplicate_phone`).
11. **Tests, committed failing first.** They fail on their checks, so the commit also has the empty endpoint, the new field and the new outputs.
    - **Database, with the real migrations:** deleted with phones and addresses; refused with a Job in each status; details changed meanwhile; another Provider's Customer; a Job added during the delete; a Customer deleted during a new Job.
    - **Application and API:** `204`, `401`, `404`, `409`; `canBeDeleted` in each answer; no Customer data in the logs.
    - **Client:** both states of the form; the dialog; each failure, with what was typed kept; **Try again**; the form that closes for Delete, Archive, Save and Reload; no toast; New job with the banner and the values kept.
    - **Existing tests that change:** `NoCustomerDeleteTests` is removed and `S3_Delete_is_not_possible` becomes a test of the delete, because both say that a Customer is never deleted. The tests of the archive toast, of the "no longer exists" banner in the form and of the red text under Customer now expect the new behaviour.
12. **Two PRs into `main`:** this note, the layouts and the failing tests; then the build and the review fixes.

**Files of other developers that change:**

| File | Whose | What changes |
| --- | --- | --- |
| `customer-page.ts`, `.html`, `.spec.ts` | Andriy Kravchenko (created), Nazarii Horchynskyi | no archive toast; the list after the delete; the gone state |
| `job-form.ts`, `.html`, `.spec.ts`, `job-errors.ts`, `.spec.ts` | Nazarii Horchynskyi | the Customer who is gone |
| `CreateJobCommandHandler.cs` | Nazarii Horchynskyi | the Customer is checked again after a lost save |
| `JobRepository.cs`, `JobConfiguration.cs` | Nazarii Horchynskyi (created), shared | the broken key; its comment |
| `CustomerRepository.cs` | Nazarii Horchynskyi (created), shared | the delete; "has Jobs" |
| `SaveFailure.cs` | Andriy Kravchenko (created), shared | reads a broken key also from a direct `DELETE` |
| `ArchiveCustomerCommandHandler.cs`, `RestoreCustomerCommandHandler.cs`, `CustomerStateChange.cs` | Andriy Kravchenko | `canBeDeleted` in the answer |
| `NoCustomerDeleteTests.cs` | Andriy Kravchenko | removed |

The files of BUG-030 (#660, in review) are left alone, except `customer-messages.ts`, where the two tasks change different lines.

## 5. Risks and impact
1. **The delete can't be undone.**
   - **Mitigation:** the dialog with the safe button on top. Only a Customer with no Jobs can go, so no work or document is lost.
2. **The delete worked, but its answer was lost** (no signal on the way back). **Try again** then shows "This customer no longer exists." instead of the list.
   - **Mitigation:** accepted: it is true, and it follows the BA's rule for a Customer who is already gone.
3. **`canBeDeleted` can be out of date** when a Job is added or deleted on another device.
   - **Mitigation:** the server decides again on each delete. If the only Job was deleted elsewhere, Delete customer shows when the card is opened again.
4. **Data of another Provider.**
   - **Mitigation:** the statement runs through the isolation filter. Tested with a second Provider.
5. **What was typed could be lost after the refused delete,** because the form starts again when the card gives it a new Customer.
   - **Mitigation:** the card takes the new read only when the form closes. Covered by a test.
6. **One more small query** each time a card is read or saved.
   - **Mitigation:** the index `IX_Jobs_CustomerId` serves it.
7. **Merge conflicts** in `openapi.json`, `api-client.ts` and `.claude/rules/` with the branches in review.
   - **Mitigation:** `main` is merged in before the push, and the generated files are generated again.

## 6. Technologies
- .NET – 10, ASP.NET Core, EF Core – 10.0.16, SQL Server – 2022.
- Angular – 22.2 (signals, `OnPush`), TypeScript – 6.0, SCSS with the design tokens.
- NSwag – 14.7.1 for the generated client.
- Tests: xUnit – 2.9.3, NSubstitute – 6.2.0, Testcontainers – 4.16.0; Vitest – 5.
- No new packages.

## 7. Questions for the BA/QA intern
Nothing blocks the work. Each question has the answer we build with until the BA says otherwise.

- **Requirements:**
  - New job with a deleted Customer: when another Customer is chosen, is the Address replaced with theirs, as Story 3.1 says? Built with: yes.
  - A Customer archived on another device while Edit customer is open: does a confirmed delete go ahead? Built with: yes.
  - Story 3.1 says that once a Job is saved, the Customer can't be deleted "from then on". If that only Job is deleted (Story 3.6), can the Customer be deleted again? Built with: yes, they have no Jobs.
- **Acceptance criteria:**
  - **Reload** in Edit customer finds that the Customer was deleted: does the form close, as for Save? Built with: yes.
- **Testing:** the QA cases of Story 2.3 say that Delete customer isn't built and expect the toast after Archive. They need an update and new cases for the delete.

## 8. Estimate
2 Hours. The layouts and this note are not included.

- failing tests, server and client – 0.5 h;
- server: the delete, `canBeDeleted`, the new Job race – 0.25 h;
- client: the form, the card, New job – 0.5 h;
- checks, reviews, 360 px and 200% text – 0.75 h.

Compared with the first build of this task (**actual about 1 h 10 min** by the commit times from its note to its last fix, with a larger server part and without New job) and with the archive screens (2.3-T3: **actual about 1 h 40 min** by the commit times).
