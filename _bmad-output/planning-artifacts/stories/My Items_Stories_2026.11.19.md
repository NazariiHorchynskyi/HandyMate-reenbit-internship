> Approved by the client on 2026-11-19. Approved PDF: [My Items_2026.11.19.pdf](../My%20Items_2026.11.19.pdf).

# Story 2.4 — My Items

## User Story

As a Provider, I want to manage a list of my services, materials and parts with their unit prices and tax statuses, so that I don't have to re-enter item details every time I create an Estimate or Invoice.

## 1. Functional Requirements

### FR16. Manage My Items

The Provider can create, view, edit and delete items in My Items.

Each item contains:
- Item name
- Unit price
- Type (Service / Material)
- Tax status (Taxable / Not taxable)

General rules:
- Each Provider has one My Items catalog.
- The catalog is empty by default; catalog items are not preloaded.
- The Provider creates and manages their own items.
- Editing or deleting a catalog item does not affect existing Line items in Estimates or Invoices.
- Item names don't have to be unique: the catalog can contain several items with the same name.

## 2. My Items Screen

The Provider opens My Items from More → My Items. My Items is shown in the More menu under Settings.

### 2.1. Items List

The My Items screen displays a list of the Provider's catalog items and an **Add new item** button.

Each item row displays:
- On the left, a round Type badge: **S** for Service, **M** for Material
- Item name
- Unit price
- Tax status
- A three-dot button (⋮) on the right, which opens the item menu (2.4)

The whole row can be tapped: a tap on the row opens the item in the Edit item form (section 4). The row is highlighted while the Provider presses it, so that it is clear the row can be tapped.

Items are sorted alphabetically (A–Z) by Item name; sorting is case-insensitive. Names that start with a digit or a symbol (for example "3/4" pipe" or "#2 filter") are listed after Z, at the end of the list.

### 2.2. Search

A Search field is displayed at the top of the screen, above the items list.

Search behavior:
- Search is performed by Item name.
- Partial matches are supported.
- Search is case-insensitive.
- Multiple words can match the item name in any order.
- Search results update dynamically as the Provider types.
- Search starts from the first character: results are shown as soon as the Provider types the first character. This rule is the same for search everywhere in the app.

If no items match the search query, the system displays: "No items found."
- The Add new item button stays available.
- When the Provider clears the Search field, the full list is shown again.

### 2.3. Empty State

When the catalog is empty, the following message is displayed:

"No items yet. Add your first item."

### 2.4. Item Menu

A tap on the three-dot button of a row opens a menu for this item as a bottom sheet:
- The item name is shown at the top of the menu.
- **Edit** (filled blue, white text) opens the Edit item form (section 4).
- **Delete item** (white background, red text and red border) deletes the item after confirmation (section 5).

The menu has no other buttons. The Provider closes it without changes by tapping outside it or swiping it down.

## 3. Add New Item Form

The Provider opens the form by tapping **Add new item** on the My Items screen.

### 3.1. Field Requirements

**Item name**

| Property | Requirement |
|---|---|
| Required | Yes |
| Data type | Text |
| Default value | Empty |
| Maximum length | 100 characters |
| Allowed characters | Any |
| Lines | Single line; Enter doesn't start a new line |
| Leading/trailing spaces | Automatically trimmed |
| Empty value | Not allowed |
| Helper text | "The name of your service or material." Shown under the field in the Add new item form only |

Validation:
- Empty or spaces-only values are not allowed.

**Unit price**

| Property | Requirement |
|---|---|
| Required | Yes |
| Data type | Decimal number |
| Default value | Empty |
| Currency | USD ($) |
| Minimum value | 0 |
| Maximum value | 999,999.99 |
| Decimal places | Up to 2 |
| Negative values | Not allowed |
| Input keypad | Decimal keypad |
| Currency prefix | $ |
| Helper text | "The price your customer pays." Shown under the field in the Add new item form only. In the Edit item form, the hint about changes is shown instead (section 4) |

Input:
- The field accepts digits and one decimal point only.
- A keystroke that would make the value invalid (a letter, a minus sign, a third decimal place, or a value above 999,999.99) is ignored, so no error message is needed.
- Zero is allowed.
- An empty value is not allowed.

Number formatting:
- Amounts are always displayed with 2 decimal places and a thousands separator: $1,234.56 (NFR6, UX-DR4).
- While the Provider types, the thousands separator is added automatically (1234.5 is shown as 1,234.5); when the Provider leaves the field, the value is completed to 2 decimal places (1,234.50).

Examples:
- 80 → $80.00
- 80.5 → $80.50
- 80.25 → $80.25
- 0 → $0.00
- 1234.5 → $1,234.50

**Tax status**

| Property | Requirement |
|---|---|
| Required | Yes |
| Data type | Single selection |
| Input type | Radio buttons |
| Options | Taxable / Not taxable |
| Default value | None |

The Provider must explicitly select one of the two options before saving.

**Type**

| Property | Requirement |
|---|---|
| Required | Yes |
| Data type | Single selection |
| Input type | Radio buttons |
| Options | Service / Material |
| Default value | None |
| Position in the form | Between Unit price and Tax status |
| Shown in the list | Round badge on the left of the row: S for Service, M for Material |

The Provider must explicitly select one of the two options before saving.

<p align="center"><img src="My%20Items_Mockups_2026.11.19/s-add.png" width="220" alt=""></p>

*Screen 1: the Add new item form, filled in by the Provider. Type (Service / Material) is between Unit price and Tax status.*

### 3.2. Save Behavior

- The Save button is always active.
- When the Provider taps Save and a field is empty or invalid, the item is not saved; an error is shown in words under each invalid field, and focus moves to the first field with an error.
- When all fields are valid, the item is saved to My Items.
- After successful saving, the form closes and the Provider remains on the My Items screen.
- The newly created item appears in the list in its alphabetical position.
- No success notification is displayed.

## 4. Edit Item

The Provider can edit an existing item in two ways: by tapping its row in the list, or by tapping **Edit** in the item menu (2.4).
- The Edit item form opens with the current Item name, Unit price, Type and Tax status pre-filled.
- The Provider can edit any of these fields.
- Under the Unit price field, a grey hint is shown: "Changes in My Items are not transferred to estimates and invoices already created."
- The same field rules and save behavior apply as when creating an item (3.1, 3.2).
- Saving updates the selected catalog item.
- After successful saving, the form closes and the Provider remains on the My Items screen.
- The updated item appears in the list in its alphabetical position.
- No success notification is displayed.

<p align="center"><img src="My%20Items_Mockups_2026.11.19/st-kebab.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/s-menu.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/s-edit.png" width="220" alt=""></p>

*Screens 2–4, editing with the three-dot button: 2) tap the three-dot button on the item; 3) the menu opens, tap Edit; 4) the Edit item form opens with the current values, ready to change; change them and tap Save.*

<p align="center"><img src="My%20Items_Mockups_2026.11.19/st-row.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/s-edit.png" width="220" alt=""></p>

*Screens 5–6, editing by tapping the row: 5) tap the item row (it is highlighted); 6) the same Edit item form opens; change the values and tap Save.*

## 5. Delete Item

The Provider can delete an item in two places:
- **Delete item** in the item menu (2.4).
- **Delete item** at the bottom of the Edit item form (white background, red text and red border).

In both cases:
- A confirmation dialog is displayed before deletion, for example "Delete AC repair?" with the line "Documents already created keep this line."
- The dialog has two buttons: **Keep item** (filled blue, white text) and **Delete** (white background, red text and red border).
- If the Provider taps Delete, the item is deleted from My Items and the Provider returns to the My Items screen.
- If the Provider taps Keep item, the item remains unchanged.
- No success notification is displayed.

**Items already used in documents.** When an item is deleted from My Items:
- Estimates and Invoices that already have this item keep the Line item with the same name, price and tax status. This applies to all documents already created.
- The item disappears from the My Items list and from the Item picker, so it can't be added to new documents.
- Example: "AC repair, $150.00" is on Estimate E-0007. The Provider deletes "AC repair" from My Items. E-0007 still shows "AC repair, $150.00".
- Editing an item works the same way: documents already created keep the old name, price and tax status.

<p align="center"><img src="My%20Items_Mockups_2026.11.19/d-kebab.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/s-menu.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/s-confirm.png" width="220" alt=""></p>

*Screens 7–9, deleting right from the list: 7) tap the three-dot button on the item; 8) the menu opens, tap Delete item; 9) confirm: Keep item or Delete.*

<p align="center"><img src="My%20Items_Mockups_2026.11.19/d-row.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/s-edit.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/d-confirm-form.png" width="220" alt=""></p>

*Screens 10–12, deleting from the Edit item form: 10) open the item (tap the row, or the three-dot button and Edit); 11) tap Delete item at the bottom of the form; 12) confirm: Keep item or Delete.*

## 6. Unsaved Changes

If the Provider attempts to close the Add new item or Edit item form after making changes without saving, a short dialog "Discard changes?" is shown with two buttons:
- **Discard** — close the form and lose the changes.
- **Keep editing** — return to the form.

If no changes have been made, the form closes without confirmation.

## 7. Save Errors and Data Access

- If saving fails, what the Provider typed stays on screen with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** (NFR16).
- If the item was changed on another device since the Provider opened it, saving is refused with "This was changed on another device. Reload to see the latest." and **Reload** (NFR21).
- Each catalog item belongs to one Provider. A request for another Provider's catalog item returns not-found (NFR8).

# Story 2.5 — Item Picker

## User Story

As a Provider, I want to select an existing item from My Items or add a new item while creating or editing an Estimate or Invoice, so that I can quickly add services, materials and parts to my documents.

## 1. Functional Requirements

### FR17. Select or Add an Item

While adding a Line item to an Estimate or Invoice (new or being edited), the Provider can:
- Search for and select one or several existing items from My Items at once.
- Enter a new item manually.
- Optionally save a manually entered item to My Items.

## 2. Item Picker Layout

The Item picker contains:
- Search field at the top.
- My Items list below the Search field.
- One button at the bottom: **Add new item** while no item is selected, or **Add N items** while at least one item is selected (section 2.1).

The My Items list is sorted and its rows look the same as on the My Items screen (Story 2.4, 2.1), but without the three-dot button. Instead, each row has a round selection mark on the right, so it is clear that the row can be tapped. When the Search field is empty, all items are shown.

### 2.1. Selecting Items

- A tap on a row selects the item: the row turns light blue with a blue border, and the round mark shows a check mark.
- Another tap on a selected row unselects it.
- The Provider can select several items at once.
- The selection is kept while the Provider searches: items selected before a new search stay selected, even when they are not shown in the current results.
- While at least one item is selected, the button at the bottom is **Add N items** (filled blue), where N is the number of selected items, for example "Add 1 item", "Add 3 items". Add new item is not shown.
- While no item is selected, the button at the bottom is **Add new item** (outlined). If the Provider unselects all items, Add new item is shown again.
- A tap on Add N items adds all selected items to the Estimate or Invoice (section 6).

<p align="center"><img src="My%20Items_Mockups_2026.11.19/p1.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/p2.png" width="220" alt=""></p>

*Screen 13: the Item picker, nothing selected: only Add new item. Screen 14: two items selected: only Add 2 items.*

<p align="center"><img src="My%20Items_Mockups_2026.11.19/p3.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/p4.png" width="220" alt=""></p>

*Screen 15: a new search; earlier selected items stay selected, so the button says Add 3 items. Screen 16: the selected items are added to the Estimate, each as a new Line item with its S / M badge, name, price and tax status.*

## 3. Search

Search behavior:
- Search is performed by Item name.
- Partial matches are supported.
- Search is case-insensitive.
- Multiple words can match the item name in any order.
- Search results update dynamically as the Provider types.
- Search starts from the first character: results are shown as soon as the Provider types the first character. This rule is the same for search everywhere in the app.

If no matching items are found, the system displays: "No items found."

If My Items is empty, the Item picker displays the same message as the My Items screen: "No items yet. Add your first item." (Story 2.4, 2.3).

While no item is selected, the Add new item button is shown, whether the Search field is empty or not and whether matching items are found or not.

## 4. Add a New Item

The Provider can tap Add new item whenever no item is selected, including when My Items is empty or when similar items are found. To add selected items and a new item, the Provider first taps Add N items, then opens the Item picker again from the Estimate or Invoice and taps Add new item.

The system opens an empty form with the following fields:

**Item name**
- Empty; entered by the Provider.
- The same field rules as in My Items apply (Story 2.4, 3.1).
- Helper text under the field: "The name of your service or material."

**Unit price**
- Entered by the Provider.
- The same field rules as in My Items apply (Story 2.4, 3.1).
- Helper text under the field: "The price your customer pays."

**Type**
- The Provider must select Service or Material.
- No option is selected by default.

**Tax status**
- The Provider must select Taxable or Not taxable.
- No option is selected by default.

**Save to My Items**
- A checkbox is displayed.
- Checked by default.
- The Provider can uncheck it.

The same save behavior as in My Items applies (Story 2.4, 3.2): when a field is empty or invalid, the item is not saved, an error is shown in words under each invalid field, and focus moves to the first field with an error.

The Unsaved Changes rule from Story 2.4 (section 6) applies to this form too.

<p align="center"><img src="My%20Items_Mockups_2026.11.19/s-newitem.png" width="220" alt=""></p>

*Screen 17: adding a new item from an Estimate; Save to My Items is ticked by default.*

## 5. Save Behavior for a New Item

If Save to My Items is checked:
- The new item is saved to My Items.
- The item is also added to the current Estimate or Invoice as a Line item.
- The item stays in My Items even if the Provider later removes this Line item or deletes the Estimate or Invoice.

If Save to My Items is unchecked:
- The item is added only to the current Estimate or Invoice as a Line item.
- The item is not saved to My Items.

The Save Errors rules from Story 2.4 (section 7) apply when the new item is saved to My Items.

## 6. Return to the Estimate or Invoice

When the Provider taps Add N items, or successfully adds a new item:
- The Item picker closes and the Provider returns to the Estimate or Invoice.
- Each item appears in it as a separate new Line item with its Item name, Unit price, Type and Tax status. The Line item shows the same round Type badge on the left as in My Items: S for Service, M for Material. Selected items are added in the order they were selected.
- An item that is already in the Estimate or Invoice can be selected again; it is added as another Line item.

## 7. Close Item Picker

- The Provider can close the Item picker (✕) without adding anything, even if some items are selected.
- The system returns the Provider to the Estimate or Invoice.
- No changes are made to the Estimate or Invoice, and the selection is not kept.

## 8. Additional Business Rules

- Catalog items and Line items are independent: changes to one do not automatically change the other.

## 9. Out of Scope

- Preloaded catalog items.
- Multiple catalogs per Provider.
- Managing parts purchase costs in My Items (managed through Expenses, FR57).
- Editing catalog items directly in the Item picker or opening My Items from it; My Items is managed from More → My Items.

# Note for Estimates and Invoices (Epics 4 and 5)

To be done in the Estimates and Invoices sections: when the Provider changes a Line item in an Estimate or Invoice, a grey hint is shown under its price:
- In an Estimate: "Changes in this estimate are not transferred to My Items."
- In an Invoice: "Changes in this invoice are not transferred to My Items."

In the Add new item form opened from an Estimate or Invoice (Item picker), grey helper texts are shown under the fields, the same as in My Items:
- Under Item name: "The name of your service or material."
- Under Unit price: "The price your customer pays."

Line items in Estimates and Invoices show the same round Type badge on the left as in My Items: S for Service, M for Material (see Screen 16).

**Recommendation: how Line items should look in an Estimate (and Invoice).** Each Line item looks like a row in My Items, so the Provider sees the same thing everywhere:
- On the left: the round Type badge, S for Service or M for Material.
- Item name in bold, the price below it.
- On the right: the tax status chip, Taxable or Not taxable.

<p align="center"><img src="My%20Items_Mockups_2026.11.19/p2.png" width="220" alt=""> <img src="My%20Items_Mockups_2026.11.19/p4.png" width="220" alt=""></p>

*Recommended look. Left: the Item picker; the rows show the S / M badge, as in My Items. Right: the same items in the Estimate, with the same S / M badge on the left.*
