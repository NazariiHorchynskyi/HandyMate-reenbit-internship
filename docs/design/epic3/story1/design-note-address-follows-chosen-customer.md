# Design Note: BUG-008. New Job form: the Address doesn't follow the chosen Customer
**Task:** [BUG-008 New Job form: the Address doesn't follow the chosen Customer](https://github.com/Reenbit/camp-2026-mmartsinko/issues/346) (Story 3.1: "Add Job and New Job Form")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-01

## 1. What this touches
**Client only** (`src/client`), the New job sheet. The code follows the old rule (BA decision, 24 Nov 2026): only the first Customer fills an **empty** Address, and changing the Customer keeps the Address. The rule changed: **each time a Customer is chosen, the Address is replaced with that Customer's first Address, or cleared when the Customer has none; an Address typed by hand before that is replaced too; nothing else in the form changes.**
- `features/jobs/new-job-page/new-job-page.ts`: `onChosen()` and the `addressFilled` flag, which goes away; the class comment that describes the old rule.
- `features/jobs/new-job-page/new-job-page.spec.ts`: the tests in `describe('Address')` that check the old rule are rewritten for the new one.
- Not touched: the server (it saves the Address it is sent), Choose customer (its `chosen` already carries the Customer's Addresses, also for a Customer created with New customer), the other parts of the form.

## 2. Data flow
1. **Choose.** The Provider taps the Customer row, and Choose customer opens in place of the sheet. They pick a Customer from the list, or create one with New customer; `chosen` brings back the Customer with its Addresses.
2. **Apply the rule.** `onChosen()` sets the Customer and clears the Customer's server error, as today. If the chosen Customer is a different one from the Customer already in the form (or there was none), the Address field is set to the Customer's first Address, or to `''` when it has none, whatever the field held, typed by hand or filled before. Choosing the Customer that is already in the form keeps an Address that is there and fills an empty one (see 3 and 7).
3. **Form comes back.** The sheet is drawn again with the new Customer and Address; Job description and Visits keep their values, and the focus goes back to the Customer row. Because the Address value changes, an Address server error from an earlier Save goes with it (Signal Forms drops it on a new value).
4. **Save.** Unchanged: the Address in the field is sent, trimmed, and an empty one is left out of the request.

## 3. Alternatives

### How the Address follows the Customer

#### Option A: Set the Address in `onChosen()` and drop the `addressFilled` flag
- **Pros:**
  - One place, a few lines; the change happens at the moment the Provider chooses, which is exactly what the rule says.
  - The Provider can still edit the Address by hand after choosing, with nothing overwriting it later.
- **Cons:**
  - None worth noting.

#### Option B: Derive the Address from the Customer (`linkedSignal` for the form model, or an `effect`)
- **Pros:**
  - Declarative: the Address is "linked" to the Customer.
- **Cons:**
  - The model is shared by two fields (Address and Job description), so linking it to the Customer would also need care not to touch the description.
  - An `effect` that copies one signal into another goes against the client rules.
  - More moving parts for a one-event rule.

### Choosing the same Customer again

#### Option A: Same Customer: keep the Address as it is (fill it only when it is empty)
- **Pros:**
  - The rule speaks of choosing a Customer "for the first time or to change the Customer"; picking the same one again is neither.
  - A Provider who opens Choose customer just to check, and taps the same name, doesn't lose an Address they edited by hand.
- **Cons:**
  - Needs a comparison of the Customer id; one more test.

#### Option B: Every choice replaces the Address, the same Customer too
- **Pros:**
  - The simplest code: no comparison.
  - Gives a way to "reset" an edited Address to the Customer's one.
- **Cons:**
  - A hand-edited Address is lost silently on an accidental re-pick.

## 4. Chosen approach and why
1. **How the Address follows the Customer: Option A (set it in `onChosen()`, drop `addressFilled`).**  
   **Reason:** the rule is about a single event, choosing a Customer, so the handler of that event is the natural and smallest place for it; it fits the existing code and the client rules (no `effect` copying signals).

2. **Choosing the same Customer again: Option A (keep the Address).**  
   **Reason:** it matches the wording of the rule ("for the first time or to change the Customer") and protects the Provider's hand edits from an accidental tap. The BA is asked to confirm (section 7); switching to Option B is a one-line change.

## 5. Risks and impact
1. **A typed Address is replaced without a warning:** a Provider who types the Address first and then chooses or changes the Customer loses what they typed. This is what the BA decided on 30 Nov 2026, so it is the expected behaviour, not a defect; there is no undo.
2. **Existing tests describe the old rule:** three tests in `describe('Address')` assert that a typed or filled Address is kept; they are rewritten, not deleted, so the coverage of the Address stays the same. The other specs (`new-job-page-visits.spec.ts`, `new-job-page-real-children.spec.ts`) keep the Address across Add visit and are not affected.
3. **Data consistency:** the Job, and later its Estimate and Invoice, take the Address from the field; after the fix a changed Customer no longer brings the previous Customer's Address into the Job. Jobs already saved with a wrong Address are not changed; the Provider can edit them by hand.
4. **Other behaviour of the form:** the Customer server error, "Discard changes?" (`dirty`), the focus on the Customer row and the double-tap guard stay as they are; tests keep checking them.
5. **Security, performance, server, deployment:** no impact; no new request, the server contract and the data are unchanged.

## 6. Technologies
- Angular – 22.2.4 (signals, Signal Forms `@angular/forms/signals`).
- TypeScript – 6.0.3.
- Vitest – 5.0.5, jsdom – 30.1.3.

## 7. Questions for the BA/QA intern
- **Requirements:** When the Provider opens Choose customer and picks the **same** Customer that is already in the form, should a hand-edited Address be kept (proposed) or replaced with the Customer's first Address? An empty Address is filled in either case.
- **Acceptance criteria:** None beyond that; the rest is covered by Story 3.1 and the steps of BUG-008.
- **Testing:** The bug report did not check an Address typed by hand before the first Customer is chosen; after the fix it is replaced too, and the manual checks will include it.
- **Future considerations:** None.

## 8. Estimate
2 hours.

- `onChosen()` and the class comment in `new-job-page.ts` – 0.25 h;
- rewrite and add the Address tests (the BUG-008 steps A → none → C, a typed Address replaced and cleared, a filled one replaced on a change, the same Customer again) – 1 h;
- the client checks (`npm run check`) and a manual check on a phone-sized screen – 0.75 h.
