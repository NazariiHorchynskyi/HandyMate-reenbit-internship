# Design Note: 3.1-T2b. Tests: Add job button and New Job form
**Task:** [3.1-T2b Tests: Add job button and New Job form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/215) (Story 3.1: "Add Job and New Job Form")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-24

## 1. What this touches
**Client only, tests first.** The failing Vitest component tests for 3.1-T2c ([#216](https://github.com/Reenbit/camp-2026-mmartsinko/issues/216)): the **Add job** item of the bottom bar and the New Job form at `/jobs/new`. Every new test compiles and fails.

**Where Add job lives (changed from the issue).** The Jobs part 1 stories document of 24 Nov (the BA's newest) says Add job is a blue pill in the middle of the bottom bar, on every screen with the bar, and the Jobs screen has no button of its own. The issue and the 3.1-T2a layouts say the opposite. The developer chose the document, so the tests follow it. The layouts are redrawn after the tests (see risks).

**Stubs in the code (`src/client`),** empty, with the doc comment "Stub for 3.1-T2b; 3.1-T2c builds it":
- the New Job route (`new`, title "New Job") and `NewJobPage`;
- `CustomerRow` and `VisitsPart`, empty templates;
- `JobService` with `create(body)` and hand-written types named as the server task will generate them: `CreateJobRequest` (`customerId`, `address`, `description`, `visits`), `CreateVisitRequest` (`date`, `startTime`, `endTime`, `purpose`) and `JobResponse` (the tests need its `id`). It sends nothing; the tests replace it. `JobService` stays: 3.1-T2c makes it a thin wrapper over `JobsClient.createJob` (as `CatalogItemService` wraps its client), so the tests keep providing `JobService.create`.

**Stubs in the specs only:** the Choose customer screen (Story 3.2) and the Add visit sheet (Story 3.3).

**Tests (29):**
- **Bottom bar (2):** an **Add job** item (accessible name "Add job") sits between Jobs and Customers, and the three tabs are unchanged; a tap opens `/jobs/new`.
- **Layout (4):** the title "New Job"; ✕ named "Close"; the parts in order Customer, Address, Job description, Visits; **Save** enabled on an empty form.
- **Customer (4):** the hint "Choose customer" and a tap opens Choose customer; a chosen Customer shows name, email and phone; no phone line without a phone; a tap on a chosen Customer opens Choose customer again.
- **Address (4):** the first choice fills the first address; a Customer without an address leaves it empty; changing the Customer keeps a filled Address; editing the Address sends no Customer request.
- **Job description (3):** Enter adds no line break and does not save; spaces at the ends are trimmed in the request; 101 characters give the error "Use up to 100 characters." on Save, not a silent cut.
- **Visits (3):** Visits from the stubbed sheet are listed by date and start time; **Add visit** is hidden after the 5th Visit; while the Add visit sheet is open the form is hidden, and it returns with every value kept.
- **Save (5):** an empty form shows 3 errors, focuses Customer and sends nothing; spaces-only description gives the description error; a valid form sends `POST /api/jobs` with `customerId`, `address`, the trimmed `description` and `visits`, each with `date` as `yyyy-MM-dd` and `startTime` and `endTime` as 24-hour `HH:mm:ss` (a 2:30 PM Visit goes as `14:30:00`), then opens `/jobs/{id}` with the `id` from the answer and no toast; no signal shows "Couldn't save…" with **Try again** and keeps every value; **Try again** sends again.
- **Close (4):** no changes close at once and the Jobs screen opens; changes show "Discard changes?"; **Keep editing** keeps every value; **Discard** goes back, sends nothing and leaves a Customer made with New customer.

The existing last test of `jobs-page.spec.ts` (no button or link on the screen) stays as it is and now proves that the Jobs screen has no button of its own.

**Not in this task:** the real Choose customer (3.2), the Visits part and sheets (3.3), the Job screen (3.4), the server and `JobsClient` (3.1-T1a, 3.1-T1b), the layouts.

## 2. Data flow
The tests use a real router and read the screen, the calls of the stubbed `JobService` and the navigation.

1. **Open.** A tap on **Add job** in the bar opens the New Job sheet over the screen the Provider was on.
2. **Fill in.** The Customer row opens the stubbed Choose customer screen; the first choice fills the Address, later ones keep it. The description is one trimmed line. The stubbed Add visit sheet returns Visits, up to 5, sorted.
3. **Save.** An invalid form sends nothing: a message under each missing part, focus on the first. A valid form calls `create` once; on success `/jobs/{id}` opens, no toast.
4. **Failure.** The form stays with every value, the banner and **Try again** call `create` again.
5. **Close.** ✕ on an unchanged form goes back to Jobs. On a changed form "Discard changes?" asks; **Keep editing** returns, **Discard** goes back to Jobs and calls nothing.

## 3. Alternatives
### A. Types of `JobService`
- **Option A: hand-written in the stub.** Pros: no wait for the server task ([#212](https://github.com/Reenbit/camp-2026-mmartsinko/issues/212), no `JobsClient` in `main` yet). Cons: if the server changes a name later, small changes in 3.1-T2c (its answer of 24 Nov already fixes the names, formats and error codes).
- **Option B: wait for the generated client.** Pros: no mismatch. Cons: this task stands still.

### B. A Visit sheet on the New Job form
- **Option A: over the New Job sheet.** Pros: the form stays visible. Cons: breaks "sheets never open on top of sheets"; Esc, focus and dimmer questions.
- **Option B: replaces the New Job sheet, which stays mounted.** Pros: keeps the rule; as the Item picker does. Cons: ✕ goes back to the form, not out; Visits part differs on the Job screen (a sheet over a page).

## 4. Chosen approach and why
1. **Types: A.** **Reason:** the tests need only the body's shape, and the server task has fixed it: three Visit fields as strings, no time zone (local date and time of the Provider), and an answer that carries the Job `id` in the body and in `Location`. The "too long" texts are literals in the tests until the error codes reach `error-messages.ts` in 3.1-T1b; then the tests read them from there.
2. **Visit sheets: B.** **Reason:** no exception to the rule; one test added. 3.3-T2a, 3.3-T2b, 3.3-T2c and 3.1-T2c must follow.
3. **Add job in the bar, from the document.** **Reason:** the developer's decision; the tests live in `main-nav.spec.ts` and `provider-shell.spec.ts`.
4. **Limit of 5 Visits and a required Visit.** **Reason:** the developer's decision, as in the issue and the server task.
5. **Choose customer and Add visit stubs stay in the spec;** `VisitsPart` is an empty stub that 3.3-T2b extends. **Reason:** those stories own the real ones.
6. **A Customer's phone is optional.** **Reason:** the developer's decision; the tests keep "no phone line without a phone" and the Customer row without a phone.
7. **The phone's Back button acts as ✕, as in the other forms.** **Reason:** the developer's decision; the shared form footer already does it (an unchanged form closes, a changed one asks "Discard changes?", and with the dialog open Back means Keep editing). The history entry for it is the page's job in 3.1-T2c, as in My Items. The issue lists no Back test, so none is written here.
8. **The Job Address keeps the Customer address rules:** optional, letters, digits, spaces and `. , ' " & / ( ) ! - #`, up to 250; the server trims it, makes every run of spaces and line breaks one space and keeps an empty value as null. **Reason:** the developer's clarification. The issue lists no test for these rules, so none is written here; the Address tests only check what the issue says.
9. **Elements are found only by role, accessible name and text,** as in 2.5-T1b.
10. **Commits:** stubs, bar, layout and Customer, Address and description, Visits, Save and Close; each ends "(3.1-T2b)".

## 5. Risks and impact
1. **Issue and layouts disagree with the document on Add job:** the issue says a Jobs-screen button; layouts `jobs_add_job` and `jobs_add_job_pressed` show it. After the tests, redraw them (bar with Add job in the middle) and update #213, #215, #216.
2. **Bar tests wait for Home:** the document has five items; the app has no Home and a Calendar slot. The test checks the existing tabs plus Add job.
3. **Form opened from another screen:** the tests open it from Jobs only; where ✕ and Discard return after opening it from, for example, Customers is left to 3.1-T2c.
4. **Request shape:** the tests pin the body of `POST /api/jobs` as the server task described it on 24 Nov, and it may still change. The times go with seconds (`14:30:00`), because the server may refuse `14:30`.
5. **Visits stub shared with 3.3-T2b:** it must extend this stub, not create another.
6. **Replacing sheets:** the 3.3 layouts still show a sheet over the form until redrawn.
7. **Texts:** the error texts are proposals ("Choose a customer.", "Add a Job description.", "Add at least one visit."; "Use up to 100 characters." for the description and Purpose, "Use up to 250 characters." for the Address). The server sends only a code; the client owns the text.
8. **Address rules live in `features/customers/`:** `addressTextErrors` and its texts (for example "Use only letters, numbers, spaces and these signs: . , ' " & / ( ) ! - #") are there, and features must not import each other. 3.1-T2c has to move the rule to `shared/` (as the item code was moved) or repeat it.
9. **Red build** until 3.1-T2c is merged.

## 6. Technologies
- Angular – 22.2.4 (standalone, signals, `provideRouter`, `TestBed`).
- Vitest – 5.0.5 with jsdom 30.1.3; TypeScript – 6.0.3; RxJS – 7.8.2.
- Helpers: `form-footer.testing.ts` (`discardDialog`), the role-based pattern of `item-picker.spec.ts`.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** the error texts, including the "too long" ones, and "Job" with a capital in them.
- **Testing:** a Customer archived on another device while the form is open (not tested here).

## 8. Estimate
4 Hours.

- Stubs – 45 min;
- bar, layout, Customer and Address tests (14) – 1 h 15 min;
- description and Visits tests (6) – 45 min;
- Save and Close tests (9) – 1 h;
- compile and red check, lint, review – 15 min.
