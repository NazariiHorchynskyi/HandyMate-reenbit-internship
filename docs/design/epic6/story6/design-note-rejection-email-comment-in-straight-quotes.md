# Design Note: BUG-031. The rejection email shows the Customer's comment in curly quotes
**Task:** [BUG-031 The rejection email shows the Customer's comment in curly quotes](https://github.com/Reenbit/camp-2026-mmartsinko/issues/663) (Story 6.6: "Emails to the Provider"; also Stories 4.10, 5.10 and 6.7)  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-12-17

## 1. What this touches
When a Customer rejects an Estimate or an Invoice, the app shows the comment in two more places, and both use curly quotes, “Can you do $150?”. They should be straight, "Can you do $150?", as on the Estimate and Invoice screens since BUG-030 and as the rule in `EXPERIENCE.md` asks:
- **the email to the Provider** (the issue);
- **the card on the Notifications screen** (Story 6.7). The issue doesn't name it; the developer added it to this task on 18 Dec 2026.

The server stores and returns the comment without quotes; each place adds them when it shows the comment.

**The email (server).**
- Code: one line in each of `BuildPlainText` and `BuildHtml` in `CustomerActionEmail.cs`, where the comment row is built. Both emails are built there. The issue names `EstimateAnswerEmail.cs` and `InvoiceAnswerEmail.cs`, but Story 6.6 replaced them with this one class.
- Tests: six checks expect curly quotes, all in the plain-text part: three in `CustomerActionEmailTests`, one each in `PublicInvoicesControllerTests.Email`, `EstimateAnswerEmailOutboxTests` and `InvoiceAnswerEmailOutboxTests`. No test checks the quotes in the HTML part, so one is added.
- Layout: `layouts/provider-emails/emails_to_the_provider.png` draws curly quotes in screens 3 and 4.

**The Notifications card (client).**
- Code: the comment line in the template of `notification-card.ts`.
- Tests: seven checks in `notification-card.spec.ts` and two in `notifications-page.spec.ts` expect curly quotes. The two tests that a card has "no quote line" look for `“` and `”`, so after the fix they would pass whatever the card shows; they check instead that the card has no comment element.
- Layouts: `notifications_list`, `notifications_many` and `notifications_large_text`: the PNGs in `layouts/notifications/` and their HTML sources in `docs/design/epic6/story7/notifications/project/`.

**The `npm audit` findings (client packages).** The developer added them to this task on 18 Dec 2026. `npm audit` found 2 critical and 12 moderate issues, all in development tools; production packages had none:
- Vite 8.3.5 (critical, the development server), pulled in by `@angular/build` 22.2.5 and Vitest;
- `semver`, `minimatch` and `css-what` (moderate), through the Angular CLI, the lint packages and `@angular/build`.

They are fixed by upgrades within the same major versions: the Angular framework 22.2.4 → 22.3.3, `@angular/build` and `@angular/cli` 22.2.5 → 22.3.1 (with Vite 8.3.8), `angular-eslint` 22.6.0 → 22.8.0 and `typescript-eslint` 8.71.0 → 8.75.0 (both still pinned), and `css-what` 8.0.0 → 8.1.0 in the lockfile. Each is the newest version that has the fix and is at least a week old.

After the bmad-review:
- **`typescript-eslint`:** its package is pinned, but `angular-eslint` asks for its parts with `^8.0.0`, so npm also installed 8.76.0 of them. An `overrides` entry in `package.json` now pins every `@typescript-eslint/*` part to 8.75.0, so lint runs one version.
- **`npm dedupe`:** the `@angular-devkit/*` packages are all 22.3.1 now, the same release as the CLI, and the install has 397 packages instead of 434.
- **Two `rolldown` versions stay:** `@angular/build` 22.3.1 pins 1.3.1, and Vite 8.3.8 asks for `~1.2.18`, which excludes 1.3. Forcing one version would break one of them; they go back to one when Angular and Vite agree again.

**Not changed:** the approval and payment emails and cards (they have no comment), the API, `openapi.json` and the database.

## 2. Data flow
Only how the comment is shown changes.

1. The Customer rejects the Estimate or Invoice with a comment; the comment is saved as typed, with its event and its notification.
2. **The email:** the worker reads the event and passes the comment to `CustomerActionEmail.Create`, which makes its web addresses not clickable. The comment goes into the box of details between straight quotes:
   - plain text: `Comment: "Can you do $150?"`, line breaks kept;
   - HTML: the comment is escaped first, then the quotes are put around it.
3. **The card:** the Provider opens Notifications; the client gets the comment from the API, puts it on one line and shows it between straight quotes; the CSS still cuts it with "…".

## 3. Alternatives

### Where the email writes the quotes

#### Option A1: Change the characters in the two lines
- **Pros:**
  - The smallest change; each part keeps its own escaping and line breaks.
- **Cons:**
  - The quotes stay written in two places.

#### Option A2: One helper that puts a comment in quotes, used by both parts
- **Pros:**
  - The quotes are written once.
- **Cons:**
  - A new method for one character, and it has to be called after the escaping in HTML.

### How the card shows the comment

#### Option B1: Change the characters in its template
- **Pros:**
  - One line; the card keeps its one-line comment cut with "…".
- **Cons:**
  - The quotes are written in a second client component, after `document-comment`.

#### Option B2: Use the `document-comment` component that the Rejected screens use
- **Pros:**
  - The quotes are written in one place on the client.
- **Cons:**
  - That component shows the whole comment as a paragraph, while the card needs one line cut with "…", so it would need a new mode for one character.

### The layouts

#### Option C1: Correct the quotes in the layouts
- **Pros:**
  - The layouts and the app match, so QA doesn't report the difference again.
- **Cons:**
  - The email PNG had no HTML source, so one is written for it first. The three Notifications mockups were approved by the client, so their look changes after the approval (only the quote character).

#### Option C2: Leave the layouts
- **Pros:**
  - No image work.
- **Cons:**
  - The layouts keep showing the look this bug is about.

## 4. Chosen approach and why
1. **The email: Option A1.**  
   **Reason:** Two lines in one file, about 30 lines apart, with a test for each part. A helper would add more code than it saves.

2. **The card: Option B1.**  
   **Reason:** The card and `document-comment` show the comment differently; they share only the quote character.

3. **The layouts: Option C1.**  
   **Reason:** BUG-030 also corrected its layouts. The three Notifications mockups are changed in their HTML and exported to PNG again. The email PNG gets an HTML source, `docs/design/epic6/story6/provider-emails/project/emails_to_the_provider.html`, drawn to match the old PNG, and is exported from it (bmad-review finding: a pixel edit could not be repeated or reviewed).

## 5. Risks and impact
1. **Security:** the comment comes from a public page. In the email it is still escaped before the quotes are added, and the quotes are in the text of a table cell, not in an attribute, so they can't break the HTML. On the card Angular escapes it as before. The existing tests for markup and links stay.
2. **Quotes inside the comment:** they stay as the Customer typed them. `Use the "small" one` is shown as `"Use the "small" one"`, and curly quotes from a phone keyboard stay curly. The Estimate and Invoice screens do the same.
3. **Emails already sent** keep the curly quotes.
4. **The package upgrade:** a minor Angular update in a bug fix touches every screen. The full client check (all tests and the build) passes, and the web image builds on Linux with `npm ci`. The lockfile changes about 2,900 lines, mostly the dependencies of the upgraded packages. A version a week old is less likely to be a bad release than a new one, but it misses later fixes, such as Angular 22.3.4.
5. **Other work:** BUG-030 (PR #672) is merged into `main` and shares no files with this task, so the branch is rebased onto `main` before its PR. The scope is wider than the issue's title, so the PR names both places, and QA checks the card too.

## 6. Technologies
- .NET – 10, C#; xUnit – 2.9.3, Testcontainers – 4.16.0.
- Angular – 22, TypeScript – 6; Vitest with jsdom.
- Microsoft Edge headless (the same engine as Chrome) for the PNG export: 360 px wide at 1x, at each PNG's old height. The unchanged HTML exported this way matches the old PNGs to within 6 anti-aliased pixels.
- The email PNG is exported the same way at 1104 x 633 from its new HTML source; the board and phone positions match the old PNG, and the phone text uses Segoe UI, so a line can wrap one word apart.
- No new package; Angular 22.3.3 (build and CLI 22.3.1), Vite 8.3.8, `angular-eslint` 22.8.0, `typescript-eslint` 8.75.0.

## 7. Questions for the BA/QA intern
 None. 

## 8. Estimate
1.5 Hours, done by Claude Code; the developer's review is not included.

- the email: tests and the two-line fix - 0.1;
- the card: tests and the one-line fix - 0.1;
- four layouts - 0.2;
- builds and the full server and client checks - 0.6 (the .NET job takes 10 to 15 minutes in CI);
- the `npm audit` findings: the upgrade, the client check and the Linux image build - 0.5 (added on 18 Dec 2026).
