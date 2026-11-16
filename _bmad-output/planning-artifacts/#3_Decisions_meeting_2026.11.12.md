# Decisions — Client meeting 2026.11.12

**Source:** `#3_Client Meeting Notes_2026.11.12.md`, `#3_Client Meeting Pres_2026.11.12.pdf` (both in `_bmad-output/planning-artifacts/`)

**Participants:** Alevtyna Korolova, Andriy Sova, Nazarii Horchynskyi, Andriy Kravchenko, Roman Melnychuk, Marta Martsinko, Tetiana Novik

**Purpose:** record what was agreed, so `epics.md` (and the PRD it is built from) can be updated and the development team works from the same decisions.

---

## Decisions

| # | Decision | Raised by | Affects |
|---|---|---|---|
| D1 | **Sign up gets a Confirm password field:** the password is entered twice and both entries must match. Reasons: the user may have switched the keyboard language without noticing, and typing it twice helps to remember it. To be shown at the next meeting. | Andriy Sova (00:06:25) | Story 1.2 |
| D2 | **Set a new password (reset) also gets a Confirm password field.** | Andriy Sova (00:13:56) | Story 1.4 |
| D3 | **Wrong sign-in message must be reworded.** "Email and password don't match" is misleading: it isn't clear what should match what. When the email exists but the password is wrong, Sign in shows: "Email or password is incorrect." It doesn't say that the password is the wrong part: this wasn't requested. | Andriy Sova (00:14:39); Alevtyna Korolova agreed: a standard message (00:15:33) | Story 1.3 |
| D4 | **The user is told whether an account exists for the entered email:**<br>• **Sign in, no account:** "We couldn't find an account with that email." The password isn't checked.<br>• **Sign in, account exists, wrong password:** "Email or password is incorrect." (D3)<br>• **Forgot password, no account:** only "We couldn't find an account with that email." and a **Create an account** link; no email is sent.<br>• **Forgot password, account exists:** "Check your email", and the reset email is sent.<br>Reason: "we do not have a banking app"; users have several emails and forget which one they registered with. The team will implement it. This replaces the earlier rule: the meeting of 2026-10-30 (D6) and the PRD (FR-1, NFR-26). | Alevtyna Korolova (00:15:44, 00:17:25); Andriy Sova agreed (00:16:17, 00:18:06); Andriy Kravchenko: "we will implement it" (00:16:11) | Story 1.3, 1.4 |
| D5 | **Duplicate phone warning accepted:** if the Provider enters a phone number that already belongs to another customer, the app shows a short warning; the Provider can open the existing customer or save anyway. | Marta Martsinko (proposal); Andriy Sova, Alevtyna Korolova agreed (00:21:57, 00:22:00) | Story 2.1 |
| D6 | **A customer with sent documents is archived, not deleted.** Archived customers can be reactivated. Linked Estimates and Invoices are not deleted. When the Provider copies an Estimate of an archived customer, the customer field of the copy is empty, not pre-filled with the archived customer's data. Marta Martsinko confirmed: the archive option is chosen. Applies once Invoices exist (presented as "with invoices", not next week). | Alevtyna Korolova (00:26:13); Marta Martsinko confirmed (00:27:21) | Story 2.3, copying Estimates, OQ-42 |
| D7 | **Customer card, field rules, list and search accepted as presented** (slides 5–7), with D5 added: "No, everything looks good". **Customer Email is required** (slide 5, Marta Martsinko 00:20:35); "optional" on slide 6 was a mistake on the slide. | Alevtyna Korolova, Andriy Sova (00:27:35) | Story 2.1, 2.2 |
| D8 | **Plan for the end of this week accepted with no objections:** finish the app shell and navigation (headers with title and bell showing "Coming soon", Back, More options, Loading · Empty · Error · Content); Company profile (business name, up to 2 phones, address, **logo up to 1 MB**, optional Email pre-filled with the sign-up email, required fields marked with an asterisk); Tax and time zone under More; Password change in More › Account. | Roman Melnychuk (presented, 00:18:27) | Story 1.6, 1.7, 1.8, 1.9 |
| D9 | **Dark theme requested:** the app follows the phone's system setting (light or dark). Alevtyna Korolova confirmed it is a client request. The team is to consider it and say when it can be done. | Andriy Sova (00:27:39); Alevtyna Korolova (00:28:30) | DESIGN.md (light theme only), Story 1.1 (1.1-T4) |
| D10 | **Demos are led by QA/BA,** not by developers; team members switch roles from time to time, e.g. someone else opens the next presentation. | Alevtyna Korolova (00:29:09) | Process |
| D11 | **Weekly meeting at the same day and time.** | Alevtyna Korolova, Marta Martsinko (00:31:11) | — |

## Feedback from the demo

- **Verification emails land in spam for now,** because the email service uses the default domain of the cloud environment. Andriy Kravchenko called it a current limitation (00:08:55). QA logged it as BUG-001 (Story 1.2).
- **Forgot password with an unknown email:** today the screen shows no message and no email is sent ("same reply either way" on slide 2). Andriy Sova first agreed this is right for security (00:13:14); D4 changes it: see D4.
- **Logout** ends the session on this device and in all its browser tabs; other devices stay signed in; all refresh tokens of this sign-in are revoked (00:03:21; slide 2). This answers the refresh-token question left open on 2026-11-05.
- **After a password reset** other sessions end, the user is signed in on this device, the email is marked verified and a "password changed" email is sent (slide 2).

## Changes to the plan

- **Next week (16–20 Nov 2026): Epic 2, Customers.** Story 2.1 Customer card, Story 2.2 Customer list and search, Story 2.3 Delete a customer (Marta Martsinko, slides 4–8). In Story 2.3 next week there is nothing linked to a customer yet, so deleting only asks for confirmation; archiving (D6) comes with Invoices.
- **Added:** Confirm password on Sign up and on reset (D1, D2), reworded sign-in error (D3), "We couldn't find an account with that email." message (D4), duplicate phone warning (D5), archive instead of delete (D6), dark theme to consider (D9).
- **Logo limit set to 1 MB** (D8). This closes the open item "New logo size limit" from 2026-11-05.

## Open items

- **Dark theme (D9):** scope and timing not agreed; the team to propose when.
- **Archive (D6) details:** the presentation shows an Active / Archived switch on the Customers tab and a Restore button (slide 9); the exact flow is to be agreed when Invoices are planned.
- **Bottom tab names:** the Customers slides show Home · Calendar · Customers · More, while the navigation agreed on 2026-11-05 has Jobs as the first tab. Not discussed.
- **Presentation date:** the title slide says November 11, 2026; the meeting is recorded as 2026-11-12.

## Next steps

1. Update the PRD, `epics.md` and UX documents with these decisions (`bmad-correct-course`).
2. Share this file with the development team.
