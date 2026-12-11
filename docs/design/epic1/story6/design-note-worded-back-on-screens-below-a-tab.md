# Design Note: BUG-019. "‹ More" on the screens opened from More
**Task:** [BUG-019 Screens opened from More show "‹" without the label "More"](https://github.com/Reenbit/camp-2026-mmartsinko/issues/526) (Story 1.6: "App shell: navigation, header and More menu")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-11

## 1. What this touches
**Client only, the shared screen header.** A screen below a tab that gives no back of its own gets the icon-only ← (`button.back`: a black chevron, no word, the title on the left next to it). That is every screen opened from More (Estimates & Invoices, My Items, Company profile, Tax & Time zone, Account) and the two screens below Customers (the Customer card and Archived customers). Every other back in the app is the worded back: a blue "‹ Home", "‹ Jobs", "‹ Job", "‹ Estimates", "‹ Estimate", with the title centred (or on its own row, BUG-018). Story 1.6 asks for "‹ More" on the left.

**The developer's rule:** the back on these screens looks like the worded back everywhere else ("‹ More", blue, with the word), so every back in the app looks the same.

**Code** (`layout/provider-shell/screen-header/`):
- `screen-header.ts`: the header state also keeps the tab's label (`data.tab.label` of the tab route, as it already finds the tab's URL). A screen below a tab that gives no back gets the worded back `{ label: <tab label>, url: <tab URL> }`: "‹ More" or "‹ Customers". It goes back through the history, or to the tab when there is no screen before, as ← did, and, as every worded back, keeps the app unstable until that navigation ends (`PendingTasks`). A back the screen gives (`setBack`) still wins: Tax & Time zone opened from the Estimate keeps "‹ Estimate". The icon-only ← and its `button.back` go, so there is one back look. A tab route with no label still gives a back: only "‹", named "Back". The back is compared by its fields, so the search's `?q=` URL writes don't render or measure it again.
- **The Customer card opened from Archived customers** (the developer's decision after the review): "‹ Archived", back to that list. The archived list's row link passes the return target `{ label: 'Archived', url: '/customers/archived' }` in the router state (`returnStateOf`, as the form does for Tax & Time zone), and the card sets it as its own back for every card it shows (the router keeps the page when one card opens another). Opened any other way, the card has the tab's "‹ Customers". Once its Customer is active (Restore on the card, or restored elsewhere before it loaded), the archived list no longer shows it, so the card says "‹ Customers", and that back opens the list of active Customers (PR review, developer decision): back to it when it is two entries before (Customers › Archived › card, with the list's search), else in place of the card (`AppHistory.backTo(url, 2)`); browser Back never comes back to the card. The card keeps the last answer it had while the Customer is read again or a read fails, so a restored card keeps "‹ Customers". "Opened from Archived customers" compares the path of the return target, so a search kept in it doesn't matter. The return target, the two URLs and `customerUrlOf` (the id encoded as one path segment) are in `shared/customers/customer-urls.ts`, so the Customers and Archived lists, the card and the shared Customer form's "Open existing customer" link use them. While the Customer loads, a card opened from Archived customers says "‹ Archived": right for an archived Customer, the usual case; a Customer restored elsewhere shows "‹ Archived" until it loads, then "‹ Customers". The title and the action change on their own while it loads; they don't touch the back. The not-found state loses its own "Back to Customers" link: the header's back is the one way out, so there are not two controls with the same name.
- With the worded back, the title is centred and the bar is measured as in BUG-018: one row while "‹ More" fits beside the centred title, else the title on a row of its own, centred. The bell (More screens) and Edit (the Customer card) stay on the right.
- `screen-header.scss`: the `.back` rules go with the icon-only back.
- Specs: `screen-header.spec.ts` (← Back below a tab becomes "‹ Tab", named "Back to Tab"), and the specs that find the back by `button.back` or the name "Back": `provider-shell`, `more-page`, `account-page`, `estimates-and-invoices-page`, `tax-and-time-zone-page`, `estimate-form-tax`, `customers.routes`.

**Docs:** `.claude/rules/client.md` (the screen-header, customer-page and company-profile lines), and the comments that still named ← Back (`ScreenHeaderService`, Estimates & Invoices, Tax & Time zone, Company profile, `back-header`). The QA files are left to QA.

**Layouts** (the developer asked to update them): the 30 layouts of the screens below More and Customers get the built header.
- `layouts/estimates-list/` (8, all but `more_work_360`, the More tab itself): the HTML sources in `docs/design/epic4/story13/estimates-tab/project/` are changed ("‹ More" and the bell on row 1, "Estimates & Invoices" centred on row 2, as the header measures it at 360 px) and rendered again at 360 px, full page, with headless Edge. Measured on the PNG: 16, 14 and 16 px above, between and below at normal text.
- `layouts/my-items/` (18) and `account_360`: "‹ More", the title centred and the bell on one row (it fits). `layouts/archive/archived_card_360`: "‹ Archived" and the bell on row 1, "Linda Carter" centred on row 2, so the layout is about 15 px (29 at its 2×) taller. `archive_button_360` and `archive_confirm_360` (the card under the Edit customer sheet): "‹ Customers" and Edit on row 1 and the name on row 2, which the sheet covers in part. These PNGs have no HTML source: a strip of the new header, rendered from a page with the header's own styles and wrap rule at the PNG's width and scale (390 px for Account, 2× for the archive ones), replaces the old header; under a scrim the strip is darkened to match (a per-channel line through the old header's background and ink); the rest of each PNG is kept as it was.

**Not touched:** the screens that give their own back (the Job screen, the Estimate and Invoice screens, the document form, Tax & Time zone from the form), the tab screens (no back), `back-header` in `shared/ui/` (the Choose customer panel).

## 2. Data flow
Nothing changes in the data. Only the header's back changes.

1. The Provider opens a screen below a tab, for example More › My Items (`/more/my-items`).
2. The header reads the route chain: the tab route is `more`, with `data.tab.label` "More".
3. The screen gives no back, so the header shows "‹ More" (named "Back to More"), blue, with the title "My Items" centred and the bell on the right; or, when "‹ More" doesn't fit beside the centred title, "‹ More" on row 1 and the title centred on row 2.
4. A tap goes back in the history to More, or opens `/more` when the app was opened right on this screen, as ← did.

## 3. Alternatives

### A. Where "‹ More" comes from

#### Option A1: the header makes the worded back from the tab, for every screen below a tab
- **Pros:**
  - One place: every screen below a tab gets the same back with no code of its own, also a screen added later.
  - The icon-only ← goes, so there is one back look in the app, as the developer asked.
  - The label is the tab's own label, already in the routes.
- **Cons:**
  - The two Customers screens change too ("‹ Customers"), which the bug doesn't name.

#### Option A2: each More screen calls `setBack({ label: 'More', url: '/more' })`
- **Cons:**
  - The same call in five screens, and the icon-only ← stays for the Customers screens and for any new screen, so the looks stay mixed.

#### Option A3: the header makes "‹ More" for the More tab only
- **Cons:**
  - A rule for one tab; the Customers screens keep the old look.

### B. Where the title goes

#### Option B1: centred, as with every worded back
- **Pros:**
  - The same header as the other worded-back screens, and the BUG-018 wrap rule applies as it is.

#### Option B2: on the left, next to "‹ More"
- **Cons:**
  - A second look for a worded back.

## 4. Chosen approach and why
1. **A1.**  
   **Reason:** The developer wants every back to look the same. Making the back from the tab in the header gives that to every screen below a tab, with no code in the screens, and removes the second look.

2. **B1.**  
   **Reason:** The worded back always comes with a centred title; the header then measures and wraps as for BUG-018.

3. **The tab's back goes back through the history, and the card opened from Archived customers says "‹ Archived".** The developer's decision after the review, which found "‹ Customers" on such a card going back to Archived customers. The other way, `alwaysUrl` (always open the tab, as "‹ Jobs"), was not chosen: going back keeps the list's search and scroll, and the word now names where it goes.

## 5. Risks and impact
1. **The Customers screens change:** the Customer card shows "‹ Customers" (or "‹ Archived", opened from that list), the customer's name centred and Edit on the right; a name that doesn't fit beside them moves to its own row (BUG-018). Archived customers shows "‹ Customers" and its title.
2. **Spec churn:** about eight specs find the back as `button.back` or by the name "Back"; they now look for "Back to More" or "Back to Customers". Only the finder changes, not what is checked.
3. **Back behaviour:** the worded back goes back through the history as ← did. New for these screens: it keeps the app unstable until the navigation ends (`PendingTasks`), as the other worded backs always did. A screen's own back keeps its behaviour.
4. **Accessibility:** the name changes from "Back" to "Back to More", which says where it leads. The tap target stays 48 px.
5. **Layouts:** the 30 layouts are updated (section 1, Layouts). Only the Estimates & Invoices ones have an HTML source; the other 22 had only their header replaced in the PNG, so a later change to those screens still needs a source drawn first. Company profile and Tax & Time zone opened from More have no layout.
6. **A word that may not match the history:** a card opened from another card (the form's "Open existing customer") says "‹ Customers" and goes back to the card before; a More screen reached in another way says "‹ More" and goes back to where it came from. Only the archived list passes its own word for now.

## 6. Technologies
- Angular – 22.2.4 (router data, signals).
- Vitest – 5.0.5 with jsdom 30.1.3.

## 7. Questions for the BA/QA intern
- **Requirements:** Story 1.6 names "‹ More". "‹ Customers" on the Customer card and Archived customers, and "‹ Archived" on a card opened from Archived customers, are the developer's decision (one back look everywhere); the BA should know.
- **Testing:** TC-4.13-01 and the Story 1.6 cases: "‹ More" on all five More screens, a tap back to More, and opened right from the URL, a tap to `/more`.

## 8. Estimate
2 hours, and about 1.5 more for the 30 layouts.

- the tab label in the header state and the worded back from the tab; the icon-only ← removed - 0.5;
- `screen-header.spec.ts` and the other specs' finders - 0.7;
- `.claude/rules/client.md` - 0.1;
- the check in the browser: the five More screens, the two Customers screens, Tax & Time zone from the Estimate, at 360 px and 200% text - 0.4;
- `npm run check` - 0.3.
