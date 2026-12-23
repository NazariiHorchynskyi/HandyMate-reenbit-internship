# Design Note: BUG-066. An icon on every toast, on the first line
**Task:** [BUG-066 10 toasts have no icon, and on two lines the toast icon is centred instead of on the first line](https://github.com/Reenbit/camp-2026-mmartsinko/issues/738) (Story 4.2: "Line items on an Estimate"; also Stories 3.1, 3.2, 4.4, 4.5, 4.11, 4.14, 5.2, 5.6, 5.7 and 5.11)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-23

## 1. What this touches
The app's one toast (`shared/ui/toast`) shows a green check, or no icon when it is shown with `{ icon: false }`. Ten toasts have no icon: eight that say something changed on another device and two that say there is no signal. On a toast with two lines the icon is centred on the text.

**The sources agree with the card** (`origin/main`, the BA's commit 17c8cdda, 23 Dec 2026): `DESIGN.md` › Toast, `EXPERIENCE.md` (Toast) and `epics.md` UX-DR14 and the stories above:
- every toast has a 24 px icon, 12 px before the text, on the first line: level with the text on one line, at the top on two lines;
- a green circle with a check (`colors.success`) when the action is done; a blue circle with "i" (`colors.primary`) when it wasn't done because something changed on another device; an amber circle with "!" (`colors.warning`) when there is no signal;
- the text stays bold 18 px at the left, with 12 px above and below and 16 px at the sides, as now. The texts don't change.

**The ten toasts** (six calls with `{ icon: false }`; no other call has it):

| Call | Text | Icon |
|---|---|---|
| `document-form-page.ts`, a new form leaves to the Job (`newInvoice` case of Save) | "This job already has an estimate." / "…an invoice." | blue "i" |
| `document-form-page.ts`, `leaveFor` (Reload, opening on a taken Job) | the same two texts | blue "i" |
| `document-form-page.ts`, a chosen Job was taken (`JOB_TAKEN_MESSAGE`) | "That job can't take an estimate any more. Choose another job." / "…an invoice…" | blue "i" |
| `document-form-page.ts`, `showLeftStatusToast` (Edit and Revise) | "This estimate can't be changed any more.", "This invoice can't be changed any more.", "This estimate can't be revised any more.", "This invoice can't be revised any more." | blue "i" |
| `provider-sheet.service.ts`, Add job can't open | "Couldn't open. Check your signal and try again." | amber "!" |
| `choose-customer.ts`, Choose {name} can't load the Customer | "Couldn't load. Check your signal and try again." | amber "!" |

**Cause.** `ToastService.show` takes only `{ icon?: boolean }`, so a toast is a green check or nothing; `.toast` has `align-items: center`.

**What changes (client only):**
- `ToastService.show(message, kind = 'done')`, with `ToastKind = 'done' | 'changed' | 'no-signal'`. `Toast` carries `kind` in place of `icon`; `ToastOptions` and `{ icon: false }` go, so the compiler refuses a toast with no icon.
- The six calls pass `'changed'` or `'no-signal'`. The calls with the green check don't change.
- `ToastOutlet`: one 24 px filled circle for every kind, `success`, `primary` or `warning`, with a white glyph: the check as now, the "i" and the "!" with the strokes of the `info` and `alert` icons of `IconName` (their inner lines, without the outline circle). No new `IconName`.
- `.toast` aligns to the top, and the icon moves down by half the difference between the text's line (18 × 1.5 = 27 px) and the icon (24 px), as the banner does, so it is level with the first line.
- The layout `layouts/invoice-form/invoice_save_refused_360.png` and its source `layouts/invoice-form/source/invoice_save_refused.html` (the Job with "This job already has an estimate.", drawn with no icon): the toast gets the blue "i" and the toast's look, and the PNG is exported again at 360 px with headless Edge. No other layout in `layouts/` or `docs/design` draws one of the ten toasts or a toast on two lines.

**Not changed:** the texts, the 6 s, the place and the live region of the toast; the server; dated design notes and specs; BA/QA documents.

## 2. Data flow
1. A feature calls `toast.show(text)` for a done action, or `toast.show(text, 'changed')` / `toast.show(text, 'no-signal')`.
2. `ToastService` keeps `{ id, message, kind }` for 6 s, as now.
3. `ToastOutlet` draws the circle in the kind's colour with its glyph, then the text; the circle is level with the first line.

**Tests that fail before the fix:**
- `toast-outlet.spec.ts`: each kind draws one decorative circle with its own class (`done`, `changed`, `no-signal`), colour and glyph, as the first child of the block; the block aligns to the start and the icon has the first-line offset (the declared styles, which jsdom keeps as written; where the icon sits on two lines is checked by hand).
- `toast.service.spec.ts`: `show(text)` is `done`; `show(text, kind)` keeps the kind.
- The feature specs that now expect `icon: false` expect the kind: `estimate-form-edit`, `estimate-form-revise`, `estimate-form-page`, `invoice-form`, `invoice-edit-form`, `invoice-revise-form` (`'changed'`), `provider-sheet.service` and `choose-customer.build` (`'no-signal'`); `estimate-form-from-list` and `invoice-form-from-list` check the kind of "That job can't take … any more." Together they cover the ten texts.
- They pass already and stay: the green check on "Saved.", "Link copied." and the other done toasts.

## 3. Alternatives

### A. How a call says which icon

#### Option A1: A kind, `show(text, 'changed')`
- **Pros:**
  - The call says what happened; the toast decides the icon and the colour, one rule for the whole app, as `DESIGN.md` writes it.
  - `{ icon: false }` can't be written any more.
- **Cons:**
  - Every test that reads `toast().icon` changes.

#### Option A2: The icon and the colour at the call, `{ icon: 'info', tone: 'primary' }`
- **Pros:**
  - Any icon without changing the toast.
- **Cons:**
  - Ten calls repeat the pair, and a call can pick a pair that isn't in `DESIGN.md`.

### B. How the "i" and the "!" are drawn

#### Option B1: A filled circle with a white glyph, as the check
- **Pros:**
  - The three icons look the same, as `DESIGN.md` describes them ("a green circle with a check", "a blue circle with i").
- **Cons:**
  - The glyph is drawn in the toast: the `info` and `alert` icons are an outline circle with the glyph inside.

#### Option B2: `<app-icon name="info">` and `"alert"` in the kind's colour (an outline circle)
- **Pros:**
  - No drawing of our own.
- **Cons:**
  - The check is a filled circle and these an outline: two looks for one toast.

## 4. Chosen approach and why
1. **A kind: Option A1.**  
   **Reason:** the card asks for it, and `DESIGN.md` ties each icon to what happened, not to the screen.

2. **A filled circle: Option B1.**  
   **Reason:** one look for all three; the glyph strokes come from `IconName`, so the "i" and the "!" are the app's own. The BA's PDF isn't in the repository; I'll check the look against it when you have it.

## 5. Risks and impact
1. **Existing toasts:** a done toast looks the same on one line; on two lines its check moves to the first line, which is the fix. The existing toast and page tests check the check stays.
2. **Contrast:** the white glyph on `primary` #1f5fbf and on `warning` #8a5a00 is above 4.5:1, as on `success`; the icon is decorative, the text carries the meaning.
3. **Large text:** the icon moves with the line height in `rem`, so at 200% it stays on the first line.
4. **Open branches:** `feature/live-updates` (and `task/live-document-screens-build-#670`, in it) change `document-form-page.ts` near these calls, but not the calls; a merge may need a hand in the comments. `task/the-job-screen-tests` (27 Nov) adds a toast call in `provider-sheet.service.ts`: it would need the kind if it is merged.
5. **The files of others:** the toast files (Andriy Kravchenko, me); `document-form-page.ts`, `provider-sheet.service.ts`, `choose-customer.ts` and their specs (Nazarii Horchynskyi, Andriy Kravchenko, me); `layouts/invoice-form/` (Nazarii Horchynskyi).

## 6. Technologies
- Angular 22, TypeScript 6, SCSS; Vitest with jsdom; headless Edge for the PNG.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1 Hour, done by Claude Code; the developer's review is not included. For comparison, BUG-065 (one rule in one component, six page tests, no layouts) was estimated at 1 h; here there is one component and six calls, eight specs with mostly one-line changes, and one layout.

- the tests - 0.3;
- the fix and the layout - 0.3;
- review, fixes and `npm run check` - 0.4.
