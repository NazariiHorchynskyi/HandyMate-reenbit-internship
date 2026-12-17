# Design Note: 6.7-T1. Notifications: model, creation, endpoints and tab news
**Task:** [6.7-T1 Notifications: model, creation, endpoints and tab news](https://github.com/Reenbit/camp-2026-mmartsinko/issues/621) (Story 6.7: "Notifications in the app")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-15

## 1. What this touches
What the Provider sees in the app when a Customer answers or pays: the notification, the red dot on the bell, and the dots on the Estimates and Invoices tabs. Server only, tests first. The screens are 6.7-T2; the emails of the same four events (6.6) do not change.

**Already done (4.8-T1, 5.9, 5.10/5.11-T1, 6.6-T1):** the four events, each saved in the same transaction as the Customer's answer; the two public repositories that write with no signed-in Provider through `ActAsProvider`; the isolation filter and save guard; no events, so nothing to notify, for the Provider's own actions.

**Changes:** `Notification` and `NotificationType`, `ProviderTabSeen` and `ProviderTab` (Domain); `NotificationMapper`, the reader and repository ports, four use cases (Application); the configurations, one migration, the readers and repositories, the Job title on the two reject paths (Infrastructure); two controllers, `openapi.json` and the generated client (Api). The documents, the answer rules, the email outboxes and the worker stay as they are.

## 2. Data flow
1. The Customer approves or rejects an Estimate, or pays or rejects an Invoice; the handler's checks and the domain method are unchanged and return the event.
2. `NotificationMapper` builds one `Notification` from the event and the document: type, document id and number, the Customer name and Job title copied, the stored `Total` with tax, the comment of a rejection, `OccurredAt`, no `ReadAt`.
3. The event, the notification and whatever else the answer saves go in one save under `ActAsProvider`, so the guard checks the Provider of every row. A failed save writes nothing; a failed email changes nothing, as it is a separate outbox pass.
4. `GET /api/notifications/has-new` answers `{ "hasNew": bool }` with an `EXISTS` over notifications with no `ReadAt`; no count.
5. `POST /api/notifications` returns every notification with no `ReadAt`, newest first (`OccurredAt`, then the version-7 `Id`), and in the same transaction sets `ReadAt` on them: one `ExecuteUpdate` over every unread row first, then a read of the rows carrying that read time. Marking first is what keeps two requests at the same moment from taking the same rows.
6. `GET /api/estimates-and-invoices/news` answers `{ "estimates": bool, "invoices": bool }`: per tab, is there a notification of that tab's types later than the saved "opened now" time. No saved time means news as soon as there is one notification.
7. `POST /api/estimates-and-invoices/{tab}/seen` writes that time for one tab; an unknown tab is 404. The dots and the list never affect each other.
8. Every read and write goes through the signed-in Provider's isolation filter; no token is 401.

## 3. Alternatives

### A. Where the notification lives
#### Option A1: Its own table with the values copied
- **Pros:** one table answers the list, the bell and the dots; the card outlives its document.
- **Cons:** copies data that exists elsewhere; one more table.

#### Option A2: Read it from the event tables
- **Pros:** no new table, one source of truth.
- **Cons:** the read state has nowhere to live (events are never changed); joins on every read.

### B. Where "opened the tab" is saved
#### Option B1: A `ProviderTabSeen` table, a row per Provider and tab
- **Pros:** leaves the `Provider` aggregate alone; at most two rows per Provider.
- **Cons:** a new table for two timestamps.

#### Option B2: Two columns on `Provider`
- **Pros:** no new table.
- **Cons:** `Provider.Version` is the profile's edit-conflict token; a tab time raises it and breaks a profile save on another device.

### C. How the list is read and marked
#### Option C1: `POST /api/notifications` returns the list and marks it read
- **Pros:** one round trip; what was shown and what was marked read are the same rows; nothing repeats a `POST` on its own.
- **Cons:** differs from the issue; a lost response marks read what was never seen.

#### Option C2: `GET`, then `POST /notifications/read` from the client
- **Pros:** a lost response shows the cards again; `GET` stays safe to repeat.
- **Cons:** two requests per screen.

### D. The Job title on the card
#### Option D1: Copied when the notification is made
- **Pros:** the words of that moment, as every Document copy; a renamed or deleted Job changes nothing; no joins.
- **Cons:** the Job must be read on the two reject paths, where it is not loaded today.

#### Option D2: Joined live
- **Pros:** the write paths stay as they are.
- **Cons:** a rename rewrites old cards, a delete empties them; a join on every read.

## 4. Chosen approach and why
1. **A1.** The read state is the feature and the events are deliberately immutable, so it needs a row of its own; one table then serves all three reads.
2. **B1.** Opening a tab is not a profile edit and must not raise the token that guards profile edits.
3. **C1,** chosen by the developer for the single round trip. `POST` is what makes it safe: a `GET` that marks read would be repeated by the service worker, a retry interceptor or a prefetch, and each repeat would lose unseen notifications. `POST /api/notifications/read` then has no caller and is dropped. **This differs from the issue text** (agreed 15 Dec 2026; both issues updated); the behaviour 6.7-T2 needs is unchanged.
4. **D1.** Both reject paths get the title in the lookup that already finds the document, so nothing extra runs inside the retry loop.
5. **The dots are counted from `Notifications`,** filtered by type, so the dots and the bell always describe the same rows. This holds because a read notification keeps its row. **Built as three small reads, not one query:** the Provider's saved times (at most two rows), then one `EXISTS` per tab. Same rows, same answer; one statement with a join would save two round trips on a poll that runs on every screen open, so it is the first thing to tighten if the dots ever look slow.
6. **A read notification keeps its row, with `ReadAt`.** A handful of rows a month is no burden, and the record answers "was it ever delivered". Cleanup is deferred work.
7. **No limit on the list,** which returns only unread rows: a cap would mark read what was never shown. The update sends no list of ids, so SQL Server's 2,100-parameter limit never applies.
8. **Plain `Guid` columns, no foreign key,** so deleting a Job or a revised Invoice cannot take the notification with it. The card is not tappable, so the ids are only kept for later. `DocumentId` is sent to the client for that later use and **may point to a document that no longer exists**: a screen that makes the card tappable must handle a 404.
9. **Its own `NotificationType`** with the usual `CHECK`: the Domain cannot see `CustomerActionKind`, so the names are mapped, `EstimateNotApproved` to `EstimateRejected`.
10. **`Total` with tax,** the same number as the email of 6.6, so one answer never shows two amounts. (Profit, 6.4, uses the total before tax; a different number for a different purpose.)
11. **The comment is stored whole** and cut by the client, as the Estimate and Invoice screens do today.

## 5. Risks and impact
1. **A lost response loses what it carried:** those cards are marked read and never shown. Accepted with decision 3; the fix, if it ever matters, is small.
2. **The endpoints differ from the issue** (`POST`, no `read`): 6.7-T2 and its tests follow this note; both issues were updated.
3. **The reject paths now read the Job.** The Job's `Version` is not checked for a rejection, which changes nothing, and the read stays outside the retry; the existing reject tests must stay green.
4. **A retried save must not write twice:** the notification is built inside the loop with the event, so only the save that succeeds writes a row. Covered by a test on a retried payment.
5. **Isolation:** the `ProviderId` comes from the document and the save guard refuses anything else; the pinned list of `ActAsProvider` callers does not change. Tests: Provider B sees and clears nothing of Provider A's.
6. **A copied title goes stale** after a rename; intended by decision 4.
7. **The table only grows** (decision 6); harmless at this size.
8. **A later event type** (Epic 8 payment) gets no notification unless its author adds the mapping, the same gap the emails have; a test lists the known types and fails when one is added.
9. **Deployment:** one migration adding two tables and their `CHECK` constraints, nothing altered; `openapi.json` and the client must be committed.
10. **A dot can be missed in a narrow window (known, accepted).** "Opened now" is the time the server receives the request, not the time of the data the screen showed. An answer that arrives between the list being read and the "seen" request reaching the server loses its dot on that tab; an answer in the very same instant is also counted as seen (`>` is strict). The card is not lost: the bell still shows it as unread, and the tab list shows it on the next open. The window is a few seconds at most.
11. **Two list requests of the same Provider at the same moment** (two tabs or devices) cannot take the same cards: the update runs first and is one atomic statement, so the second request finds them already read. Two requests with exactly the same read time could still both read back the same rows; the clock makes that practically impossible.
12. **Cards of the same millisecond have no real order.** The Id is a version 7 GUID made from the answer's time, so two answers in one millisecond differ only by random bits; the list breaks that tie by Id, which is stable between calls but not "newest first".

## 6. Technologies
- .NET 10, ASP.NET Core Web API, EF Core 10, SQL Server 2022.
- xUnit with Testcontainers; NSwag 14 for the generated client.
- No new package.

## 7. Questions for the BA/QA intern
None. The four open points were settled with the developer on 15 Dec 2026: the amount is the one from the email, tab news stays in this task, the list is one `POST` that marks read, and the comment follows the existing screens.

## 8. Estimate
4 Hours.

- The model, the two tables, the migration and their tests: 1 h;
- creation on the four answer paths, with the Job title on the two reject paths: 1.5 h;
- the four endpoints and their tests: 1 h;
- isolation tests, `openapi.json` and the generated client: 0.5 h.
