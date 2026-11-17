# Design Note: 2.2-T1. Design the Customer list and search (P-09)
**Task:** 2.2-T1 Design the Customer list and search (P-09) (parent: Story 2.2; blocks 2.2-T2)  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-17

## 1. What this touches
**Design only.** No code, API or database was changed; the result is this note and seven layouts in `layouts/customers/`: `customers_list_360.png`, `customers_list_search_360.png`, `customers_list_no_findings_360.png`, `customers_list_emty_360.png`, `customers_list_loading_360.png`, `customers_list_error_360.png` and `customers_list_archived_360.png`.

In scope: the Customers tab (P-09) with the list, search, counter, and its empty, no-match, loading and error states. The **Archived** link and the "Archived customers" screen are drawn here so the tab is designed once, but they are built with archive (2.3-T2, D6). Not in scope: the card and the form (2.1), the Customer picker in the editors (it reuses this list later).

Sources: the deck "Next Week: Customers" (slide 7), Story 2.2 in `epics.md`, EXPERIENCE.md P-09, PRD FR-12. **Agreed with the client on 12 Nov:** the list and search as presented (D7) and archive instead of delete (D6).

## 2. Data flow
**The tab:** search field ("Name or phone"), counter ("9 customers", "2 customers found") with **Archived (n)**, the rows, sticky **New customer**. A row (64 px) shows the name and the first phone, else the first Address, and opens the card. Sorted A–Z.

**Search** filters as you type: part of the name (ignoring case and accents), or digits anywhere in any phone; a matching second phone is shown in the row. **No match:** "No one called 'Greg'." with **+ Add 'Greg' as a new customer** (opens the form with Name filled in). Back from the card keeps the search and the scroll.

**States:** empty "No customers yet. Add your first customer." (no search); skeleton after 300 ms; error banner "Couldn't load. Check your signal and try again." with **Try again** and **Refresh**. **Archived customers** (2.3-T2): own search and **Restore** on each row; archived customers never appear in the main list.

**Server (2.2-T2):** `GET /api/customers` returns the Provider's active Customers as `{ id, name, phones[], firstAddress }`, sorted by name, without email or private notes (FR-13); index `(ProviderId, Name)`.

## 3. Alternatives
1. **Where search runs:** *load all summaries once and filter on the phone (chosen)*: instant as you type and keeps working on a weak signal; a sole trader has hundreds of customers, about 100 bytes each. *A server query per keystroke* (planned in the 2.1-T2 note as `LIKE '%…%'`): fresh results, but a request per letter outdoors, flicker and races. Server search can be added if lists grow past a few thousand.
2. **Meta line:** *phone, else Address (chosen)*, as the client agreed (slide 7); email is not useful on site.
3. **No match:** *a heading plus a button (chosen, layout)* instead of one question sentence ("Add 'Lin' as a new customer?" in `epics.md`): the button is a clear 48 px target.
4. **Archived:** *a link to a separate screen (chosen)* rather than an Active / Archived switch on the tab (slide 9): the main list stays simple, and archived rows get their own action, **Restore**.

## 4. Chosen approach and why
One list that is fast to scan and search with a thumb: big rows, the phone under the name, search that needs no network after the first load, and every empty result offering the next step (**New customer** or **Add 'Greg'**).

## 5. Risks and impact
1. **Labels on phones.** The search layout shows "Work (555) 010-2234", but phones have no label in the 2.1 data model; only Addresses do. Until answered, the row shows the phone without a label.
3. **Stale list.** A customer added on another device appears only after **Refresh**, reopening the tab, or a reload. Pull-to-refresh is not planned.
4. **Large lists.** Filtering in the browser is fine for hundreds of rows; above about 2,000 the list needs paging or server search (see 3.1).
5. **Archive timing.** D6 says archive comes with Invoices, while 2.3-T2 plans `ArchivedAt` now. Until archive is built, the **Archived** link is hidden.

## 6. Technologies
Nothing.

## 7. Questions for the BA/QA intern
4. Error state: is **Refresh** next to **Try again** needed, or is one control enough (the AC asks for "a visible refresh control")?
5. All customers archived: keep the **Archived** link in the empty state?

## 8. Estimate
About **1 hour**: the layouts 1 h.
