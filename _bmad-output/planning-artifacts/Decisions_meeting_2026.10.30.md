# Decisions — Client meeting 2026.10.30

**Source:** [Kick-off notes_2026.10.30.md](Kick-off%20notes_2026.10.30.md), [Roadmap_2026.10.30.pdf](Roadmap_2026.10.30.pdf)

**Participants:** Andriy Sova, Marta Martsinko, Roman Melnychuk, Alevtyna Korolova, Viktor Vetrov, Andriy Kravchenko, Diana Lukashchuk, Nazarii Horchynskyi, Tetiana Novik

**Purpose:** record what was agreed, so `epics.md` (and the PRD it is built from) can be updated and the development team works from the same decisions.

---

## Decisions

| # | Decision | Raised by | Affects |
|---|---|---|---|
| D1 | Epic order presented in the backlog is confirmed. | Alevtyna Korolova | — |
| D2 | **Password rules:** at least 8 characters; at least one capital letter and one digit are **required**; special characters are allowed but not required. | Andriy Sova | Story 1.2, 1.4, 1.9 |
| D3 | **Password reset moves into the guaranteed week 1 scope** (right after sign-up, reusing the email service). | Andriy Sova | Story 1.4, week 1 plan |
| D4 | **Session lifetime:** the 30-day session is too long. Access token lives 1–2 hours at most; refresh token lives one week at most. | Andriy Sova, Viktor Vetrov | Story 1.3 |
| D5 | **Email confirmation link must expire.** Exact lifetime is the team's choice (suggested range: 5 minutes to 1 hour). | Andriy Sova | Story 1.2 |
| D6 | **Error messages must not expose system details.** Sign-in failure says "wrong email or password", never which one is wrong, while still telling the user what to do next. Suggested approach: the backend returns business error codes, the frontend maps them to messages. | Andriy Sova, Viktor Vetrov | Story 1.2, 1.3, NFRs |
| D7 | **Onboarding is skippable.** The user can fill in business data later in the Company profile. | Alevtyna Korolova | Story 1.5 |
| D8 | **Email change is out of the MVP.** Password change and password reset stay in the MVP. | Viktor Vetrov, Andriy Sova | Story 1.9 |
| D9 | **Accessibility:** full WCAG compliance is not required. Only an enlarged text size, as agreed on the qualification call. Users are 30–70 years old; elderly users are not the majority. | Alevtyna Korolova, Diana Lukashchuk | UX requirements, NFRs |
| D10 | Building Jobs before Estimates is accepted: a Job is the container that groups everything, and the user starts from the Jobs tab. | Viktor Vetrov | — |
| D11 | Roadmap accepted without objections: Milestone 1 (pilot users) in 8–10 weeks, Milestone 2 (MVP launch) 2–3 weeks later, ~12 weeks total. Only week 1 is backed by an estimate; the rest is preliminary. | — | — |
| D12 | **Sign-in method:** email and password only; no Google, Apple or phone code sign-in. Presented with the backlog ("operators sign up with just e-mail address and password") and confirmed by the client ("everything is captured correctly"). Closes OQ-14. | Marta Martsinko (presented), Alevtyna Korolova (confirmed) | Story 1.2, 1.9 |

## Changes to the week 1 plan

- **Added to the guaranteed scope:** password reset (D3).
- **Changed:** password rules (D2), session lifetime (D4), email link expiry (D5), error message wording (D6), onboarding can be skipped (D7).
- **Removed:** email change (D8).

## Open items

- **One technical question** remains open. Andriy Sova will answer it in the chat.
- **The remaining questions** do not block week 1. The team will send them to the client by email.

## Next steps

1. Update the PRD and `epics.md` with these decisions (`bmad-correct-course`). Remove the `[OQ-n]` tags that these answers resolve.
2. Share this file with the development team.
