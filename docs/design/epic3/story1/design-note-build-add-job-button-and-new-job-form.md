# Design Note: 3.1-T2c. Build the Add job button and New Job form
**Task:** [3.1-T2c Build the Add job button and New Job form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/216) (Story 3.1: "Add Job and New Job Form")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-25

## 1. What this touches
**Client only** (`src/client`). It builds what the story of 25 Nov (#205) describes and reworks the 3.1-T2b tests that assumed the route `/jobs/new`.
- **Bottom bar:** an **Add job** item (blue pill, plus icon, label) between Jobs and Customers; Calendar leaves the tab order; Home comes with its screen. The Jobs screen has no button.
- **New job sheet:** a sheet titled "New job" with ✕, Customer row, Address, Job description, Visits and the shared footer (Cancel, Save). It opens **over the live screen** where Add job was tapped, with no route of its own.
- **Visits part (skeleton only):** cards sorted by date and start time, the limit of 5 and **Add visit**, which opens `<app-add-visit-sheet>`. The real sheet, Edit visit and Delete visit stay in Story 3.3.
- **`JobService`:** hand-written until the generated `JobsClient` exists (after the server task), then a wrapper of `createJob`.
- **Tests, first:** "New job", "Add a job description.", "This is too long. Please shorten it."; the route `new` and every `/jobs/new` check go away (see 4.1); close tests start from Jobs and from Customers.

Not here: Choose customer (3.2), Add and Edit visit (3.3), the Job screen (3.4).

## 2. Data flow
1. **Open.** A tap on **Add job** asks the shell to show the New job sheet over the current screen; one history entry with the same URL is added, as in My Items.
2. **Fill in.** The Customer row shows `<app-choose-customer>` in place of the sheet, which stays mounted. The first Customer choice fills the Address with the first address, later choices keep it. The description is one trimmed line. **Add visit** works the same way with `<app-add-visit-sheet>`.
3. **Save.** A bad form sends nothing: "Choose a customer.", "Add a job description.", "Add at least one visit.", and "This is too long. Please shorten it." for a description over 100 or an Address over 250; focus goes to the first error. A good form calls `JobService.create` once, closes the sheet and opens `/jobs/{id}`, with no toast.
4. **Failure.** No signal keeps every value and shows "Couldn't save…" with **Try again**.
5. **Close.** ✕, Cancel, Esc and the phone's Back go through the shared footer: unchanged closes, changed asks "Discard changes?". The sheet and its history entry go away and the screen under it is as it was.

## 3. Alternatives
### Where the form lives
- **Option A: the route `/jobs/new`.** Pros: a URL; the 29 tests already use it. Cons: the screen where Add job was tapped is not drawn and is created again on return (search and scroll lost); the only form with its own route.
- **Option B: a sheet over the live screen** (as the Customer and Item forms). Pros: consistent with the forms in the app; matches the layouts; ✕ and Discard return to the same screen with its state. Cons: no URL; the shell must host the sheet; tests and opening logic change.

### The Add job item
- **Option A: a link.** Pros: works with a route. Cons: needs a route (A above).
- **Option B: a button.** Pros: opens a sheet with no navigation. Cons: no URL on hover.

## 4. Chosen approach and why
1. **Where it lives: B.** **Reason:** the developer's decision, for consistency with the Customer and Item forms. The 3.1-T2b tests are reworked in the first step: no `new` route, opening is a tap on Add job, close tests start from Jobs and from Customers and expect the same screen, Back closes the sheet.
2. **Add job item: B, a button.** **Reason:** it opens a sheet; `PROVIDER_ROUTES` gets an action entry with order 3 (Home 1, Jobs 2, Customers 4, More 5).
3. **Hosting:** a small shell service says "open"; `ProviderShell` shows the sheet through a lazily loaded component named only in `provider-routes.ts`. **Reason:** one place for every screen with the bar, and features do not import each other.
4. **Footer: the shared `FormFooter` with Cancel.** **Reason:** the developer's decision; ✕ and Save from the story are there too.
5. **Texts: "This is too long. Please shorten it."** **Reason:** agreed in the team, as Customer and Profile; no numbers. The server's `job.*_too_long` codes go to `error-messages.ts`.
6. **Address:** optional, Customer rules (letters, digits, `. , ' " & / ( ) ! - #`, up to 250). **Reason:** the developer's decision. The rule moves from `features/customers/` to `shared/validation/`, or comes from task 3.2-T2c if that moves it first.
7. **Description is a `<textarea>`** that blocks Enter and removes pasted line breaks.
8. **Placeholders for the two sheets:** `app-choose-customer` and `app-add-visit-sheet` with the contract at the head of `new-job-page.spec.ts` (`chosen`, `done`, `closed`); 3.2 and 3.3 replace them.
9. **Forms:** signal forms; elements stay findable by role and name.
10. **History entry: a shared helper.** **Reason:** the developer's decision. The code that gives what opens over a page one history entry (from My Items) moves to `shared/` and My Items uses it; the New job sheet uses the same helper. The shared Address rule (decision 6) moves in the same step.

## 5. Risks and impact
1. **Cannot save in the real app yet:** the placeholder sheets choose nothing until 3.2 and 3.3 are built. Only specs prove Save.
2. **Visits tests are in this task:** 3 tests and every valid Save need the Visits skeleton. 3.3 extends this `VisitsPart`, it must not create another.
3. **Server not ready:** no `JobsClient` or `/api/jobs` until the server task 3.1-T1b (#212) is done. This task is not done before the hand-written types are replaced.
4. **History logic:** the helper moves out of My Items (decision 10); its Back, Forward and reload cases must stay the same there, and a reload with the New job sheet open must close it cleanly.
5. **Shell and feature rule:** `ProviderShell` may not import a feature; the lazy component in `provider-routes.ts` must satisfy the lint rules.
6. **Reworked tests:** the 29 tests, `main-nav.spec.ts` and `provider-shell.spec.ts` change; keep their cases, change how the form opens and closes.
7. **Layouts:** form layouts say "New Job"; redraw. The Add job look on the wide rail is not decided; do the simplest.
8. **Server rules:** past dates and long Visits come back as codes; they surface from 3.3, here the generic error.
9. **Duplicate save:** a double tap must not send twice (footer `busy`).

## 6. Technologies
- Angular – 22.2.4 (standalone, signals, signal forms, router).
- TypeScript – 6.0.3; RxJS – 7.8.2.
- Vitest – 5.0.5 with jsdom 30.1.3.
- NSwag – 14.7.1 (the `JobsClient`, after the server task).

## 7. Questions for the BA/QA intern
- **Requirements:** text and behaviour for `job.customer_not_found` (a Customer archived or deleted on another device). Does the server count an archived Customer as not found?
- **Requirements:** confirm that Visits stay in Story 3.3 and this task builds only the skeleton, as the tests need.
- **Testing:** double tap on Save; the phone's Back while Choose customer or the Add visit sheet is open; reload with the sheet open.

## 8. Estimate
4 Hours.

- test rework, history helper out of My Items, Address rule to `shared/` – 1 h;
- Add job item, shell host, the sheet with its parts, Visits skeleton and placeholder sheets, Save and Close – 2 h;
- `JobsClient`, the wrapper, error codes and texts, review and checks – 1 h.

## 9. Decisions made during the build
These were not in the note when it was approved.
- **Back with a child open:** the phone's Back with Choose customer or the Add visit sheet open closes only that child, and the form comes back with every value. The next Back closes the form.
- **Save opens the Job with `replaceUrl`:** `/jobs/{id}` replaces the history entry of the sheet, so Back returns to the screen where Add job was tapped and does not show the same screen twice.
- **History jump:** when history moves to another URL while the sheet is open (Back over several entries), the sheet closes (`onAway` of the shared history helper), because the shell is not destroyed with the screen.
- **Failed load of the sheet:** a lazy chunk that does not load closes the sheet, takes its history entry away and shows a toast: "Couldn't open. Check your signal and try again."
- **Address from the first Customer:** the first Customer chosen fills the Address only when it is empty; a typed Address is kept. Later Customers keep what is there, even when it is empty.
- **Codes with no Try again:** `visit.*` codes, `429` and any other code show a banner with the text of the code and no Try again, because sending the same request again cannot help. Only no connection and 5xx show "Couldn't save…" with Try again. The Visits' own messages surface fully from Story 3.3.
- **Choose customer is real:** Story 3.2 is merged, so the form uses the real `<app-choose-customer>` (decision 8 now applies to the Add visit sheet only). The Add visit sheet stays a small placeholder until Story 3.3, so Save cannot finish in the real app until then.
- **`job.customer_not_found`:** it is the Customer's field error, "This customer is no longer available. Choose another one."; it goes away when a Customer is chosen. The server counts an archived Customer as found, so it arises only for a deleted or foreign id (the question in section 7 is answered).
