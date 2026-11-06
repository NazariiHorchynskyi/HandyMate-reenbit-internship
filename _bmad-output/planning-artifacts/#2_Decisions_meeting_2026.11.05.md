# Decisions — Client meeting 2026.11.05

**Source:** [#2_Client meeting notes_2026.11.05.md](%232_Client%20meeting%20notes_2026.11.05.md), [#2_Client Meeting_2026.11.05.pdf](%232_Client%20Meeting_2026.11.05.pdf)

**Participants:** Alevtyna Korolova, Andriy Sova, Diana Lukashchuk, Nazarii Horchynskyi, Andriy Kravchenko, Roman Melnychuk, Tetiana Novik, Marta Martsinko

**Purpose:** record what was agreed, so `epics.md` (and the PRD it is built from) can be updated and the development team works from the same decisions.

---

## Decisions

| # | Decision | Raised by | Affects |
|---|---|---|---|
| D1 | **Navigation structure accepted:** bottom tab bar (Jobs, Calendar, Customers, More), header with title, Back and Notifications bell, no hamburger menu. The content of the Jobs tab on the slides is only a template and will be reviewed at a later meeting. | Andriy Sova (accepted), Nazarii Horchynskyi (clarified) | Story 1.6 |
| D2 | **Notifications bell stays in the header with a placeholder:** tapping it shows "Coming soon" until notifications are released. (Alternative mentioned by Diana Lukashchuk: disable or hide the bell.) | Andriy Sova, Alevtyna Korolova | Story 1.6 |
| D3 | **Company profile gets an Email field.** Answers both parts of the question on the Company profile slide:<br>1. **Add the field?** Yes, as another channel for communication in addition to the phone number. Not mandatory: optional, like Address (Alevtyna Korolova; Andriy Sova agreed).<br>2. **Pre-filled or empty?** Pre-filled with the email used at registration, and the provider can change it to another address, e.g. a separate email for invoices: "Don't block your users" (Diana Lukashchuk). | Alevtyna Korolova, Andriy Sova, Diana Lukashchuk | Story 1.7, document header |
| D4 | **Required fields are marked with an asterisk (\*)** (e.g. Business name\*, Phone number\*); the "(optional)" labels are removed to declutter the screen. | Andriy Sova | Story 1.7, UX (all forms) |
| D5 | **Logo size limit of 5 MB is too large** and must be reduced: a logo takes a small place on the document and is not opened on a big screen. The transcript records no new value (see Open items). | Andriy Sova | Story 1.7 |
| D6 | **Password fields get a show/hide toggle** (an eye icon on the right of the field) on Current password, New password and other password fields. | Andriy Sova | Story 1.9 (also 1.2, 1.4) |
| D7 | **Field rules accepted as presented** by Tetiana Novik (slides 7–11): Tax, Time zone and Account with no comments from the business side; Company profile with the changes in D3–D5. | Alevtyna Korolova, Andriy Sova | Story 1.7, 1.8, 1.9 |
| D8 | **Designs must be shared with the client for review before development starts.** | Alevtyna Korolova | Process |
| D9 | **Demo by the end of next week:** after QA testing, the team sends the client a link to try the app. | Nazarii Horchynskyi | Week 2 plan |
| D10 | **Weekly meeting at the same time.** Marta Martsinko duplicates this meeting for next week. | Alevtyna Korolova | — |

## UX recommendations from the client

These were given as good-practice advice, not as decisions on a specific screen. They apply to the whole app.

- **Empty states on every tab,** not only the first one: Open, Completed and Canceled on Jobs. (Diana Lukashchuk)
- **Consistency:** once a screen style is chosen (see Open items), use the same layouts and the same frame for clickable items on every screen. (Diana Lukashchuk)
- **Pressed / active states on buttons,** e.g. New estimate changes color when tapped. (Diana Lukashchuk)
- **Always show where the user is:** highlight the active tab (e.g. Jobs) and the active sub-tab (e.g. Open). (Andriy Sova)

## Technical feedback

- **Tokens confirmed by the team:** access token lives 1 hour, refresh token 7 days, and the refresh token is renewed together with the access token. (Roman Melnychuk)
- **Old refresh tokens must be revoked.** Andriy Sova: keep track of all issued refresh tokens (usually a table), so a stolen older token can't be used to get a new access token. Roman Melnychuk will reply later on how this is handled (see Open items).

## Changes to the plan

- The plan for the end of this week (login form, logout, password reset, deploy to Azure, email verification) and for next week (layout and navigation, Company profile, Tax and Time zone, password change, session expiration) was presented. **No objections.** (Correction: the next-week slide says "Password reset" by mistake. It is password change in Account settings (Story 1.9), as Andriy Kravchenko described it. Password reset for a forgotten password (Story 1.4) is in this week's plan.)
- Added: Company profile Email field (D3), asterisks for required fields (D4), smaller logo limit (D5), show/hide password toggle (D6).

## Open items

- **Screen style: Option A (Flat) or Option B (Cards).** Not decided. Opinions at the meeting:
  - Diana Lukashchuk prefers B: the frame shows the user that an item can be tapped.
  - Andriy Sova first suggested combining them (items as in B, bottom bar as in A), said the choice is not crucial and left it to the team, then agreed with Diana: "definitely B".
  - Alevtyna Korolova prefers A as cleaner, but is fine with B.

  Diana Lukashchuk has more comments on the layouts and will give them in writing; the style is decided after that.
- **Detailed design comments:** Tetiana Novik sends the layouts to Diana Lukashchuk by email; Diana replies with her comments in writing.
- **Refresh token revocation:** Roman Melnychuk to answer Andriy Sova.
- **New logo size limit** (D5): the transcript has no value. Andriy Sova may have named one that was not transcribed (the transcript has a gap at 23:58–24:01). Check the recording at 23:50–24:05 or confirm the value with Andriy Sova; otherwise the team proposes one.
- **Admin account:** Andriy Sova asked whether a global admin account is planned. Nazarii Horchynskyi: it would be useful for managing the system; to be discussed later.
## Next steps

1. Send the layouts to Diana Lukashchuk for written comments; then decide the screen style (A or B).
2. Update the PRD, `epics.md` and UX documents with these decisions (`bmad-correct-course`).
3. Share this file with the development team.
