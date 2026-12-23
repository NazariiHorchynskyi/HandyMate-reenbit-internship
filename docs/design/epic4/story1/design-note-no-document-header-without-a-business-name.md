# Design Note: BUG-065. No Document header until the Company profile is saved
**Task:** [BUG-065 With no business name yet, Documents show an empty square and a divider instead of no header](https://github.com/Reenbit/camp-2026-mmartsinko/issues/737) (Story 4.1: "Estimate form from a Job"; also Stories 4.6, 4.7, 5.3, 5.7 and 5.9)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-23

## 1. What this touches
A Provider who tapped **Skip for now** and hasn't saved the Company profile has no business name and no logo. Every Estimate and Invoice still shows the company block: an empty light blue square (the initials monogram with no letters) and a divider above the number.

**The sources agree with the card** (`origin/main`, the BA's commit ec63139f, 23 Dec 2026): `DESIGN.md` › Document header ("With no logo and no business name… items 1–4 aren't shown"), Stories 1.5 and 1.7 in `epics.md`, `EXPERIENCE.md` (Business name or phone missing) and PRD FR-4:
- the Estimate and Invoice forms (New, Edit, Revise) show, in place of the logo, the name, the phones, the address and the divider, the grey line "Your business name and logo appear after you add them in Company profile." in a white panel with a dashed border, as the empty For block; no link;
- the Estimate and Invoice screens and the Customer's pages show neither the header nor the line: the Document starts with "Estimate E-0001" or "Invoice I-0001";
- once the profile is saved, the header shows on every Document. It does already: the server reads the company block from the current profile on each read (`EstimateReader`, `InvoiceReader`, `PublicEstimateReader`, `PublicInvoiceReader`), and the form reads the profile when it opens.

**What "no business name" is.** The server's `businessName` is `null` until the Provider saves the profile: onboarding and the profile's Save both require it (`CompanyProfileValidator`), and Skip for now saves nothing. A logo can be uploaded on its own (`PUT /providers/{id}/logo` needs no name), so "no header" is no name **and** no logo, as `DESIGN.md` says. Phones and the address are only saved with a name, so with no name they are empty too.

**Where the Document header shows.** Every place uses `DocumentSheet` (`shared/documents/document-sheet`):

| Place | Sheet | Without a business name and logo |
|---|---|---|
| New, Edit and Revise forms of an Estimate and an Invoice (`DocumentFormPage`) | `editable` | the hint panel, then the number line |
| Estimate screen, Invoice screen | not editable | no header, no hint: starts with the number |
| Customer's Estimate page, Customer's Invoice page | not editable, `callablePhones` | no header, no hint: starts with the number |

Not affected: the Company profile preview (its own `DocumentPreview`, always with a name); the Payment page (no Document header; it already leaves the business out when there is none); the tab titles ("Estimate E-0001" with no "from …", already).

**Cause.** `document-sheet.html` always draws the `.company` block and the `.divider`; the `.logo` tile shows `initials()`, which is empty with no name.

**What changes (client only):**
- `DocumentSheet` gets `hasHeader`: a business name, or a logo that shows. With it, the company block and the divider as now. Without it, on `editable` the hint panel (the look of `.for.empty`: white, dashed `border-strong`, `rounded-md`, 16 px padding, grey `body` text) with the divider's space below it; not editable, nothing.
- No layouts: `layouts/` and `docs/design` have no Document without a Company profile, and the card's PDF covers it.

**Not changed:** the server and the API; the pages that use the sheet; the Company profile preview; dated design notes and specs; BA/QA documents.

## 2. Data flow
1. The form, screen or Customer's page reads the profile or the Document; `company.businessName` and `company.logoUrl` are `null` for a Provider who skipped the profile.
2. The page passes them to `DocumentSheet` as now.
3. The sheet: no name and no logo → the hint on a form, nothing on a screen or a page; then the number line, the title, For, Items and the totals as now.
4. The Provider saves the Company profile; the next read of any Document returns the name, and the header shows.

**Tests that fail before the fix:**
- `document-sheet.spec.ts`: a form with no name and no logo shows the hint in a dashed panel and no square and no divider; a screen with no name and no logo shows no company block, no divider and no hint, and the sheet starts with "Estimate E-0001"; a logo link that fails with no name leaves no empty square.
- One page test each, so every place is wired: `estimate-form-page.spec.ts` and `invoice-form.spec.ts` (the hint), `estimate-page.spec.ts`, `invoice-page.spec.ts`, `customer-estimate-page.spec.ts` and `customer-invoice-page.spec.ts` (no header, no hint). After the review, `estimate-form-edit.spec.ts` too (the card's step 5: the hint, then "Estimate E-0001"). The other Edit and Revise forms take the company from the same `DocumentFormPage.view` as the New form, so the sheet spec and these tests cover them.
- They pass already and stay: a logo with no name shows the logo, the divider and the number, and no hint; with a business name, the initials, the name, the phones, the divider and the number as before.

## 3. Alternatives

### A. Where the rule lives

#### Option A1: In `DocumentSheet`, from `company` and `editable`
- **Pros:**
  - One place for all six pages; the pages don't change.
- **Cons:**
  - The sheet decides the hint from `editable`, which so far meant only the Line items.

#### Option A2: Each page passes `company: null` and a hint flag
- **Pros:**
  - The sheet stays a plain view of what it is given.
- **Cons:**
  - Six pages and a new input repeat the same rule.

### B. A logo link that fails (it lasts 15 minutes) when there is no name

#### Option B1: Count the logo only while it shows
- **Pros:**
  - Never an empty square: with no name and a failed logo, the block goes (the hint on a form).
- **Cons:**
  - On a form the hint then says the logo isn't added, until the next read gives a fresh link.

#### Option B2: Count the logo as set
- **Pros:**
  - The sheet follows the profile, not the link.
- **Cons:**
  - The empty square of this bug comes back in that case.

## 4. Chosen approach and why
1. **The rule: Option A1.**  
   **Reason:** the card points at the sheet, every Document uses it, and `editable` is already "the form" (Choose items, the placeholder rows).

2. **A failed logo: Option B1.**  
   **Reason:** an empty square is the bug; the case needs an uploaded logo with no saved name and an expired link, and a reload fixes it.

## 5. Risks and impact
1. **Existing Documents:** with a business name nothing changes; the existing sheet and page tests check that.
2. **Spacing:** with no header the number line comes first; the sheet's 16 px padding stays above it, as `DESIGN.md` asks ("starts with item 5").
3. **Screen readers:** the hint is plain text, read before the number on the form; the empty tile was `aria-hidden` and goes.
4. **The files of others:** `document-sheet.html`, `.scss`, `.ts` and `.spec.ts` (Nazarii Horchynskyi, Andriy Kravchenko, me); the page specs (Nazarii Horchynskyi, Andriy Kravchenko, me).

## 6. Technologies
- Angular 22, TypeScript 6, SCSS; Vitest with jsdom.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
1 Hour, done by Claude Code; the developer's review is not included. For comparison, BUG-059/060/061 (three one-line fixes, three layouts) was estimated at 1.2 h; here there is one rule in one component and six page tests, but no layouts.

- the tests - 0.3;
- the fix - 0.2;
- review, fixes and `npm run check` - 0.5.
