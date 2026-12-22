# Design Note: BUG-038 to BUG-044. Field rules and error texts that differ from the agreed ones
**Task:** (Story 1.7: "Edit the Company profile"; also Stories 1.2, 1.4, 1.5, 1.8, 1.9, 2.1 and 2.4)
- [BUG-038 The business name accepts any characters](https://github.com/Reenbit/camp-2026-mmartsinko/issues/703)
- [BUG-039 The business name and phone errors have no full stop, and an empty phone list shows a third text](https://github.com/Reenbit/camp-2026-mmartsinko/issues/704)
- [BUG-040 Sign-up outside the US: the screen shows Eastern Time, but the app keeps the phone's time zone](https://github.com/Reenbit/camp-2026-mmartsinko/issues/705)
- [BUG-041 The logo error shows the old text](https://github.com/Reenbit/camp-2026-mmartsinko/issues/706)
- [BUG-042 A password over 128 characters shows its own text](https://github.com/Reenbit/camp-2026-mmartsinko/issues/707)
- [BUG-043 The Customer address doesn't accept : and ;](https://github.com/Reenbit/camp-2026-mmartsinko/issues/708)
- [BUG-044 The item name stops at 100 characters, and Notes show their own "too long" text](https://github.com/Reenbit/camp-2026-mmartsinko/issues/709)

**Author:** Nazarii Horchynskyi  
**Date:** 2026-12-22

## 1. What this touches
Three bugs change a rule (business name, sign-up time zone, addresses). The other four change texts, and one of them also removes a typing limit. There is no database change.

**Business name characters (BUG-038), server and client.**
- Cause: `CompanyProfileValidator`, the guard in `Provider` and `businessNameErrors` check only "not empty" and "up to 30".
- Change: the business name follows the Customer name rule, but with Latin letters only (Nazarii's decision, 22 Dec 2026): Latin letters with or without accents, the digits 0-9, spaces and `. , ' " & / ( ) ! -`, with at least one letter or digit. Cyrillic and other alphabets, emoji, `#` and `@` are refused. The limit of 30 characters stays. Onboarding and Company profile share the validators, so both get it.
- "Latin letters" are `A-Z`, `a-z` and the accented letters from `À` to `ɏ` (U+00C0 to U+024F, without `×` and `÷`). The same range is written on the server and on the client.
- The Customer name itself doesn't change: it still accepts letters of any language.
- The name is also cleaned like the Customer name before the check. Phone keyboards type a curly apostrophe, so without this `Joe’s Plumbing` would be refused; now it is saved as `Joe's Plumbing`. They also turn `--` into a long dash, so `–` and `—` become `-`.
- A name with allowed signs only, such as `-`, gets its own text on the screen: "Add at least one letter or number." The server answers it with the same code as a wrong character.

**Business name and phone texts (BUG-039), client.**
- "Add your business name." and "Add your phone number.", with a full stop. The server's code for an empty phone list gets the second text too, so the third text is gone.
- In the code, Company profile already shows "Add your phone number" when every phone is empty: the form stops it before the server is asked. "Add at least one phone number" can come only from the server.

**Time zone at sign-up (BUG-040), server and client.**
- Cause: `SignUpCommandHandler.ResolveTimeZone` keeps every valid IANA zone.
- Change: sign-up stores one of the 11 US zones, and Eastern for a zone outside the US. `PUT /api/providers/{id}/tax-and-time-zone` finds the zone with the same check: today it refuses `America/Detroit`, now it stores Eastern for it. After onboarding, the Home screen shows "Eastern Time is set by default. Please select the correct Time zone in Settings." in a banner without a button. Tax & Time zone shows the same banner.

**Logo text (BUG-041), client.** "This picture is too big. Please choose a smaller one."

**"Too long" texts (BUG-042, BUG-044), client.** The password, Notes, the item name and the Line item name all show "This is too long. Please shorten it." The item name loses its `maxlength`, so a long name is no longer cut.

**Addresses (BUG-043), server and client.**
- Every address in the app accepts the same signs: `. , ' " & / ( ) ! - # : ;`. The error texts that list the signs change with them.
- Customer address: `:` and `;` are new. The Other label and the Job address use the same rule, so they change too (Story 3.1 gives the Job address the same characters; confirmed by Nazarii, 22 Dec 2026).
- Company profile address: `#`, `:` and `;` are new (Nazarii's decision, 22 Dec 2026; the issue names only the Customer address). Its limit of 100 characters and Latin letters only stay.
- Names don't change. Today the Customer name takes its signs from the Company profile address (`CustomerRules.NamePunctuation`), so the signs are split into two lists in `CompanyProfileRules`: one for names (the business name and the Customer name) and one for addresses, which is the name list plus `# : ;`.

## 2. Data flow
**Saving a business name** (onboarding or Company profile)
1. The Provider types a name and taps Continue or Save.
2. The client cleans it (curly quotes become straight, long dashes become `-`, the ends are trimmed, several spaces become one, an accent joins its letter), then checks that it isn't empty, its length and its characters.
3. A broken rule shows under the field, and nothing is sent.
4. The server cleans and checks the name the same way. A wrong character gives `400` with the new code `profile.business_name_invalid` on `businessName`.
5. The cleaned name is saved.

**Signing up**
1. The client sends the browser's time zone, as today.
2. The server chooses the zone to store:
   - one of the 11 US zones is stored as it is;
   - a zone with the same UTC offsets on 15 January and 15 July as one of the 11 is stored as that one (`America/Detroit` becomes `America/New_York`);
   - anything else, including a missing or unknown zone, is stored as `America/New_York`.
3. The client remembers whether the browser was outside Eastern Time, with the existing `matchTimeZone`. If the server then has Eastern stored, it was only a default. What is stored decides, so a zone that only the client can match shows the message too.
4. After onboarding or Skip for now, Home opens with the info banner at the top of its content, above the greeting. It has no button. Tax & Time zone shows it too. It is there each time one of them opens, and goes away once Tax & Time zone is saved, also on another device when the app comes back to the front, on sign-out or on a page reload.
5. `GET /api/me` returns the stored US zone, so Home, Visits, link dates and notifications all use it.

**Saving Tax & Time zone** (`PUT /api/providers/{id}/tax-and-time-zone`)
1. The client sends the chosen zone, always one of the 11.
2. The server finds the zone with the same check as at sign-up: a listed zone, or the listed zone with the same UTC offsets.
3. The zone found is stored and returned. If nothing matches (`Europe/Kyiv`, missing or unknown), the answer is `400 profile.time_zone_invalid`, as today, and nothing is saved.

**Saving an address** (Customer, Job or Company profile): the flow is the same, but the new signs pass on both sides.

**Saving a long item name, Notes or password:** the whole text stays in the field. On Save the general text shows under it, and nothing is sent.

## 3. Alternatives

### The error code for a wrong character in the business name

#### Option A1: a new code, `profile.business_name_invalid`
- **Pros:**
  - One code per rule and field, like `customer.name_invalid` and `profile.tax_name_invalid`.
  - The text can change without changing the address text.
- **Cons:**
  - `openapi.json` and the generated client change.

#### Option A2: reuse `profile.address_invalid`
- **Pros:**
  - No contract change.
- **Cons:**
  - The code says "address" on a field that isn't one.

### Which letters the business name allows

#### Option H1: the Customer name rule as it is, letters of any language
- **Pros:**
  - One check and one text for every name in the app.
- **Cons:**
  - Cyrillic still reaches Documents, which the issue wants to stop.

#### Option H2: only A-Z, without accents
- **Pros:**
  - Exactly what Story 1.7 says.
- **Cons:**
  - Refuses `José's Tile` and `Peña & Sons`, although such names are common in the US.

#### Option H3: the Customer name rule with Latin letters only, accents included
- **Pros:**
  - Refuses Cyrillic, emoji and `#`, as the issue asks, and accepts accented names.
- **Cons:**
  - The business name needs its own letter check.

### How sign-up chooses the time zone to store

#### Option B1: only the 11 listed zones, Eastern for everything else
- **Pros:**
  - The smallest change: `TimeZoneRules.Find(...) ?? Eastern`.
- **Cons:**
  - Phones in the US also report other names, such as `America/Boise` or `America/Indiana/Indianapolis`. A Provider in Boise would get Eastern Time, two hours off.

#### Option B2: the server also matches by UTC offsets
- **Pros:**
  - Phones in the US get the right zone, whatever name they report.
  - The same rule as `matchTimeZone` on the Tax & Time zone screen, so the screen and the stored value agree.
  - One check for sign-up and `PUT /api/providers/{id}/tax-and-time-zone`, so both match a zone in the same way.
- **Cons:**
  - The matching rule exists twice, in C# and in TypeScript.

#### Option B3: the client matches and sends a listed zone
- **Pros:**
  - Reuses `matchTimeZone`.
- **Cons:**
  - The server would still have to refuse or replace other zones, so a rule is needed there anyway.

### How the app knows that Eastern was set by default

#### Option C1: the client remembers it from sign-up, in memory
- **Pros:**
  - No database or contract change.
  - The first sign-in is always the one right after sign-up, on the same page load.
- **Cons:**
  - A page reload before the message is read loses it.

#### Option C2: a flag on the Provider, returned by `GET /api/me`
- **Pros:**
  - The message survives a reload and shows on every device until the time zone is saved.
- **Cons:**
  - A migration, a new response field and the logic to clear it, for a message that only people outside the US see.

### How the message shows

#### Option D1: a toast
- **Pros:**
  - Ready to use.
- **Cons:**
  - It goes away after 6 seconds, which is short for two sentences and an older reader.

#### Option D2: an info banner on Home and on Tax & Time zone
- **Pros:**
  - Stays until the Provider acts, on the first screen they see after onboarding.
  - Doesn't take space on the other screens.
  - Uses the shared `Banner` component, like the banner Tax & Time zone shows for the same message.
- **Cons:**
  - A Provider who goes straight to another tab doesn't see it there.
  - On Home it takes space from the Visit cards.

#### Option D3: an info banner in the app-wide banner area
- **Pros:**
  - Stays until the Provider acts, and uses the existing banner sources.
- **Cons:**
  - It repeats on every screen, next to the "Confirm your email" banner that a new account also has.

### Accounts that already have a zone outside the list

#### Option E1: leave them
- **Pros:**
  - No data change. Tax & Time zone already shows them Eastern with the message, and Save fixes them.
- **Cons:**
  - Such an account keeps using its old zone until then.

#### Option E2: a migration that replaces the zones
- **Pros:**
  - Every account is right at once.
- **Cons:**
  - SQL can't compare UTC offsets, so it needs a list of zone names written by hand.
  - It changes the "today" of existing Jobs and Visits without the Provider knowing.

### Where the "too long" text lives

#### Option F1: one shared constant
- **Pros:**
  - `REJECT_COMMENT_TOO_LONG_MESSAGE` already holds this text. Renamed to `TOO_LONG_MESSAGE`, it serves every "too long" code and the password, so they can't drift apart again.
- **Cons:**
  - Touches a few more lines in `error-messages.ts`.

#### Option F2: change the four texts in place
- **Pros:**
  - The smallest diff.
- **Cons:**
  - The same sentence stays written many times in one file, which is how this bug appeared.

### Where the allowed signs live

#### Option G1: one list for names and one for addresses, shared by all forms
- **Pros:**
  - Names and addresses can't change each other by accident.
  - Every address accepts the same signs.
- **Cons:**
  - The Customer name's constant has to point to the new list.

#### Option G2: add the signs to the existing Company profile constant
- **Pros:**
  - One changed line.
- **Cons:**
  - Customer names would start to accept `# : ;`, and so would the business name, which must refuse `#`.

## 4. Chosen approach and why
1. **Error code: Option A1.**  
   **Reason:** It follows the pattern of the other fields. The build regenerates the contract anyway.

2. **Time zone to store: Option B2.**  
   **Reason:** B1 would fix testers outside the US and break real Providers in Boise, Detroit or Indianapolis. The check goes into `TimeZoneRules.Find`, next to the list. Sign-up, `TaxAndTimeZoneValidator` and the guard in `Provider` all call it, so there is one check on the server. Only the "nothing matches" case differs: sign-up stores Eastern, because it must not fail on a time zone, while the endpoint refuses, because the Provider chose the zone and should not get another one silently. Both sides compare the offsets of the same fixed year, 2026, and their tests use the same examples, so the two copies stay equal.

3. **Knowing about the default: Option C1.**  
   **Reason:** The message matters once, right after sign-up. If it is lost after a reload, the app still works in Eastern Time, and the Provider can change it in Tax & Time zone.

4. **Showing the message: Option D2.**  
   **Reason:** The message asks the Provider to do something, so it should stay until they can read it, and Home is the first screen after onboarding, so it doesn't need to be on every screen. Tax & Time zone shows it too, so the screen it points to doesn't look as if the Provider had chosen Eastern. No button: the text already says where to go (Nazarii's decision, 22 Dec 2026).

5. **Existing accounts: Option E1.**  
   **Reason:** The app runs only on staging, so these are test accounts, and the screen that fixes them exists. For the same reason `matchTimeZone` and the banner on Tax & Time zone stay.

6. **"Too long" text: Option F1.**  
   **Reason:** One rule for the whole app should be one text in the code.

7. **A business name that is too long and has wrong characters shows both errors,** length first.  
   **Reason:** The Company profile address and the Customer name already do this.

8. **Allowed signs: Option G1.**  
   **Reason:** The business name must refuse `#` while the address on the same screen accepts it, so one list can't serve both.

9. **Letters in the business name: Option H3.**  
   **Reason:** Cyrillic must not reach Documents (Nazarii's decision). A business name is often a person's name, so accented Latin letters are accepted, as in a Customer name.

## 5. Risks and impact
1. **Business names saved before this change:** a name such as `Плитка #1` stays on the profile and on Documents. The next save of Company profile is refused until the name is fixed, even if only a phone was changed. The error shows under the name, so the reason is clear.
2. **Documents already created:** they aren't rewritten by this task.
3. **Zones outside the US with US offsets:** `America/Toronto` is stored as Eastern and `Australia/Brisbane` as Chamorro (Guam), with no message. The Tax & Time zone screen already works this way, and it was accepted because the product is for the US only.
4. **Time zone data on the server:** matching needs the zone data of the operating system. The server already reads it to find "today" for Jobs. A test covers all 11 zones and the common US aliases. If the data of a zone is missing, that zone isn't matched and sign-up stores Eastern; it doesn't fail.
5. **The message must not reach another user:** it is kept in memory outside the signed-in shell, so it has to be cleared on sign-out. A test covers it.
6. **Visit cards on Home:** Home measures how many cards fit under the greeting. The banner goes inside the measured block, so the cards are counted again when it goes away. "Confirm your email" is app-wide, so on Home a new account sees it above this banner.
7. **Address rules on both sides:** if only the client accepted the new signs, Save would fail with a server error. Both change in the same commit, with the same test examples.
8. **Contract:** one new error code in `openapi.json` and the generated client. An older client that doesn't know the code shows its fallback text.
9. **Existing tests:** some describe the old behaviour and change with it: "Business name has no character rule", `Apt #4` and `a;b` refused in the Company profile address, `Europe/London` stored at sign-up, `America/Detroit` and `US/Central` refused as a time zone, `maxLength` 100 on the item name, and the old texts.
10. **Layouts:** the source of the Customer form errors layout (`docs/design/epic2/story1/customer-card/`) still shows "Use up to 1,000 characters." under Notes; the build changes it.
11. **Manual test cases:** the cases in `qa/test-cases/` for onboarding, Company profile, Notes and the item name expected the old texts. The build updates them; steps 1-2 of TC-2.4-04 passed before and need a new run.
12. **Security:** Angular already escapes the business name on screen, and this doesn't rely on the new rule. No new data is logged.

## 6. Technologies
No new packages.

- .NET – 10, ASP.NET Core, EF Core (no migration).
- Angular – 22 (Signal Forms), TypeScript – 6.
- NSwag – 14, for the generated client.
- xUnit – 2.9 with Testcontainers, Vitest – 5.

## 7. Questions for the BA/QA intern
- **Requirements, BUG-038:** Story 1.7 says "Latin letters (A-Z)". This note also accepts accented Latin letters, such as `é` and `ñ`. Is that right?
- **Requirements, BUG-038:** the issue gives no error text. Proposed: "Use only English letters, numbers, spaces and these signs: . , ' " & / ( ) ! -", the text the Company profile address has today. The Customer name text says only "letters", which wouldn't explain why a Cyrillic name is refused. Is that right?
- **Requirements, BUG-039:** the documents on `main` still have the old texts: "Add a business name." and "Add at least one phone number." in Story 1.7 and `EXPERIENCE.md`. This note follows the issue (BA decision, 21 Dec 2026). Can the documents be updated?
- **Requirements, BUG-043:** Story 1.7 and the PRD list the Company profile address signs without `# : ;`. Can they be updated to match this decision?
- **Testing, BUG-039:** step 4 of the issue expects "Add at least one phone number" on Company profile today, but the code shows "Add your phone number" there. Please check it on staging.

## 8. Estimate
5.5 Hours.

- design note - 0.5;
- failing tests - 0.5;
- business name rule, server and client - 0.5;
- time zone check for sign-up and the endpoint, and the banner - 1;
- address rules and the split of the signs - 0.5;
- texts and the item name limit - 0.5;
- generated client, full checks and a check in the browser - 2.
