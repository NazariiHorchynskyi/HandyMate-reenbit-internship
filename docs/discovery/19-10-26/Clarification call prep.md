---
title: 'Clarification call prep: solo service provider app'
type: 'clarification-questions'
status: draft
created: '2026-10-19'
---

# Clarification call prep: solo service provider app

**Goal of the call:** agree the scope of the first version, and understand the business rules and quality expectations we will test against.

**Notes for us:**
- ⭐ marks a must-ask question.
- **Open** questions let the client describe things in their own words. **Validate** questions confirm or reject one of our assumptions.
- The **Feeds** column is for us only. It shows what each answer gives testing.

## A. The problem and the goal

| # | Question | Type | Feeds |
|---|---|---|---|
| A1 ⭐ | Could you describe, in your own words, the main problem this app should solve for a solo operator? | Open | Top acceptance criterion |
| A2 ⭐ | Looking a year ahead, what result would make you feel the product is a success? | Open | Success metrics for the pilot |
| A3 | Would you be happy for your pool-cleaner story to be the main scenario we design and test around? (He quoted $180, you offered $150, he agreed and sent a payment link.) | Validate | Main end-to-end test |

## B. The people who will use it

| # | Question | Type | Feeds |
|---|---|---|---|
| B1 ⭐ | Could you tell us where operators usually are when they prepare an estimate: on site, in the van, or at home? | Open | Device and network conditions |
| B2 | Would you prefer to launch for all the trades you mentioned, or start with one or two? | Validate | Scope, test data |
| B3 | Do you think some of your former technicians would be willing to try early versions and share their feedback? | Validate | Pilot and acceptance-test group |

## C. Estimates and agreement

| # | Question | Type | Feeds |
|---|---|---|---|
| C1 ⭐ | What information would you expect every estimate to include? For example: logo, licence number, parts, labour, tax. | Open | Required fields |
| C2 ⭐ | When a customer would like a lower price, should they be able to propose one in the app, or only ask the operator for changes? | Validate | Counter-offer flow |
| C3 ⭐ | What would you consider proof that both sides agreed: the customer tapping "Accept", or a signature? | Validate | Acceptance rules, audit trail |
| C4 | If extra work is found after the customer has agreed, should they approve the updated estimate again? | Validate | Status changes after acceptance |

## D. Payments

| # | Question | Type | Feeds |
|---|---|---|---|
| D1 ⭐ | Could you tell us how operators usually get paid today, and which payment methods the app must support from day one? | Open | Payment-method test matrix |
| D2 | Who would you expect to cover the card fee: the operator or the customer? | Validate | Fee calculations |

## E. Scope of the first version

| # | Question | Type | Feeds |
|---|---|---|---|
| E1 ⭐ | You mentioned wanting to check what you paid for in March. Should that history be available to the operator, the customer, or both? | Validate | History and access rights |
| E2 ⭐ | Which of these would you like in the first version, and which could wait: job photos, a daily schedule, a connection to accounting software? | Validate | Scope decisions |

## F. Platform and devices

| # | Question | Type | Feeds |
|---|---|---|---|
| F1 ⭐ | When you mentioned a "web app", did you mean something that opens in the phone's browser, or an app downloaded from the App Store or Google Play? | Validate | Web vs mobile test approach |
| F2 ⭐ | Do you know which phones operators mostly use (iPhone or Android), and roughly how old they are? | Open | Device and operating-system matrix |
| F3 | Would operators need to prepare estimates without mobile signal and send them later? | Validate | Offline tests |

## G. Business model and launch

| # | Question | Type | Feeds |
|---|---|---|---|
| G1 ⭐ | How would you like the product to earn money: a monthly fee, a small share of each payment, or both? | Open | Plan rules and limits |
| G2 | Would you like the product to carry your company's name, or to have its own brand? | Validate | Branding |
| G3 ⭐ | Do you have a target launch date, and who will decide that the first version is ready? | Validate | Test schedule, acceptance sign-off |

## Closing question

| # | Question | Type | Feeds |
|---|---|---|---|
| Z1 ⭐ | If the first version could do only three things really well, which three would you choose? | Open | Must-pass tests before launch |

---

## Follow-up: send in writing after the call

Thank you for your time on the call. To help us plan the details, could you please let us know:

1. Should tax be added to estimates, and do operators offer discounts?
2. How long should an estimate stay valid?
3. Is there anything an invoice must include, such as a number format, due date, licence number or tax ID?
4. Do operators take deposits or split payments?
5. What should happen if a payment fails, or a customer asks for a refund?
6. How long should records be kept, and would operators need to export them for an accountant?
7. Which country, state and languages should we launch with?
8. Will operators also use a laptop or tablet, and should we cater for users with poor eyesight or other disabilities?

