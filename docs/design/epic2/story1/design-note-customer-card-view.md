# Design Note: 2.1-T4. Build the Customer card view
**Task:** [2.1-T4](https://github.com/Reenbit/camp-2026-mmartsinko/issues/118) (Story 2.1: [Create and edit a Customer card](https://github.com/Reenbit/camp-2026-mmartsinko/issues/108))  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-17  
**Status:** built, checked by hand in the browser. On top of 2.1-T2 (endpoints) and 2.1-T3 (form and temporary card) on `feature/2.1-customer-card`. `npm run check` passes (1,423 tests).

What the card shows is in the 2.1-T1 note ("T1", mockup `customer_card_360.png`); the contract is in the 2.1-T2 note; the form and the temporary card are in the 2.1-T3 note ("T3").

## 1. What this touches
**Client only.** `GET /api/customers/{id}` already returns everything the card needs, and the route `/customers/:id` already exists.

- `features/customers/customer-page/` (replaced, same route and class): the temporary card (name and **Edit**) becomes the real read view. The load, the states and the Edit sheet wiring stay as T3 built them.
- `layout/provider-shell/screen-header/` (shared, small change): the header can show a title and one action given by the page, and then has no bell. New `screen-header.service.ts` (two signals, cleared when the page is left).
- `shared/ui/icon/`: three new icons, `phone`, `map-pin`, `lock` (the mockup uses them).
- `customers.routes.ts`: the word "temporary" goes from the card.

Not here: document history (nothing is drawn, not even a heading), the list and the way to the card (2.2-T3), Archive (2.3), any change to the form.

## 2. Data flow
**Load.** `rxResource` calls `getCustomer` for the route id, and the shared `<app-screen-state>` shows the state (as T3 does). The server answers `no-store`, so the card is always fresh.
- `loading`: a skeleton shaped like the card after 300 ms (UX-DR37), nothing before.
- `error`: "Couldn't load. Check your signal and try again." with **Try again**, which reloads.
- `404`: "This customer no longer exists." with **Back to Customers**.

**The header** (as in the T1 mockup): ← Back, the Customer's name as the screen's `h1`, and **Edit** at the right end, with no bell while the card is shown (decision of 17 Nov). The page gives the name and **Edit** to `ScreenHeaderService`; the header shows them instead of the route title and the bell, and the service is cleared when the page is left, so every other screen is unchanged. While a Customer loads (also another one, after a route id change), and on an error or a `404`, the header says "Customer", has no **Edit** and shows the bell again. The browser tab title stays "Customer" (the route title).

**The card** (one column, up to 640 px, a white bordered block each, as in the mockup). Under the header:
1. **Phone** (hidden when none): one row per number, formatted `(555) 201-4417` (`formatPhone`), the whole 64 px row a link `tel:+1…`.
2. **Addresses** (hidden when none): the label above (Home, Rental, Work, or the own text for Other), then the address as plain text with a pin icon. It is not a link: there is no maps link on the card (decision of 17 Nov; the UX document's "opens the phone's maps app" is only an assumption).
3. **Email** as plain text, not a link.
4. **On-site contact** (hidden when empty): the name in bold, the phone as a `tel:` row; either part may be missing.
5. **Notes** (hidden when empty): a lock and "Notes · only you see these", line breaks kept.

All text is interpolated, never HTML. The notes are not put in the title, the URL, an attribute or a log (FR-13).

**Edit.** **Edit** opens the T3 `CustomerForm` unchanged. A save returns the new Customer, and the page does `customer.set(...)`, with no second request. The focus returns to **Edit**, and a route id change closes the sheet (both as in T3).

## 3. Alternatives
1. **Name and Edit.**
   - *In the header, as T1 draws it (chosen).* The header gets an optional title and action from the page and shows no bell there. About 50 lines of code in a shared file; other screens are unchanged. The name becomes the `h1`.
   - *In the page, under the shell's header.* The header keeps "Customer" and the bell, and the name and **Edit** are the first row of the page. No change to the shell, but it differs from the mockup.
   - *A header of its own inside the page.* The shell still draws its header, so there would be two bars, with Back and the `h1` written twice. Not chosen.
2. **Where the data comes from.**
   - *Always `GET /api/customers/{id}` (chosen).* Works the same after a save, a refresh, ← Back or a typed address, and the server's `no-store` keeps it fresh. After a new Customer is saved the card shows a short skeleton.
   - *Pass the saved Customer to the card through the router state.* No second request after a save, but a refresh or a direct link still needs the `GET`, so there are two paths, and the private notes would sit in the browser history state (FR-13).
3. **One component or two.**
   - *One page component (chosen).* The card is read-only, so a separate card component would only pass one object down.
   - *A page that loads and a `CustomerCard` that prints.* Easier to reuse and to test alone; worth doing when 2.2 or Epic 3 show a card elsewhere.

## 4. Chosen approach and why
**1, 2 and 3, as chosen.** The card is the T3 page with the read-only body replaced, so the risky part (the load and the sheet) is already built and tested. **Order:** icons, the header service and the header, the template, the skeleton, the tests, a check at 360 and 1024 px.

## 5. Risks and impact
1. **The shared header changes.** Every signed-in screen uses it. The values must be cleared when the page is left, or the name would stay on the next screen; the existing header tests must pass unchanged.
2. **Long names in the header** must not push Edit out at 360 px; the name wraps inside its own space and Edit keeps its place (checked by eye at 360 px and 200% zoom, with long addresses and notes too).
3. **Shared files:** `icon.ts` and `screen-header.ts` may conflict with parallel work; only new entries are added.
4. **Known and not fixed (review, 17 Nov), for now:** the header is cleared while another Customer loads (and shows the bell); the tab title is "Customer" while the `h1` shows the name; `ScreenHeaderService` is global (one screen uses it, so a clear and a set cannot cross today); `telHref` always adds `+1` (the server stores only 10-digit numbers).

**Tests.** The important places only, as component tests in `customer-page.spec.ts` (T3's Edit cases stay). The icons are not tested on their own.
- Skeleton: none before 300 ms, shown after.
- "Couldn't load" with **Try again**; a `404` with the link back.
- The card shows every block, each phone is a link (an Address is not), an empty block is hidden.
- A name or a note with `<b>` or `<script>` is shown as text.
- Header: with a title and an action it shows them and no bell; without them it is as before (one test in `screen-header.spec.ts`).
- Then `npm run check` and a manual check at 360 and 1024 px.

## 6. Technologies
Nothing new: Angular 22 (`rxResource`, signals), the generated client, the shared `screen-state`, `skeleton` and `icon`, Vitest.

## 7. Questions for the BA/QA intern
1. T1 question 5, still open: Email on the card as plain text or `mailto:`? Plain text is built until answered.

## 8. Estimate
About **3 hours**: icons 0.25 h; the header service and header 1 h; template, styles, skeleton 1 h; tests 0.25 h; browser check and fixes 0.5 h. Similar: 2.1-T3 (4 h, with a sheet, a form and a server part). If it slips, it will be the header on other screens (clearing the values, long names at 360 px), +1 h.
