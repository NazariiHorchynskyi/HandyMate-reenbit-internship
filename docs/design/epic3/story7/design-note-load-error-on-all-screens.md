# Design Note: 3.7-T3. Centred load error on every screen
**Task:** [3.7-T3 Show the centred load error on every screen that fails to load](TODO: issue link) (Story 3.7: "Jobs list: tabs, groups and search")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-30

## 1. What this touches
**Client only.** Task 3.7-T2 added the shared `LoadError` (bold "Couldn't load.", a grey "Check your signal and try again." and an outlined **Try again**) and the `errorLook="centered"` input of `ScreenState`. Only the Jobs list uses it. Every other screen that cannot load still shows the red banner. This task moves those screens to the centred look, as drawn for Jobs and Home ("no internet").

**Screens** (each has one `<app-screen-state>`): Customers, Archived customers, Customer, Choose customer, Job, My Items, Company profile, Tax and time zone. The Item picker is not one of them: its caller loads the items and passes them in, so it has no error state.

**Code** (`src/client/src/app`): the template and class of those eight pages, a few spacing rules in their SCSS, and their specs. `ScreenState` and `LoadError` are not changed.

**Layouts** (`layouts/`, 360 px PNGs): four of them draw the load error as the red banner and are redrawn with the centred message, the same as `layouts/jobs-list/jobs_error_360.png`: `customers/customers_list_error_360.png`, `choose-customer/choose_customer_error_360.png`, `job/job_error_360.png` and `my-items/my_items_error_360.png`. As in the earlier layout tasks, each PNG is a headless Chrome screenshot of a plain HTML artboard (360 × 800): the sources of the first three are updated in place (`job_error.html`, `MyItems-Error-Phone.dc.html`, `ChooseCustomer-Error-Phone.dc.html`), and the Customers one, which had no source, is added as `docs/design/epic3/story7/load-error/customers_list_error.html` (its old PNG was 390 × 844 with a Calendar tab; the new one is 360 × 800 with the current tab bar). `state_error_360.png` draws the generic banner look of `ScreenState`, which stays, so it is not changed. Archived customers, the Customer card, Company profile and Tax and time zone have no load-error layout; whether to add them is a question in section 7.

**Customers list, one extra change:** in the error state the **Refresh** button is removed (Try again under the message does the same) and the link reads "Archived" with no count, as the page already did, because the count comes from the list that failed to load. The Customers layout shows both.

**Not touched:** the banner look of `ScreenState` stays and stays the default. The banners over data already on screen stay: the reload failures in the Customer, Item and Job forms, the save failures ("Couldn't save…"), the server message of Onboarding, and all other banners. The `*_LOAD_ERROR_MESSAGE` constants stay, those banners still use them.

**Base branch:** `feature/3.7-jobs-list`, the only branch that has `LoadError` until 3.7 reaches `main`. It is 48 commits behind `main`, so `main` is merged into it first.

## 2. Data flow
Nothing changes in the data. Only the look of the error state changes.

1. The Provider opens a screen; its page loads data through a `Resource`.
2. The request fails (no signal, timeout or a server error).
3. The page's `state` becomes `error` (`screenStateOf`), and `ScreenState` draws the error.
4. With `errorLook="centered"` it draws `<app-load-error>` instead of the banner.
5. **Try again** moves the focus to the `ScreenState` host, emits `retry`, the page reloads and `state` returns to `loading`, then `content` or `empty`.

The not-found state of the Customer and Job screens is a separate branch of those pages and is not affected.

## 3. Alternatives

### How the centred look is switched on

#### Option A: `errorLook="centered"` on each screen

- **Pros:**
  - Explicit and visible in each template.
  - Same way the Jobs page does it today.
  - `ScreenState` and its spec stay as they are.
- **Cons:**
  - Nine one-line changes; a new screen has to remember the input.

#### Option B: make `centered` the default of `ScreenState`

- **Pros:**
  - No change in the eight templates, a new screen gets it for free.
- **Cons:**
  - Changes the default for every user of the component at once, including any screen not listed here.
  - The default test of `ScreenState` and every page spec that expects the banner change in one go.
  - Hides the choice: nothing in a template says which look the screen has.

### The words of the error

#### Option A: always the words of `LoadError`

- **Pros:**
  - One wording on every screen; the screen that passed no text (Company profile) stops showing "Check your connection."
  - The layout was drawn with these words.
- **Cons:**
  - The same sentence now exists in `LoadError` and in the `*_LOAD_ERROR_MESSAGE` constants kept for the inline banners; they can drift apart.

#### Option B: let each page pass its own text into `LoadError`

- **Pros:**
  - Pages could say "Couldn't load customers."
- **Cons:**
  - Contradicts the layout and the current `ScreenState` contract (the centred look ignores `errorText`).
  - Needs a new input on `ScreenState` for no drawn need.

### Spacing on the screens with their own column

#### Option A: keep the page spacing and fix only what looks wrong

- **Pros:**
  - `LoadError` already has its own top padding, as on Jobs; most screens need no SCSS.
  - Smallest change.
- **Cons:**
  - The padding of Company profile, Tax and time zone and Choose customer may add up, so each is checked in the browser.

#### Option B: centre the error vertically in the free height

- **Pros:**
  - Looks like the Home layout, with the message in the middle of the screen.
- **Cons:**
  - `LoadError` is not built for it (it has a fixed top padding); it needs a layout change in the shared component and in `ScreenState`.
  - Not what the Jobs list, already merged, does.

## 4. Chosen approach and why

1. **Switch: Option A, `errorLook="centered"` on each screen.**  
   **Reason:** Explicit, same as Jobs, and nothing else in `ScreenState` changes. The banner stays the default as agreed.

2. **Words: Option A, the words of `LoadError`.**  
   **Reason:** One wording everywhere, as drawn. The constants stay because other banners use them (`customer-form`, `choose-customer`, `item-form`, `job-page`, `tax-and-time-zone-page`).

3. **Spacing: Option A, keep the page spacing and fix only what looks wrong.**  
   **Reason:** Matches the Jobs list. SCSS changes are limited to the screens where the paddings add up, found by checking each in the browser at 360 px and at desktop width.

## 5. Risks and impact

1. **Merge conflicts with `main`:** `feature/3.7-jobs-list` is 48 commits behind. The Job, Customer and Choose customer templates may differ in `main`. Merge `main` into the feature branch first.
2. **Spacing on the screens with their own column:** Company profile and Tax and time zone fill the height and add `.padded` or `.page` padding; Choose customer is a full-screen panel. The error may sit too low or too high. Mitigation: a visual check of these three, an SCSS fix where needed.
3. **Existing specs:** about ten page specs look for the banner or its text and for `app-banner` in the error state. They change to `app-load-error`. A spec that looks for a banner for another reason (a save failure) must not change.
4. **Dead input:** after the change no caller passes `errorText` or `errorHint`, and `DEFAULT_ERROR_TEXT` is used by nobody in the app. They stay because the banner look stays; a later task may remove them.
5. **Focus and announcement:** `ScreenState` handles the focus after **Try again** and `LoadError` has `role="alert"`. The Customer and Job pages must still announce the error once; checked in the specs.
6. **Not-found of Customer and Job:** a separate state, not touched; a spec confirms it still shows the message and the link.
7. **Layouts:** the centred block is the `LoadError` styles written as inline CSS, so it can drift from the component if its SCSS changes. The My Items artboard still has the old Calendar tab in its tab bar (not part of this task). The `.dc.html` sources need a `support.js` that is not in the repo, so the PNGs were rendered from copies without it.
8. **Home story:** it will get `LoadError` when `main` has 3.7; this task does not wait for it.

## 6. Technologies

- Angular – 22.2.4 (standalone components, signals, `OnPush`).
- TypeScript – 6.0.3.
- SCSS – design tokens and `rem()`.
- Vitest – 5.0.5 with jsdom 30.1.3.

## 7. Questions for the BA/QA intern

- **Requirements:** The centred look was drawn for the Jobs list and Home. Should Customer, Job, Choose customer and the two settings screens use it too, or only the list screens?
- **Acceptance criteria:** Is the message at the top of the free space (as on Jobs) enough on screens with a sticky Save bar, or should it be in the middle of the screen?
- **Layouts:** The four load-error layouts are redrawn by the developer from the HTML artboards; should the designer review them? Should layouts be added for the screens that have none (Archived customers, Customer card, Company profile, Tax and time zone)?
- **Testing:** How to check the error by hand: switch the network off in the browser's developer tools and open each screen.
- **Future considerations:** Should the reload and save failures shown over data (inline banners) get a design of their own?

## 8. Estimate

2 hours.

- Templates, classes and specs of eight screens and the Customers bar, SCSS fixes only where the paddings add up, manual check, `npm run check` - 1 h;
- Four layouts replaced in `layouts/` (if the developer redraws them) - 1 h.

## 9. After Stories 3.6 and 3.7 were brought together

To resolve the conflicts of the pull request from `feature/3.6-delete-edit-job` into `feature/3.7-jobs-list`, `feature/3.7-jobs-list` was merged into `feature/3.6-delete-edit-job` after this task. The Job screen takes `errorLook="centered"` from this task over the `[errorText]` banner of 3.6. Story 3.6 added three more Reload paths that read the Job again: the conflict banner of a status change, of Delete job, and Reload in the Edit job sheet. Each goes through `job.reload()`, so a failed read shows the centred load error. A test for each is added to `job-page-status.spec.ts`, `job-page-delete.spec.ts` and `job-page-edit.spec.ts`.

**Reload in the Visit sheet** was the last place where a failed read showed "Couldn't load. Check your signal and try again." as a banner, inside the sheet, with **Try again** (3.3-T3). It now works like Edit job and like a `404` on a Visit Save:
- the sheet closes, the banner of an earlier failed status change goes, and the Job is read again with `job.reload()`;
- a failed read is the centred load error, and a `404` is "This job no longer exists.";
- the typed values are dropped at once, as they already were in Edit job (developer decision, 1 Dec 2026). This is also the case when the read then fails with no signal: the Provider sees the centred load error and types the Visit again after Try again. For a `409` the typed values were stale anyway; the old flow kept them only until the read answered.

This removes code that only served the old path: `JOB_LOAD_ERROR_MESSAGE` and the page's `reloading` signal in `job-page.ts`, and the `reloading` input, `busy` and the `'reload-again'` banner action of `VisitSheet`. The customer and item forms keep their own `'reload-again'`, because those reload a form, not a screen.

**While the Job is read again** (any Reload, or the read after Edit job or a refused action), it stays on screen with a visible sign: the line "Loading the latest…" with a spinner above the parts (a `role="status"` region, so a screen reader hears it), and the Job card, Customer and Visits parts dimmed and `aria-busy`. Taps on Add visit, a Visit card and **…** do nothing until the answer (developer request, 1 Dec 2026).

**Focus:** after Reload of the Visit sheet the focus goes to Add visit, and back to the Visits part (the first card) when the Job that comes back has no Add visit (Canceled, Completed or five Visits). When a failed read replaces the content, `ScreenState` focuses its host, so the focus never falls to `<body>`; focus outside the screen (the header, the tab bar) is left where it is. This applies to every screen with `<app-screen-state>`.

**Layouts:** none change. A failed Reload lands on `layouts/job/job_error_360.png`, which is already centred, and `layouts/visits/visit_conflict_360.png` still shows the banner with Reload. No layout drew the failed read in the sheet. "Loading the latest…" has no layout; it uses the secondary text colour and the button spinner.

**Still open:** every screen that can fail to load now uses `centered`, and the Item picker never reaches `error`. So the banner look of `ScreenState` (`errorText`, `errorHint`, `DEFAULT_ERROR_TEXT`) and its layout `layouts/state_error_360.png`, which also shows the old tabs and tab bar, are no longer used by any screen. Removing them, or making `centered` the default (Option B in section 3), is left for a later task (`deferred-work.md`).
