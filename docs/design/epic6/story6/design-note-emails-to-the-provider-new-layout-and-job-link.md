# Design Note: 6.6-T1. Emails to the Provider: new layout, link to the Job, and Invoice emails
**Task:** [6.6-T1 Emails to the Provider: new layout, link to the Job, and Invoice emails](https://github.com/Reenbit/camp-2026-mmartsinko/issues/586) (Story 6.6: "Emails to the Provider")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-15

## 1. What this touches
The email the Provider gets when the Customer approves or rejects an Estimate, rejects an Invoice or pays it. Server mostly, plus two client tests. Tests first. Mockups: [layouts/provider-emails/emails_to_the_provider.png](../../../../layouts/provider-emails/emails_to_the_provider.png).

**Already done (4.10-T1, 5.9, 5.10/5.11-T1):** the Invoice events and their outbox (`InvoiceAnswerEmailOutbox`), the worker and the policy (`AnswerEmailWorker`, `AnswerEmailPolicy`), no events (so no emails) for the Provider's own actions, `Email:SenderName`, `Client:BaseUrl` (local, docker-compose, Bicep), `toSafeReturnUrl` and the Job not-found text on the client.

**Changes:**
- **Application:** one `CustomerActionEmail` replaces `EstimateAnswerEmail` and `InvoiceAnswerEmail`; a port `IJobLinkBuilder`.
- **Infrastructure:** `ClientLinkBuilder` builds `{Client:BaseUrl}/jobs/{jobId}`; both outboxes also read the Job id.
- **Client:** tests only.
- **Not changed:** events, migrations, worker, policy, log names (alert keys), API, `openapi.json`, `.env.example`, docker-compose, Bicep.

## 2. Data flow
1. The Customer answers; the document and its event are saved in one transaction (unchanged). A failed email never undoes it.
2. The worker claims due events and the outbox reads, ignoring the isolation filter and matching every join on the event's Provider: type, date, comment, `Number`, `CustomerName` (copied on the document), `Total`, Job id and title, account email. No row (document or Job gone) → nothing to send.
3. The outbox builds the Job link and `CustomerActionEmail.Create` builds the message:
   - **Subject:** "{Customer} approved estimate E-0001", "… rejected estimate …", "… rejected invoice …", "… paid invoice …" (one line).
   - **Body:** "Hello,"; one sentence per event; a box (Job, Customer, Total as "$1,234.56", "Approved"/"Rejected"/"Paid" with MM/DD/YYYY, and the comment of a rejection); the next step with the link "Open the job in HandyMate"; "Thanks," "The HandyMate team"; no footer (decision 5).
   - Values are HTML-escaped, comment line breaks kept, the link is the only `<a>`, plain text styled as a link, no token.
4. Send and mark (unchanged: three tries, then give up).
5. The Provider taps the link: signed out → sign-in → the same Job; a deleted Job → the not-found screen.

## 3. Alternatives

### A. One email or one per kind
#### Option A1: One `CustomerActionEmail` with a kind
- **Pros:** the layout is written once; the issue asks for one email.
- **Cons:** the two old classes and tests are replaced.

#### Option A2: Update both old classes
- **Pros:** smaller diff in each file.
- **Cons:** the same layout in two places that drift apart.

### B. The client's address
#### Option B1: Reuse `Client:BaseUrl`
- **Pros:** already config-only, validated and deployed everywhere.
- **Cons:** the issue calls it `App:BaseUrl`.

#### Option B2: A new `App:BaseUrl`
- **Pros:** matches the issue text.
- **Cons:** two settings for one address, a new validator and infrastructure parameters.

### C. How the email gets the link
#### Option C1: Port `IJobLinkBuilder` implemented by `ClientLinkBuilder`
- **Pros:** the pattern of the Estimate and Invoice page links; the rule "config only, no token" is in one place.
- **Cons:** one more small interface.

#### Option C2: Each outbox joins the strings itself
- **Pros:** no new interface.
- **Cons:** the address is built twice.

### D. The Customer's name
#### Option D1: The name copied on the document
- **Pros:** already read; no join; the name the Customer saw.
- **Cons:** a renamed Customer shows the old name.

#### Option D2: The name in Customers now
- **Pros:** matches the story's words.
- **Cons:** a join in both outboxes and new cases to test.

## 4. Chosen approach and why
1. **A1.** The four emails differ in a few words and the comment row; the kind is a small enum.
2. **B1.** The same address is already safe and deployed; nothing to add to configuration.
3. **C1.** Same pattern as the other links. Story 6.7 notifications navigate with Angular routes and get ids from the API, so nothing is shared with the client except the path shape `/jobs/{id}`, repeated with a comment like `/e` and `/i`.
4. **D1.** Confirmed by the BA (15 Dec 2026) as the simpler way; the question of a renamed Customer is closed.
5. **No footer line.** The story and the first mockup ended the email with a small line "You get this email because {business name} uses HandyMate." The developer asked to drop it and the BA agreed (15 Dec 2026). So the email has no footer in either part, `CustomerActionEmailData` has no business name, the outboxes do not read `Provider.BusinessName`, and the four mockup screens (`layouts/provider-emails/emails_to_the_provider.png`) were repainted without the line. A test checks that no email has it. If a footer is wanted again, it is one line in `CustomerActionEmail` and the business name back in the outbox query.
6. **Plain strings with inline styles (no template engine), one constant for the product name, and the not-found text kept as built** ("This job no longer exists."). No new dependency; each is one line to change later.

## 5. Risks and impact
1. **The paid-Invoice subject loses its amount** (the story has none); the old subject tests are replaced. The claim, retry, give-up and isolation tests stay and must stay green.
2. **A renamed Customer:** the email keeps the document's name (D1); accepted by the BA.
3. **Security:** the link comes only from `Client:BaseUrl`, never from a request, with no token or query; all Customer values and the comment are escaped; the web addresses in the Customer's comment (the only text from a public page) are made not clickable in both parts of the email, so nothing but the Job link is clickable (a bare domain is not covered); the subject is one line; the email goes only to the document owner's account email, never to the Customer.
4. **Email clients:** checked in Mailpit only; inline styles and a plain table keep the risk low, and the plain-text part is always sent.
5. **A deleted Job:** no email is made; if deleted after sending, the link opens the not-found screen.
6. **A new event type with no email:** a type added later to `EstimateEventType` or `InvoiceEventType` has no email, so `FindAsync` of its outbox throws (it is never sent as another kind). The try is used up, `EventFailed` (Error) is logged on each of the three tries, and the event ends with `EmailSentAt` and `EmailFailedAt` both empty and no `GaveUp` log, so it looks unsent. Accepted for now: the case needs a developer who adds a type and forgets the email, the Error log shows it, and a test in each outbox test class lists the known types and fails when one is added. Whoever adds an event type must add its `CustomerActionKind` and words, and the type to that test. Settling such an event as failed is deferred work.
7. **Return URL:** believed to work already; if a test shows `/jobs/{id}` is lost on sign-in, a small fix is part of this task.

## 6. Technologies
- .NET 10, ASP.NET Core, EF Core 10, SQL Server 2022; xUnit and Testcontainers; Mailpit.
- Angular 22, TypeScript 6, Vitest (two client tests).
- No new package.

## 7. Questions for the BA/QA intern
- **Requirements:** Product name: is "HandyMate" the final name (kept as one constant)? Deleted Job text: the story says "Job not found", the built text is "This job no longer exists."; keep it?
- **Acceptance criteria:** none; the question of a renamed Customer is closed, and "Rejected" for a NotApproved Estimate follows the event type.
- **Testing:** a check in a real mailbox (Gmail, Outlook) on staging.
- **Future considerations:** Story 6.7 creates its notification at the same moment; not in this task.

## 8. Estimate
3 Hours.

- Failing tests and the new `CustomerActionEmail` with the link builder: 1.5 h;
- both outboxes, the two client tests and the Mailpit check: 1.5 h.
