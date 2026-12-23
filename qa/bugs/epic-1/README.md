# Bugs: Epic 1 — Account, onboarding and Company profile

| ID | GitHub | Summary | Story | Severity | Priority | Status |
|---|---|---|---|---|---|---|
| [BUG-001](1.5-onboarding/BUG-001.md) | #190 | The phone error says "Enter 10 digits." when 10 digits were entered | 1.5 | Minor | Medium | Closed |
| [BUG-002](1.7-company-profile/BUG-002.md) | #191 | Company profile: the logo disappears after Save | 1.7 | Major | High | Closed |
| [BUG-003](1.8-tax-and-time-zone/BUG-003.md) | #195 | Tax rate: a decimal can't be typed when the phone's keypad has a comma | 1.8 | Minor | Medium | Closed |
| [BUG-004](1.8-tax-and-time-zone/BUG-004.md) | #197 | Tax name silently stops at 30 characters instead of showing the "too long" error like other fields | 1.8 | Minor | Medium | Closed |
| [BUG-005](1.2-sign-up/BUG-005.md) | — | The verification email after sign-up arrives in Gmail Spam, so its link can't be tapped in the Gmail app | 1.2 | Major | High | Closed (not reproduced on 2026-11-23) |
| [BUG-007](1.6-app-menu/BUG-007.md) | #296 | Bottom bar: the active tab has a pill behind its icon, and Add job has a plus icon | 1.6 | Minor | Medium | Closed |
| [BUG-019](1.6-app-menu/BUG-019.md) | #[ ] | Screens opened from More show "‹" without the label "More" | 1.6 | Minor | Low | New |
| [BUG-025](1.4-forgot-password/BUG-025.md) | #605 | After a password reset or change, other devices stay signed in for up to 1 hour instead of being signed out at once | 1.4 | Major | Medium | Closed |
| [BUG-038](1.7-company-profile/BUG-038.md) | #[ ] | The business name accepts any characters: Cyrillic, emoji and # go into the document header | 1.7 | Major | High | Closed |
| [BUG-039](1.7-company-profile/BUG-039.md) | #[ ] | The business name and phone errors have no full stop, and an empty phone list shows a third text | 1.7 | Minor | Low | Closed |
| [BUG-040](1.2-sign-up/BUG-040.md) | #[ ] | Sign-up outside the US: the screen shows Eastern Time, but the app keeps and uses the phone's time zone | 1.2 | Major | Medium | Closed |
| [BUG-041](1.7-company-profile/BUG-041.md) | #[ ] | The logo error shows the old text | 1.7 | Minor | Low | Closed |
| [BUG-042](1.2-sign-up/BUG-042.md) | #[ ] | A password over 128 characters shows "Use 128 characters or fewer." instead of the general text | 1.2 | Minor | Low | Closed |

BUG-038 to BUG-042: found in the docs vs code check of 22 Dec 2026, not in a test run; not reproduced on staging yet.

BUG-038 to BUG-042: retested on staging on 23 Dec 2026 (build of 23 Dec, about 15:50), Chrome device mode 394 × 852, and by the BA on iPhone 15 (Safari) and Nothing Phone (4a) (Chrome), and closed. BUG-040: on a new account signed up from Europe/Kiev, Home shows "Eastern Time is set by default. Please select the correct Time zone in Settings." (BA, screenshot), Tax & Time zone shows Eastern Time and GET /api/me has "America/New_York". BUG-042 checked by the BA. Not seen on screen: onboarding for BUG-038 and BUG-039 (it uses the same server rule and texts).

See [how to add a bug](../README.md#how-to-add-a-bug).
