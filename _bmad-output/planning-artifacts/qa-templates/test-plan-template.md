# Test plan: [product name] [version / release]

**Owner:** [QA name] · **Date:** [YYYY-MM-DD] · **Status:** Draft / Agreed / Signed off


## 1. What we test and what we don't

| In scope | Out of scope (this release) |
|---|---|
| [e.g. #1 estimate builder, #2 revisions, #3 send by text and approve, #4 estimate → invoice, #5 payment link, #6 history] | [e.g. #8 schedule, accounting integration, native app] |

## 2. Top risks and how we cover them

| Risk (business impact) | How we test it |
|---|---|
| [e.g. wrong total, or customer charged twice] | [calculation tests; payment provider's test cards; duplicate-tap test] |
| [e.g. the accepted version is not recorded, so there's no proof of "what we agreed"] | [audit-trail checks on every status change] |
| [e.g. the customer can't open the link on their phone] | [browser matrix, including browsers opened from a text message] |
| [e.g. no signal on site] | [slow-network and offline tests] |

## 3. Approach

| Level | What | Who |
|---|---|---|
| Functional | Test cases per feature and business rule | QA |
| End-to-end | The main scenario: estimate → counter-offer → revision → accept → invoice → paid | QA |
| Device and browser | The matrix in section 4 | QA |
| Usability | A new operator sends a first estimate in ≤ [5] minutes with no help | QA + pilot operators |
| Acceptance (UAT) | [3–5] pilot operators use it on real jobs for [1–2] weeks | Client + pilot operators |


## 4. Environments, devices and test data

- **Environment:** [test URL] · build/version: [x] · payment provider in test mode: [yes]
- **Operator devices:** [e.g. iPhone iOS xx, Android xx (Samsung), laptop with Chrome]
- **Customer browsers:** [e.g. Safari on iOS, Chrome and Samsung Internet on Android, the browser that opens from a text message, Chrome and Edge on desktop]
- **Networks:** Wi-Fi · mobile data · weak signal · offline (if in scope)
- **Test data:** [sample operators per trade, sample customers, test cards and bank accounts]

## 5. Entry and exit criteria

- **Start testing when:** the build is deployed to test, the main flow works end to end, and test data is loaded.
- **Ready to launch when:**
  - [ ] All ⭐ priority test cases pass on every device in section 4
  - [ ] No open Critical bugs; open Major bugs reviewed and accepted by the client
  - [ ] UAT: [all] pilot operators completed at least one real job from estimate to paid

## 6. Schedule and roles

| What | When | Who |
|---|---|---|
| Test cases ready | [date] | [QA] |
| Test execution | [dates] | [QA] |
| UAT | [dates] | [client, pilot operators] |
| Bug triage | [e.g. twice a week] | [QA, developer, BA] |

