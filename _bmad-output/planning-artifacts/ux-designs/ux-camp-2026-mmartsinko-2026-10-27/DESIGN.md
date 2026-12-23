---
name: HandyMate
description: A sturdy, plain, high-contrast work tool for solo service providers, mostly used on a phone outdoors by people around 60. The Provider's own brand leads on everything a Customer sees.
status: draft
created: '2026-10-27'
updated: '2026-12-22'
sources:
  - _bmad-output/planning-artifacts/stories/Epic4_Estimates_User_Stories_2026.11.30.md # Epic 4 user stories, approved 1 Dec 2026; cited as "E4S 4.n"
  - _bmad-output/planning-artifacts/stories/Epic6_Expenses_Profit_Notifications_User_Stories_2026.12.11.md # Epic 6 user stories, 11 Dec 2026 (Expenses, Job Profit, notifications); cited as "Epic 6 stories, 11 Dec 2026"; mockups in stories/Epic6_Mockups_2026.12.11/
  - _bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md # version 9, FR-1..FR-68, NFR-1..NFR-26; the copy at docs/discovery/27-10-26/prd.md is version 3
  - _bmad-output/planning-artifacts/#6_Client Meeting Pres_2026.12.04.pdf # Invoices slides approved at the 4 Dec 2026 client meeting; cited as "client meeting #4, 4 Dec 2026"
  - _bmad-output/planning-artifacts/prds/prd-camp-2026-mmartsinko-2026-10-27/addendum.md
  - _bmad-output/planning-artifacts/briefs/brief-camp-2026-mmartsinko-2026-10-27/brief.md
  - docs/tnovik-module-4/DESIGN.md # module-4 team spec; reference for the screens and flows kept (see EXPERIENCE.md)
  - docs/discovery/27-10-26/raw notes.docx # 26 Oct 2026 discovery call
  - _bmad-output/planning-artifacts/#3_Decisions_meeting_2026.11.12.md # 12 Nov 2026 client meeting; cited as "M12 D-n"
  - _bmad-output/planning-artifacts/stories/My Items_Stories_2026.11.19.md # Stories 2.4–2.5 and mockups approved by the client 2026-11-19; cited as "MI19"; its "Note for Estimates and Invoices" is cited as "MI19 Note"
  - _bmad-output/planning-artifacts/MVP Scope_2026.11.20.md # MVP Scope v1.1, agreed with the client on 20 Nov 2026; cited as "MVP Scope v1.1 <row or section>"
  - _bmad-output/planning-artifacts/Meeting with client_MVP_2026.11.21.md # 20 Nov 2026 client meeting transcript; cited as "M20 mm:ss"
colors:
  surface-base: '#FFFFFF'
  surface-subtle: '#F4F5F7'
  surface-sunken: '#E9ECF0'
  ink-primary: '#14171C'
  ink-secondary: '#4A5361'
  ink-disabled: '#8A929E'
  ink-on-primary: '#FFFFFF'
  border-default: '#C3C9D2'
  border-strong: '#6B7480'
  primary: '#1F5FBF'
  primary-pressed: '#174A94'
  primary-tint: '#E8F0FC'
  success: '#1E7A3C'
  success-tint: '#E6F4EA'
  warning: '#8A5A00'
  warning-tint: '#FFF4D6'
  danger: '#B42318'
  danger-tint: '#FDECEA'
  neutral-chip: '#5B6472'
  neutral-tint: '#EEF0F3'
  focus-ring: '#14171C'
  focus-ring-offset: '#FFFFFF'
  scrim: '#14171C'
typography:
  headline:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 28px
    fontWeight: '700'
    lineHeight: '1.25'
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 22px
    fontWeight: '700'
    lineHeight: '1.3'
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.5'
  body-strong:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 18px
    fontWeight: '600'
    lineHeight: '1.5'
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 16px
    fontWeight: '600'
    lineHeight: '1.4'
  meta:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.4'
  button:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 18px
    fontWeight: '600'
    lineHeight: '1.2'
  amount-large:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    note: 'tabular numerals (font-variant-numeric: tabular-nums)'
  amount:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: 18px
    fontWeight: '600'
    lineHeight: '1.4'
    note: 'tabular numerals'
rounded:
  sm: 6px
  md: 10px
  lg: 16px
  full: 9999px
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  '7': 48px
  margin-mobile: 16px
  margin-desktop: 32px
  tap-target: 48px
  control-height: 56px
  row-min-height: 64px
  tab-bar-height: 64px
  rail-width: 96px
  content-max: 640px
  focus-ring-width: 3px
  focus-ring-offset: 2px
  icon: 24px
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    backgroundColorPressed: '{colors.primary-pressed}'
    textColor: '{colors.ink-on-primary}'
    typography: '{typography.button}'
    height: '{spacing.control-height}'
    rounded: '{rounded.md}'
    width: 'full width on phone'
  button-disabled:
    backgroundColor: '{colors.surface-sunken}'
    textColor: '{colors.ink-disabled}'
    reasonTypography: '{typography.meta}'
    reasonColor: '{colors.ink-secondary}'
  button-blocked: # Release 2 (MVP Scope v1.1 Postponed Functionality: Read-only mode)
    note: 'Read-only mode. Keeps the normal look of its button type, adds a 20px lock icon before the label.'
    iconColor: '{colors.ink-secondary}'
  button-secondary:
    backgroundColor: '{colors.surface-base}'
    borderColor: '{colors.primary}'
    borderWidth: 2px
    textColor: '{colors.primary}'
    typography: '{typography.button}'
    height: '{spacing.control-height}'
    rounded: '{rounded.md}'
  button-text:
    textColor: '{colors.primary}'
    typography: '{typography.button}'
    minHeight: '{spacing.tap-target}'
  button-danger:
    backgroundColor: '{colors.surface-base}'
    borderColor: '{colors.danger}'
    borderWidth: 2px
    textColor: '{colors.danger}'
    typography: '{typography.button}'
    height: '{spacing.control-height}'
    rounded: '{rounded.md}'
  focus-indicator:
    ringColor: '{colors.focus-ring}'
    ringWidth: '{spacing.focus-ring-width}'
    offsetColor: '{colors.focus-ring-offset}'
    offsetWidth: '{spacing.focus-ring-offset}'
  sticky-action-bar:
    backgroundColor: '{colors.surface-base}'
    borderTopColor: '{colors.border-default}'
    padding: '{spacing.3} {spacing.margin-mobile}'
    shadow: '0 -2px 8px rgba(20, 23, 28, 0.08)'
  input:
    backgroundColor: '{colors.surface-base}'
    borderColor: '{colors.border-strong}'
    borderColorFocus: '{colors.primary}'
    borderColorError: '{colors.danger}'
    typography: '{typography.body}'
    labelTypography: '{typography.label}'
    height: '{spacing.control-height}'
    rounded: '{rounded.sm}'
  segmented-control:
    backgroundColor: '{colors.surface-sunken}'
    selectedBackgroundColor: '{colors.surface-base}'
    selectedTextColor: '{colors.ink-primary}'
    textColor: '{colors.ink-secondary}'
    typography: '{typography.label}'
    height: '{spacing.tap-target}'
    rounded: '{rounded.md}'
  list-row:
    minHeight: '{spacing.row-min-height}'
    padding: '{spacing.3} {spacing.margin-mobile}'
    dividerColor: '{colors.border-default}'
  card:
    backgroundColor: '{colors.surface-base}'
    borderColor: '{colors.border-default}'
    rounded: '{rounded.lg}'
    padding: '{spacing.4}'
  attention-card: # out of the MVP (MVP Scope v1.1: not in the scope)
    backgroundColor: '{colors.surface-base}'
    borderColor: '{colors.border-default}'
    accentEdgeWidth: 4px
    rounded: '{rounded.lg}'
    padding: '{spacing.4}'
  status-chip:
    typography: '{typography.label}'
    rounded: '{rounded.full}'
    padding: '{spacing.1} {spacing.3}'
  chip-neutral:
    textColor: '{colors.neutral-chip}'
    backgroundColor: '{colors.neutral-tint}'
  chip-info:
    textColor: '{colors.primary}'
    backgroundColor: '{colors.primary-tint}'
  chip-success:
    textColor: '{colors.success}'
    backgroundColor: '{colors.success-tint}'
  chip-warning:
    textColor: '{colors.warning}'
    backgroundColor: '{colors.warning-tint}'
  chip-danger:
    textColor: '{colors.danger}'
    backgroundColor: '{colors.danger-tint}'
  banner-info:
    textColor: '{colors.ink-primary}'
    backgroundColor: '{colors.primary-tint}'
    rounded: '{rounded.md}'
    padding: '{spacing.4}'
  banner-warning:
    textColor: '{colors.ink-primary}'
    backgroundColor: '{colors.warning-tint}'
    rounded: '{rounded.md}'
    padding: '{spacing.4}'
  banner-danger:
    textColor: '{colors.ink-primary}'
    backgroundColor: '{colors.danger-tint}'
    rounded: '{rounded.md}'
    padding: '{spacing.4}'
  banner-neutral:
    textColor: '{colors.ink-primary}'
    backgroundColor: '{colors.neutral-tint}'
    rounded: '{rounded.md}'
    padding: '{spacing.4}'
  tab-bar:
    backgroundColor: '{colors.surface-base}'
    borderTopColor: '{colors.border-default}'
    height: '{spacing.tab-bar-height}'
    itemActiveColor: '{colors.primary}'
    itemInactiveColor: '{colors.ink-secondary}'
    labelTypography: '{typography.meta}'
    iconSize: '{spacing.icon}'
  nav-rail:
    backgroundColor: '{colors.surface-base}'
    borderRightColor: '{colors.border-default}'
    width: '{spacing.rail-width}'
    itemActiveColor: '{colors.primary}'
    itemActiveBackgroundColor: '{colors.primary-tint}'
    itemInactiveColor: '{colors.ink-secondary}'
    labelTypography: '{typography.meta}'
  count-badge: # the red dot, with no number: on the notification bell while there are new notifications, and on the Estimates and Invoices tabs (Notifications mockups approved by the client, 15 Dec 2026; 10 px and the ring as built, 23 Dec 2026; was: the unread count)
    backgroundColor: '{colors.danger}'
    size: 10px
    rounded: '{rounded.full}'
    ringColor: '{colors.surface-base}' # a 2 px white ring, only on the bell
  bottom-sheet:
    backgroundColor: '{colors.surface-base}'
    roundedTop: '{rounded.lg}'
    headerDividerColor: '{colors.border-default}' # a 1 px line under the title on every sheet, compact ones included, so all sheets look the same (team decision, 15 Dec 2026)
    scrimColor: '{colors.scrim}'
    scrimOpacity: '0.45'
    shadow: '0 -4px 16px rgba(20, 23, 28, 0.12)'
  dialog:
    backgroundColor: '{colors.surface-base}'
    rounded: '{rounded.lg}'
    padding: '{spacing.5}'
    scrimColor: '{colors.scrim}'
    scrimOpacity: '0.45'
  toast: # a white card with a soft shadow, bold text and an icon on the first line (BA decision, 23 Dec 2026; was: a green check, typography body; BA decision, 22 Dec 2026, as built; before: backgroundColor ink-primary, textColor ink-on-primary)
    backgroundColor: '{colors.surface-base}'
    textColor: '{colors.ink-primary}'
    typography: '{typography.body-strong}'
    rounded: '{rounded.md}'
    padding: '{spacing.3} {spacing.4}'
  skeleton:
    backgroundColor: '{colors.surface-sunken}'
    rounded: '{rounded.sm}'
  totals-block:
    backgroundColor: '{colors.surface-subtle}'
    rounded: '{rounded.md}'
    rowTypography: '{typography.body}' # Subtotal and tax rows, words and amounts regular
    totalLabelTypography: '{typography.body-strong}' # "Total", bold 700, 18 px
    totalTypography: '{typography.title}' # the Total amount, 22 px bold, as the Profit (BA decision, 18 Dec 2026)
    answerRowTypography: '{typography.body}' # "Approved", "Paid" or "Paid in cash" and the date, both regular, in {colors.success}
  profit-figure:
    rowTypography: '{typography.body}' # Invoice (before tax) and Expenses, words and amounts regular
    resultTypography: '{typography.title}' # the word Profit or Loss and the amount, 22 px bold (BA decision, 18 Dec 2026)
    captionTypography: '{typography.meta}' # "Only you see the profit." under the card, grey, with the lock
    profitColor: '{colors.success}'
    lossColor: '{colors.danger}'
    expectedColor: '{colors.ink-primary}' # Expected profit removed (MVP Scope v1.1 Job profit)
  photo-slot: # out of the MVP (MVP Scope v1.1 Invoice card)
    size: 120px
    borderColor: '{colors.border-strong}'
    borderStyle: dashed
    borderWidth: 2px
    rounded: '{rounded.md}'
  photo-unavailable: # out of the MVP (MVP Scope v1.1 Invoice card)
    backgroundColor: '{colors.surface-sunken}'
    textColor: '{colors.ink-secondary}'
    typography: '{typography.meta}'
    rounded: '{rounded.md}'
  document-header:
    backgroundColor: '{colors.surface-base}'
    logoMaxHeight: 56px
    monogramSize: 48px
    monogramBackgroundColor: '{colors.primary-tint}'
    monogramTextColor: '{colors.primary}'
    businessNameTypography: '{typography.title}'
    detailsTypography: '{typography.meta}'
  pay-directly-box: # out of the MVP (MVP Scope v1.1 Customer pays the invoice)
    backgroundColor: '{colors.surface-subtle}'
    borderColor: '{colors.border-default}'
    rounded: '{rounded.lg}'
    padding: '{spacing.4}'
    phoneTypography: '{typography.amount}'
  support-footer:
    textColor: '{colors.ink-secondary}'
    typography: '{typography.meta}'
    borderTopColor: '{colors.border-default}'
  quoted-comment:
    backgroundColor: '{colors.warning-tint}'
    accentEdgeColor: '{colors.warning}'
    accentEdgeWidth: 4px
    typography: '{typography.body}'
    rounded: '{rounded.md}'
  calendar-day: # Release 2 (MVP Scope v1.1 Postponed Functionality: Month calendar)
    minSize: '{spacing.tap-target}'
    typography: '{typography.body}'
    dotSize: 8px
    dotColor: '{colors.primary}'
    todayOutlineColor: '{colors.primary}'
    selectedBackgroundColor: '{colors.primary-tint}'
  visit-card-past: # Release 2, with the day view (FR-61)
    backgroundColor: '{colors.surface-subtle}'
    textColor: '{colors.ink-secondary}'
---

## Brand & Style

This is a **tool from the van**, not software from the office. It should feel like a good clipboard: sturdy, plain, always readable, and never in the way. The users are solo tradespeople, many around 60 and not comfortable with technology, working on a phone, often outdoors (T 16:35, T 1:21:49, T 1:39:53). So the visual language favours big type, strong contrast, plain shapes and words over icons. Nothing decorative competes with the job at hand.

There are two faces:
- **In the Provider app**, the product's own quiet identity: one calm blue for actions and neutral greys for everything else.
- **On Customer pages and Documents**, the **Provider's business is the brand.** Their logo, or a monogram of their initials, and their business name sit at the top. The client wants these providers to "look more professional" (T 36:35), so the Customer should see Frank's Heating & Air, not us. The product shows up in one place only: a quiet support line at the very bottom, which FR-65 requires.

The whole direction is `[ASSUMPTION]`. The team proposed it from what the client said about the users, and the client hasn't seen it yet. Screens and flows adopted from the module-4 team's spec (`docs/tnovik-module-4/`) are drawn in **this** visual language; their visual values (17 px body, 52 px buttons, 40% disabled opacity) were not adopted.

## Colors

The palette has one action colour, four status colours and neutrals. Every text and background pair meets WCAG AA contrast (4.5:1 or more), and every non-text indicator (focus ring, input border, chip edge) meets 3:1. That matters in sunlight and for older eyes, even though the client asked for no special accessibility features.

- **Primary blue (`#1F5FBF`)** is the only colour that means "tap this". It's used for primary buttons, links, the active tab, and the "info" chip and banner family. Never for decoration. Pressed: `#174A94`. Tint: `#E8F0FC`.
- **Ink (`#14171C`)** is for body text, and **Ink secondary (`#4A5361`)** for supporting text. Lighter grey text is only for disabled controls (`#8A929E`) and never carries information.
- **Surfaces:**
  - White (`#FFFFFF`) for content.
  - **Subtle (`#F4F5F7`)** for the app background and the totals block (and, out of the MVP or Release 2, the "pay directly" box and past Visit cards).
  - **Sunken (`#E9ECF0`)** for disabled buttons, the segmented-control track and skeletons (and unavailable Photos, out of the MVP).
- **Status families.** Every status is shown as a chip with its word (see Components › Status chip). Each family has one meaning:
  - **Success green (`#1E7A3C`)**: good news or done. Approved, Paid, Completed, positive Profit.
  - **Warning amber (`#8A5A00` on `#FFF4D6`)**: something needs you. Rejected Estimate (was Not approved; E4S). Possible duplicate payment, trial countdown and payment failed are Release 2 (MVP Scope v1.1 Postponed Functionality).
  - **Danger red (`#B42318` on `#FDECEA`)**: something's wrong. Loss, destructive buttons, field errors. Also **Canceled** (Job, Estimate and Invoice): this departs from "red means something's wrong", as decided (BA decision, 24 Nov 2026). Not delivered no longer applies (nothing is emailed to Customers), and Disputed is Release 2.
  - **Info blue (primary on its tint)**: in motion. Active (MVP Scope v1.1 Job status), light blue (BA decision, 24 Nov 2026). Sent is Release 2; Scheduled and In progress are no longer Job statuses.
  - **Neutral (`#5B6472` on `#EEF0F3`)**: at rest. Pending Estimate, Pending Invoice (client meeting #4, 4 Dec 2026). Canceled is red now (above). Created and Void are no longer statuses; Refunded and Partially refunded are Release 2; Expected was removed (MVP Scope v1.1 Job profit).
- **Focus ring** is two-tone so it shows on every surface: a 3 px Ink (`#14171C`) ring outside a 2 px white (`#FFFFFF`) gap. The ink ring measures about 18:1 against white and 16:1 against Subtle. The white gap separates it from a blue button. This replaces the earlier amber ring, which failed 3:1.
- **Scrim** under sheets and dialogs: Ink at 45% opacity.

**Avoid:**
- colour as the only signal (every status also has a word, and Loss also has a minus sign);
- gradients;
- more than one accent on a screen;
- red for anything that isn't a problem (refunds are shown in ink with a minus sign, not in red). The one exception is the Canceled status, which is red (BA decision, 24 Nov 2026).

## Typography

**System fonts only:** San Francisco on iPhone, Roboto on Android, Segoe on Windows. They're familiar to the user, load instantly on a weak signal, and render well at large sizes.

| Role | Token | Use |
|---|---|---|
| Headline | `{typography.headline}` | The business name in the Home greeting, up to 2 lines (and on Profit & payments, out of the MVP) |
| Title | `{typography.title}` | Screen titles elsewhere; business name on Documents; the Total amount on Documents; the Profit or Loss line on the Job screen (BA decision, 18 Dec 2026) |
| Body | `{typography.body}` | Everything people read: list rows, form values, Customer pages |
| Body strong | `{typography.body-strong}` | Customer names in rows, key facts, toasts (BA decision, 23 Dec 2026, as built) |
| Label | `{typography.label}` | Field labels above inputs, chips, section headings, segmented controls |
| Meta | `{typography.meta}` | Dates, secondary lines, tab labels; the support footer in Release 2 (OQ-54 closed, 21 Dec 2026) |
| Button | `{typography.button}` | All buttons |
| Amount large | `{typography.amount-large}` | Only the amount on the Payment page (C-03), set to 40 px there (as built, 23 Dec 2026; was: not used in the MVP). The Total on Documents and the Job's Profit use `{typography.title}` (BA decision, 18 Dec 2026; was: amount-large). "This week you made $920.20" is out of the MVP |
| Amount | `{typography.amount}` | Amounts in rows and totals (the Payments log is out of the MVP) |

**Rules:**
- **Nothing below 16 px.**
- Sentence case everywhere; no all caps. On the Provider's screens, only the first word of a UI text starts with a capital letter, for example "Add estimate", "No estimate yet.", "Cancel job", "Delete this job?", "The profit shows once this job has an invoice." The navigation label is "Add job". Customer pages and emails keep sentence case too ("Frank's Heating & Air sent you an estimate") (BA decision, 24 Nov 2026).
- **Exception:** the tab and status names **Active**, **Completed** and **Canceled** always start with a capital letter, also inside a text, for example "Move to Active" (BA decision, 24 Nov 2026).
- The earlier rule that "Job", "Estimate" and "Invoice" always start with a capital letter on the Provider's screens (BA decision, 6 Nov 2026) is revoked (BA decision, 24 Nov 2026). In these documents' own prose, the entity names (Job, Customer, Visit, Estimate, Invoice, Expense, Profit) keep their capital.
- **Amounts** always use tabular numerals and the US format **$1,234.56** (NFR-6). A negative amount has a real minus sign: **−$45.00**.
- **Dates** are always **MM/DD/YYYY** and times are 12-hour, for example **11/06/2026, 8:00 AM–12:00 PM** (NFR-6). A weekday may go in front ("Thu, 11/05/2026") `[ASSUMPTION]`. Month headings on the Calendar (Release 2) use the month name ("November 2026").
- Line length on Customer pages is at most about 70 characters, using `{spacing.content-max}`.
- Tokens are written in px. The build converts them to `rem` (16 px = 1 rem), so the phone's large-text setting and 200% browser zoom scale everything (NFR-18).

## Layout & Spacing

- **Spacing scale:** 4 / 8 / 12 / 16 / 24 / 32 / 48 px (`{spacing.1}` to `{spacing.7}`).
  - 16 px separates related things.
  - 24 px separates groups.
  - 32 px or more separates sections.
- **Margins:** 16 px on phone (`{spacing.margin-mobile}`), 32 px on desktop (`{spacing.margin-desktop}`).
- **Layout:**
  - Single column on phone.
  - Content is capped at 640 px (`{spacing.content-max}`) on tablets and on Customer pages.
  - On desktop, the Invoice form, like the Estimate form, stays one column in the middle, with no live preview (E4S 4.1; Story 5.2; BA decision, 21 Dec 2026, as built; was: these get two columns: the Invoice editor, form plus live preview).
- **Thumb zone:** the main action always sits in the **sticky action bar** at the bottom, above the tab bar. On the Job screen the actions sit inside their parts instead, and there's no sticky bar (BA decision, 24 Nov 2026). Only Back (left) and, on the right, the **…** button on the Job screen or ✕ on forms and sheets (BA decision, 24 Nov 2026) sit in the top corners, and on the tab screens (Home, Jobs, Customers, More) the notification bell sits on the right, see Header (Epic 6 stories, 11 Dec 2026; was: there is no notification bell, Story 1.6).
- **Tap targets:** at least 48 × 48 px (`{spacing.tap-target}`), with at least 8 px between neighbours (MVP Scope v1.1 Non-functional requirements: buttons at least 48 px). One exception: the Address label choices in the Customer form (Home, Rental, Work, Other) are 40 px tall (BA decision, 23 Dec 2026, as built).
- **Density:** list rows are at least 64 px tall (`{spacing.row-min-height}`), and the app shows **fewer things, larger**. If something doesn't fit, it moves to the next screen. Text never shrinks to fit.
- **Customer pages:** on a 360 px phone, the Document header, the Total and the main button (Approve or Pay) are visible together without scrolling for a Document with up to 3 Line items. Longer Documents keep the main button in the sticky action bar `[ASSUMPTION]`.

## Elevation & Depth

The app is flat. Structure comes from white cards on a subtle grey background and from 1 px borders, not shadows. Shadows appear only on things that float above content:
- the sticky action bar: `{components.sticky-action-bar.shadow}`;
- bottom sheets: `{components.bottom-sheet.shadow}`, with the scrim;
- dialogs: the scrim only;
- toasts: a soft shadow on a white card (BA decision, 22 Dec 2026, as built; was: no shadow; their dark fill separates them).

## Shapes

- **Radii:**
  - `{rounded.sm}` (6 px) for inputs and skeleton blocks;
  - `{rounded.md}` (10 px) for buttons, banners, toasts, the segmented control, the totals block and photo slots;
  - `{rounded.lg}` (16 px) for cards, attention cards, the "pay directly" box, dialogs and the top of bottom sheets;
  - `{rounded.full}` only for status chips, the count badge and the **Add job** button in the tab bar.
- Shapes are soft but solid. Nothing is pill-shaped except chips, the badge, the blue **Add job** button (BA decision, 24 Nov 2026) and the Address label choices in the Customer form, as on the client deck (M12 slide 5; BA decision, 23 Dec 2026, as built), so a chip is never confused with another button. The Address label choices sit in one row and wrap when they don't fit; one is always selected, Home first. The selected one has a blue border, blue text and a light blue fill; the others have a grey border, and Other's border is dashed while it isn't selected.
- Photo thumbnails follow their container's radius.

## Components

Visual specs only. Behaviour, including where each component appears and when, is in EXPERIENCE.md (Component Patterns and State Patterns).

### Buttons

- **Primary button:** blue fill, white 18/600 text, 56 px tall, full width on phone, except in a form footer (below). At most one per screen, except on the Estimate and Invoice forms, where **Choose items** and **Save** are both filled blue, as on the approved mockups (E4S 4.1; BA decision, 22 Dec 2026, as built).
- **Disabled button:** `{colors.surface-sunken}` fill and `{colors.ink-disabled}` text. It always has a one-line reason **below** it in `{typography.meta}` and `{colors.ink-secondary}`, for example "Add Linda's email to send". The reason is what carries the information, so it meets AA.
- **Blocked button (Read-only mode):** Release 2 (MVP Scope v1.1 Postponed Functionality). Keeps its normal look and contrast, with a lock icon before the label. It is **not** greyed out, because tapping it still does something: it opens "Subscribe to continue".
- **Secondary button:** white with a 2 px blue border, the same size. At most one, next to a primary; the one exception is **Add new item** under the search in Choose items (EXPERIENCE.md P-13).
- **Form footer:** the New and Edit forms (Job, Visit, Expense, Customer, Item, Estimate, Invoice) and Choose items end with **Cancel** (secondary) on the left and **Save** (primary) on the right, side by side, half the width each, 12 px apart. At large text each takes a whole row, **Cancel** on top. **Save** is grey, as a disabled button, only on the Estimate and Invoice forms (with no Line items, with no Job chosen, or on an edit with no changes; Revise can be saved unchanged) and in Choose items while nothing is ticked. On the other forms it stays blue, and tapping it with a required field empty shows the errors. Settings and sign-in forms (Company profile, Tax & Time zone, Account, Sign in, Sign up, Reset password, Onboarding) have one full-width button and no Cancel (Onboarding also has the text button **Skip for now**) (BA decision, 22 Dec 2026, as built; was: the primary button full width on phone).
- **Text button:** blue text, no border, 48 px tall. Used for the Add actions under a card on the Job screen ("Add visit", "Add estimate", "Add invoice", "Add expense"), "Add phone", "Add address", "Remove" next to a phone, "Show all N expenses" / "Show fewer", "Restore" and links inside cards.
- **See all button:** blue text on a light blue fill (`{colors.primary-tint}`), as wide as the cards, at least 48 px tall, `{rounded.md}` corners: "See all jobs" on Home, with space above it so a Visit is never opened by mistake, and "See all estimates & invoices" on Notifications, pinned above the bottom menu (Story 3.8, Story 6.7; as built, 22 Dec 2026).
- **Danger button:** white with a 2 px red border and red text, in confirm dialogs, in menus ("Delete job", "Cancel job") and in edit forms ("Delete item", "Delete visit") (MI19 mockups; BA decision, 24 Nov 2026). Never a red filled button.
- **No "+" on buttons:** no button or link has a "+" sign or a plus icon in its label, including the Add actions: "Add job", "Add visit", "Add item", "Add new item", "Add customer", "Add phone", "Add address" (BA decision, 30 Nov 2026; names: BUG-029, agreed with the client, 17 Dec 2026).
- **Focus:** every focusable element shows `{components.focus-indicator}`: a 2 px white gap, then a 3 px ink ring, following the element's radius.

### Navigation

- **Tab bar** (phone and tablet): 64 px, white, top border. **Five items: Home, Jobs, Add job (in the middle), Customers, More** (MVP Scope v1.1 App navigation; M20 1:57). Each is a 24 px icon above a 16 px label. The active tab is blue, both icon and label; inactive tabs use ink-secondary. **Add job** is a blue pill button in the middle of the bar, labelled "Add job" (BA decision, 24 Nov 2026).
- **Nav rail** (desktop): the same five items in a side bar, stacked in a 96 px left rail, icon above label. The active item is blue on a blue tint.
- **Header:** on the tab screens (Home, Jobs, Customers, More) the screen title on the left in `{typography.title}`; on Home the title is today's date, for example "Mon, Nov 23". One level down, "‹ <previous screen>" on the left and the title centred in the bar; when the title doesn't fit beside the back, it moves to a row of its own, centred under the back (BA decision, 17 Dec 2026; was: the title on the left on every screen). Every screen with "‹ <previous screen>" has the same header. When the title moves to a row of its own under the back, the space above the back, between the back and the title, and under the title is the same on every such screen, about 16 px each at 360 px (BA decision, 22 Dec 2026). On the tab screens (Home, Jobs, Customers, More) the notification bell sits on the right, a 24 px line icon in a 48 px tap area, with the `count-badge` on its top right: a red dot with no number while there are new notifications, hidden with none (Notifications mockups approved by the client, 15 Dec 2026; was: white bold digits, "9+" above 9, Epic 6 stories, 11 Dec 2026). No hamburger menu and no side drawer (Story 1.6, 1 Dec 2026; was: no notification bell, Story 1.6). One level down the right side holds at most one action: **…** (More actions) on an Active or Canceled Job; the text button **Edit** on a Customer (not on an archived one), on a Pending Estimate that has no Invoice and on a Pending Invoice; elsewhere it is empty (BA decision, 22 Dec 2026, as built; was: not described). The Job screen's title is the word "Job", not the Job description: the description, up to 100 characters, would take 2–3 lines in the bar, so it comes first on the screen, in the Job card with the status (BA decision, 22 Dec 2026, as built). **Edit** opens the form of a Pending Estimate; a Rejected Estimate has no **Edit**, and its form opens from **Revise** in the action bar at the bottom: Revise is the next step after the Customer's answer, as **Generate link** is for a Pending one, and after Save the Estimate is Pending again with a new 7 days (BA decision, 22 Dec 2026, as built).
- **More menu:** two groups of `list-row`s, **Work** (Estimates & Invoices, My Items) and **Settings** (Company profile, Tax & Time zone, Account); each row a blue line icon, its name and a chevron, with no hint under the name (Story 1.6). Get paid by card and Subscription are Release 2. The **Lists** group is gone; Estimates & Invoices is one screen with two tabs (Story 4.13). Profit & payments is out of the MVP.
- **Jobs tabs:** Active / Completed / Canceled (M20 5:24–5:40), with an underline under the selected tab (BA decision, 24 Nov 2026).
- **Segmented control:** a sunken track with a white selected segment, 48 px tall. No MVP use now that the Jobs tabs are underlined (This week / This month and Profit / Payments on Profit & payments are out of the MVP).

### Lists and cards

- **List row:** at least 64 px tall. Line 1 is the name in `{typography.body-strong}`, line 2 is meta in `{typography.meta}`. The amount and status chip sit on the right, with a chevron for "opens". In the lists (Jobs, Customers, Archived customers, My Items, Estimates & Invoices, Choose job, Choose customer, Choose items) each row is its own white card: a 1 px `{colors.border-strong}` border, `{rounded.lg}` (16 px) corners and 8 px between the cards. Rows with a thin `{colors.border-default}` line between them, inside one white card with a `{colors.border-default}` border, are used only in the More menu and in the Expenses and Profit parts on the Job screen (`list-row`) (BA decision, 22 Dec 2026, as built; was: every list as rows with a thin line between them).
- **Job row** (Jobs list): the Job description in `{typography.body-strong}`, then the Customer's name, the address (the line is hidden when the Job has none), the visit date (MM/DD/YYYY) and, on its own line, the purpose of that Visit, with › on the right. A long purpose takes one line and ends with "…"; the other texts wrap and are never cut off. Completed rows show a green "Paid MM/DD/YYYY" and Canceled rows a red "Canceled MM/DD/YYYY" instead of the visit date and purpose; Active rows have no chip. No amount, no **…** button and no Estimate or Invoice status, which are Release 2 (MVP Scope v1.1 Job list view, Postponed Functionality; BA decision, 24 Nov 2026). At least 64 px tall; about 5 rows fit on a phone screen, the rest scroll.
- **Job group headings** (Jobs list, Active tab): Today, Tomorrow, Later this week, Next week, Upcoming, then the **Visits done** band at the bottom (MVP Scope v1.1 Job list view; BA decision, 24 Nov 2026; name: BA decision, 18 Dec 2026, was: Not paid). A heading is 16 px, semibold (600), in `{colors.ink-primary}`, with no fill and no line, as wide as the Job cards; 16 px above a heading and 8 px below it, to the first card (BA decision, 21 Dec 2026, as built, mockup jobs_active_360; OQ-62 closed for the headings; was: their style isn't in the sources `[OPEN — OQ-62]`). The **Visits done** band: as wide as the Job cards (inside the page's side padding, not edge to edge), with the cards' rounded corners, `{colors.warning-tint}` fill, 12 px padding above and below, and "Visits done" in bold (Customer history_Mockups_2026.12.18.pdf; BA decision, 18 Dec 2026; was: a strip across the whole column).
- **Document card** (Estimates & Invoices, both tabs): a list card (as **List row**) with four lines: the Job title in `{typography.body-strong}` on the left and the Total in `{typography.body-strong}` on the right; the Customer's name in `{typography.meta}`; the Job's address in `{typography.meta}`, ink-secondary, only if set; the number and the created date, "E-0001 · MM/DD/YYYY" or "I-0001 · MM/DD/YYYY", in `{typography.meta}`, ink-secondary, with the status chip on the right; › on the right of the card. At large text the Total moves under the title and the chip under the number. The cards are grouped by the created date, newest first, under headings in `{typography.label}`, as the Job group headings: "Today", "Yesterday", then "Wed, Nov 25" ("Wed, Nov 25, 2025" for another year); inside a day, by number, newest first (Stories 4.13, 5.5; BA decision, 22 Dec 2026, as built; was: not described).
- **Attention card** ("Needs you"): **out of the MVP** (MVP Scope v1.1: not in the scope). Was: on the Jobs home, a white card with a 4 px left edge in the family colour, one sentence in 18 px naming the person and the amount, and one text button to act. The edge colour follows the event:

  | Event | Edge |
  |---|---|
  | Estimate approved, Invoice paid online | `{colors.success}` |
  | Estimate rejected, Possible duplicate payment, Payout account restricted | `{colors.warning}` |
  | Email not delivered, Disputed | `{colors.danger}` |
  | Refunded, Partially refunded | `{colors.neutral-chip}` |

- **Visit card:** two layouts (BA decision, 30 Nov 2026; was: one card for Home, Job detail and the New Job form, BA decision, 25 Nov 2026).
  - **Job detail and the New Job form:** the date and the time window in `{typography.body-strong}` on the first line, for example "11/30/2026, 9:00 AM–10:00 AM": always the date, never "Today" or "Tomorrow", also for today's Visit; the purpose in `{colors.ink-secondary}` below it, wrapping onto more lines and never cut off; › at the far right. A Visit whose end time is earlier than its start time ends on the next day and has no mark, for example "12/01/2026, 10:00 PM–1:00 AM" (BA decision, 30 Nov 2026).
  - **Home** (the list of Visits for the next 3 days): on the left, the day in `{colors.primary}` ("Today", "Tomorrow", or the weekday and date, for example "Fri, Nov 27"), the start time in `{typography.body-strong}` below it, for example "8:00 AM", and the end time in `{typography.meta}` below that, for example "–12:00 PM"; a thin vertical line; › at the far right. The right side shows three lines: the purpose in `{typography.body-strong}`, then the Customer's name and the address, for example "Linda Brown · 14 Oak St, Austin", in `{typography.meta}`, then the Job description in `{colors.primary}` bold. The purpose and the "Customer · address" line are shown in full and wrap; the Job description takes one line and a longer one ends with "…" (BA decision, 25 Nov 2026). A Visit that ends the next day has no mark (BA decision, 30 Nov 2026). A Visit that started the day before and is still going on after midnight shows "Overnight" on the left instead of the day, with its time, for example "10:00 PM–1:00 AM", and is first in the list (BA decision, 1 Dec 2026).
  - Earlier: a `card` showing the time window in `{typography.body-strong}`, then Customer, Address, purpose and Job title in `{typography.meta}` (BA decision, 22 Dec 2026; was: Visit type), and the Job status chip on the right. The past style, `{components.visit-card-past}` for Visits of Completed and Canceled Jobs (a subtle fill and ink-secondary text, with the chip still showing its word), came with the day view (FR-61) and is Release 2.
- **Line item row** (Estimate and Invoice editors): looks like a My Items row, so the Provider sees the same thing everywhere: the round Type badge on the left, **S** for Service or **M** for Material; the item name in bold with the price below it; and the tax status chip, Taxable or Not taxable, on the right (MI19 Note). In the Estimate form the tax chip sits under the price, and each row has a − / + stepper (− inactive at 1) and a ✕ in its top-right corner above the stepper; the name, price and tax status aren't edited in the row (E4S 4.2). There's no helper text under the price: only the quantity changes in the row (Stories 5.1, 5.7; BA decision, 22 Dec 2026, as built; was: in an Invoice, when the Provider changes a Line item, a grey helper text under its price reads "Changes in this invoice are not transferred to My Items.", MI19 Note). On the form the quantity sits in the − / + stepper; a saved row shows "$65.00 × 2" with the tax label at the right end of that line; no line total is shown (E4S 4.2; BA decision, 21 Dec 2026, as built; was: where the quantity and the line amount sit is open, OQ-62).
- **Overlap warning** (Visit sheet): an inline `banner-warning` under the time fields, one line, for example "You have another visit 10:00 AM–12:00 PM that day." It's shown when another Visit that day (on any Job) overlaps the chosen time; saving is still allowed (BA decision, 24 Nov 2026).
- **Payments log row:** **out of the MVP** (MVP Scope v1.1: not in the scope; fees and refunds are Release 2). Was: line 1 is the Customer and Invoice number; line 2 is the date, the method (Card) and "Fee $4.65" when there is one. The amount sits on the right in `{typography.amount}`. Refunds show **−$45.00** in ink, with the word "Refund" in line 2. They are never red.

### Status chip

A pill with a word, 16/600, in one of five families. It always shows the word; a dot alone is never enough. When a Document has both a status and a marker or flag, two chips sit side by side, status first.

| Object | Word on screen | Family |
|---|---|---|
| Estimate | Pending (was Draft; E4S) | `{components.chip-neutral}` |
| | Approved | `{components.chip-success}` |
| | Rejected (was Not approved; E4S) | `{components.chip-warning}` |
| | Canceled | `{components.chip-danger}` (BA decision, 24 Nov 2026) |
| | Sent: Release 2 (MVP Scope v1.1 Postponed Functionality) | `{components.chip-info}` |
| Invoice | Pending (was Draft; client meeting #4, 4 Dec 2026) | `{components.chip-neutral}` |
| | Rejected (client meeting #4, 4 Dec 2026) | `{components.chip-warning}` |
| | Paid | `{components.chip-success}` |
| | Canceled (was Void; MVP Scope v1.1 Invoice status) | `{components.chip-danger}` (BA decision, 24 Nov 2026) |
| | Sent: Release 2 (MVP Scope v1.1 Postponed Functionality) | `{components.chip-info}` |
| Job (MVP Scope v1.1 Job status) | Active (replaces Created, Scheduled and In progress) | `{components.chip-info}`, light blue (BA decision, 24 Nov 2026) |
| | Completed | `{components.chip-success}`, green |
| | Canceled | `{components.chip-danger}`, red: this departs from "red means something's wrong", as decided (BA decision, 24 Nov 2026) |
| Version marker (FR-28) | Not delivered: no longer applies, nothing is emailed to Customers (MVP Scope v1.1 Send an estimate) | `{components.chip-danger}` |
| Paid-Invoice flag (FR-53, FR-54): Release 2 (MVP Scope v1.1 Postponed Functionality) | Refunded | `{components.chip-neutral}` |
| | Partially refunded | `{components.chip-neutral}` |
| | Disputed | `{components.chip-danger}` |
| | Possible duplicate payment | `{components.chip-warning}` |
| Profit label (FR-58) | Expected: removed, no profit forecast (MVP Scope v1.1 Job profit) | `{components.chip-neutral}` |

The payment method isn't a chip. It's meta text after the Paid chip. The MVP methods are the link (simulated payment) and cash (MVP Scope v1.1 Invoice status); on the Invoice the row under Total reads "Paid MM/DD/YYYY" for the link and "Paid in cash MM/DD/YYYY" for cash (FR48; client meeting #4, 4 Dec 2026, slide 10; OQ-51 closed; BA decision, 21 Dec 2026, as built; was: the wording, for example "Paid · Cash · {date}", is open). The status of the Estimate and Invoice on the Job row is Release 2 (MVP Scope v1.1 Postponed Functionality). On the Job screen, the Job chip sits on the Job card to the right of "Created MM/DD/YYYY", and the Estimate and Invoice chips sit in their parts. On the Estimate and Invoice screens the status chip sits above the document card, outside it: the card shows what the Customer sees, and the status is for the Provider only (BA decision, 22 Dec 2026, as built). On the Jobs list, Active rows have no chip; Completed rows show a green "Paid MM/DD/YYYY" and Canceled rows a red "Canceled MM/DD/YYYY". The statuses and their colours are defined in one place, so they can change without touching every screen (BA decision, 24 Nov 2026). The Job colours and Canceled in red are a BA decision (24 Nov 2026); the rest of the family mapping is `[ASSUMPTION]`.

### Feedback

- **Banner:** a full-width tinted block at the top of the content, with a 24 px icon, one sentence and one or two actions. It isn't dismissible while the problem lasts. Variants:
  - `banner-info` (blue): "Confirm your email to send documents." with **Resend confirmation**; "A new version is ready." with **Reload**; on the Customer's page, "This estimate was just updated." / "This invoice was just updated." in bold, "Refresh the page to see the latest version." under it, and **Refresh**; "Eastern Time is set by default. Please select the correct Time zone in Settings." on Tax & Time zone; on the sign-in screens, "Please sign in again. Your drafts are saved.", "We've sent a link to reset your password." and "If your email needs confirming, we've sent a new link.". (Trial countdown is Release 2.)
  - `banner-warning` (amber): "This was changed on another device. Reload to see the latest." with **Reload**, on the forms and on the Job screen; the reason a Job can't be deleted now, on the Job screen; the duplicate phone on the Customer form, with **Choose {name}** (from Choose customer) or **Open existing customer**, and **Save anyway**; "This customer has a job now and can't be deleted. You can archive instead."; the Visit overlap under End time; the chosen Customer that's gone, on Choose customer. (Payment failed and Payout account restricted are Release 2.)
  - `banner-danger` (red): couldn't save, delete or load, with **Try again**, for example "Couldn't save. Check your signal and try again. Nothing you typed is lost."; "We can't find that. It may have been deleted." and "Some fields are not filled in correctly. Check them and try again.", with no action; a Visit that is over while its form is open; errors on the sign-in screens, for example "We couldn't find an account with that email." with **Create an account**; "Couldn't pay." on the Payment page.
  - `banner-neutral` (grey): "This customer is archived." on an archived Customer's card, with the archive icon and **Restore**. There's no older-Version banner: one link always shows the latest version (OQ-48 closed). (Read-only mode is Release 2.) A canceled Job has no banner: the red Canceled chip shows the status (BA decision, 24 Nov 2026).
  (BA decision, 22 Dec 2026, as built; was: info only for email-not-verified, warning only Release 2, neutral not used.)
- **Banner actions** (BA decision, 2 Dec 2026): each action is a blue text link with no border and no fill, on the left under the sentence, lined up with the text, not with the icon. With two actions, they go one under the other, for example "Open existing customer" and "Save anyway" in the duplicate phone warning.
- **Search field** (BA decision, 2 Dec 2026): every search field looks the same:
  - a label above it, "Search …", for example "Search customers", "Search items";
  - a grey hint in the empty field that says what can be searched, for example "Name or phone", "Item name";
  - a magnifier on the left, always shown;
  - a clear button (a cross) on the right, shown only when the field has text;
  - the magnifier and the cross are the same size (20 px), colour and line width; the cross has no circle and no fill, it sits on the white field;
  - a tap on the cross empties the field and shows the full list again; the cursor stays in the field;
  - the cross has a tap area of at least 48 px.

  This applies to Customers, Archived customers, Choose customer, My Items and Choose items. On Jobs only the magnifier and the cross follow it for now; its label and hint stay as they are.
- **Bottom sheet title** (team decision, 15 Dec 2026): every bottom sheet has a thin 1 px `{colors.border-default}` line under its title, across the full width of the sheet, so all sheets look the same: the form sheets (New job, Edit (the Job; BA decision, 21 Dec 2026; was: Edit job), New visit, Edit visit, New customer, New item, Edit item), the pickers (Choose items, Choose job) and the compact sheets (the My Items row menu, the Job **…** menu and the Customer's "What would you like changed?" sheet).
- **Title alignment** (BA decision, 21 Dec 2026; mockups: `qa/bugs/epic-2/2.4-my-items/bug-2.4-title-alignment-mockups.pdf`): one rule for every title. The title is on the left everywhere: the tab screens, every bottom sheet (the form sheets, the pickers and the compact menus), the confirm dialogs and the sign-in screens (Sign in, Sign up, Reset password, Welcome). It is centred only where "‹ <previous screen>" is on the left (see **Header**); when it doesn't fit beside the back, it moves to a row of its own, centred under the back. The title is bold, at the size that kind of screen already uses. On a sheet a long title stays on one line before ✕. (was: the My Items row menu and the Job **…** menu had the title centred, at 18 px semi-bold; the Choose customer screen had its title on the left under "‹ New job")
- **Toast:** a white card with a soft shadow, `{rounded.md}`, the full width of the page column (`{spacing.margin-mobile}` from each edge on a phone), at the bottom above the sticky action bar; 6 seconds; never a button or link. The same toast everywhere in the app:
  - the text in `{typography.body-strong}`, at the left, in the middle of the card from top to bottom: `{spacing.3}` (12 px) above and below it, `{spacing.4}` (16 px) at the sides;
  - a 24 px icon, 12 px before the text, on the first line: level with the text on one line, at the top on two lines;
  - the icon says what happened, and every toast has one: a green circle with a check (`{colors.success}`) when the action is done ("Saved.", "Link copied.", "Saved to My Items.", "{name} restored."); a blue circle with "i" (`{colors.primary}`) when it wasn't done because something changed on another device ("This job already has an estimate.", "That job can't take an estimate any more. Choose another job.", "This estimate can't be changed any more."); an amber circle with "!" (`{colors.warning}`) when there is no signal ("Couldn't open. Check your signal and try again.", "Couldn't load. Check your signal and try again.").
  (Toast design_For approval_2026.12.23.pdf, Toasts_All with recommendations_2026.12.23.pdf; BA decision, 23 Dec 2026; was: a green check icon before the text, left out where it doesn't fit, and in the app the icon centred on the text; BA decision, 22 Dec 2026, as built from the Estimate mockups, E4S 4.2; before: a dark ink block with white 18 px text, text only.)
- **Banner or toast** (BA decision, 23 Dec 2026): a banner when the screen or the form can't show or save its content until the problem is solved; it stays, with **Try again** or **Reload**. A toast when one tap didn't work or was refused and nothing on the screen is blocked: it goes by itself and has no button. With no signal the screen stays as it was and the Provider taps again; when something changed on another device the app has already opened the screen that fits, for example the Job. For example "Couldn't load. Check your signal and try again." is a red banner with **Try again** when a form or a screen didn't load, and a toast when **Choose {name}** in Choose customer didn't load that Customer.
- **Confirm dialog:** a centred white panel on a 35 % `{colors.scrim}`, radius 18 px. A bold 17 px title, one line of body text 13.5 px in `{colors.ink-secondary}`, then two buttons.
  - *Destructive actions (delete, cancel):* the two buttons are stacked, full width, 46 px tall, radius 12 px: the keep button on top, filled `{colors.primary}` with white bold text and in focus (for example "Keep item", "Keep invoice", "Keep estimate"), and the action below it, white with a 2 px `{colors.danger}` border and bold `{colors.danger}` text (for example "Delete") (MI19 mockups; client meeting #4, 4 Dec 2026; BA decision, 7 Dec 2026). Was: side by side, keep button on the left.
  - *Other confirmations:* the action (primary) on top and "Not yet" (secondary) under it.
- **Type badge:** a 34 px circle with a bold 15 px letter: **S** for Service in `{colors.warning}` on `{colors.warning-tint}` (amber), **M** for Material in `{colors.primary}` on `{colors.primary-tint}` (blue). The same colours everywhere the badge appears: My Items, the Item picker, the Estimate and Invoice forms, the saved Estimate and Invoice screens and the Customer's page (BA decision, 9 Dec 2026; was: both blue, MI19 mockups). It sits on the left of the row; on a highlighted or selected row the circle turns white and the letter keeps its colour.
- **Tax status chip:** a `{rounded.full}` label in `{typography.meta}` with no outline and the same padding as the status chips (`{spacing.1} {spacing.3}`): **Taxable** in `{colors.success}` on `{colors.success-tint}` (green), **Not taxable** in `{colors.neutral-chip}` on `{colors.neutral-tint}` (grey). The same chip, the same size, in My Items and Choose items rows, in Line item rows on the Estimate and Invoice forms and screens, and on the Customer's pages (UX-DR20, BA decision, 9 Dec 2026; Story 5.9).
- **Row menu (three-dot button):** three vertical dots in `{colors.ink-secondary}` on the right of a My Items row, a 48 px target with an accessible name. While its menu is open, the dots sit on a 34 px `{colors.primary-tint}` circle and the row gets a 2 px `{colors.primary}` border. The menu is a white bottom sheet, radius 22 px, with no grab handle (BA decision, 10 Dec 2026), the item name as a bold 18 px title and full-width 52 px buttons, radius 12 px: **Edit** filled `{colors.primary}`, **Delete item** white with a 2 px `{colors.danger}` border and `{colors.danger}` text (MI19 mockups).
- **Pressed or selected row:** fill `{colors.primary-tint}` and a 2 px `{colors.primary}` border (MI19 mockups).
- **Selection mark (Item picker):** a 24 px square checkbox, radius 6 px, on the right of the row: empty with a 2 px `{colors.ink-secondary}` border when not selected; filled `{colors.primary}` with a white check mark when selected; the same checkbox as **Save to My Items** in the New item form (E4S 4.2; was: a 24 px circle with a 2 px `{colors.border-default}` ring, MI19 mockups).
- **Helper text:** grey 12.5 px text in `{colors.ink-secondary}` directly under the field card (MI19 mockups).
- **Delete item button (Edit item form):** full width, 52 px, white with a 2 px `{colors.danger}` border and `{colors.danger}` text, above the sticky Save bar (MI19 mockups).
- **Generate link / Copy link control** (Estimate and Invoice): the Provider generates the Customer link and copies it to share outside the app (MVP Scope v1.1 Send an estimate, Send an invoice). **Generate link** is the main button at the bottom. After it, **Copy link** (primary, with the copy icon) takes its place, with the line "The link works until MM/DD/YYYY." centred above it in meta, ink-secondary, with a link icon; when the link expires, **Generate link** comes back. Copy link shows the toast "Link copied." above the buttons for 6 seconds (E4S 4.6; client meeting #4, 4 Dec 2026; BA decision, 21 Dec 2026, as built; was: its look and the link-copied message aren't in the sources, OQ-62).
- **Paid in cash** (Invoice): a full-width secondary (outlined) button under Total on every Pending Invoice, also after **Generate link**; it opens the pop-up "Paid in cash?" with **Yes, paid** (primary) and **Cancel**. A Paid Invoice shows a "Paid in cash MM/DD/YYYY" or "Paid MM/DD/YYYY" row under Total, in green; the words and the date regular, not bold (MVP Scope v1.1 Invoice status; client meeting #4, 4 Dec 2026; BA decision, 7 Dec 2026; regular date: BA decision, 18 Dec 2026).
- **Send confirmation sheet:** **out of the MVP**: Documents aren't emailed (MVP Scope v1.1 Send an estimate, Send an invoice). Was: a bottom sheet with:
  - the title "Send Estimate E-0001?" or "Send Invoice I-0001?";
  - the recipient's email in `{typography.body-strong}`;
  - the Total in `{typography.amount-large}`;
  - a primary **Send** and a secondary **Not yet**.
- **Skeleton:** blocks in `{colors.surface-sunken}` in the shape of the content, with no shimmer when reduced motion is set.
- **Empty state** (a list with nothing in it): centred in the column, well below the top of the content. A 24 px line icon in `{colors.ink-secondary}` in a 64 px `{colors.neutral-tint}` circle: the section's own icon, as in the tab bar or the More menu (Jobs and Choose job: `jobs`; Customers and Choose customer: `customers`; Archived customers: `archive`; My Items and Choose items: `tag`; Estimates & Invoices: `file-text`; Notifications: `bell`). Then the title in `{typography.title}`, a sentence with a full stop ("No customers yet."), and under it one line in body, `{colors.ink-secondary}`, that says how something gets there ("Tap Add job to create one."). The screen's add button stays where it always is (BA decision, 22 Dec 2026, as built; the Estimates & Invoices and Choose job icons: BA decision, 22 Dec 2026; was: no icon).
- **Lock line:** a grey line with a lock in front, for something that only the Provider sees or that can't be changed. There are five: "Only you see these notes." under the Notes field in the New customer and Edit customer forms, whose label is "Notes"; "Only you see these notes." under the Notes block on the Customer card, whose heading is "Notes"; "Only you see the profit." under the Profit part; "To change this estimate, delete the invoice first." on the Estimate screen; "This visit is over. It can't be changed." in the Visit. Every lock line looks the same: the text in `{typography.meta}`, `{colors.ink-secondary}`; the same lock icon, 16 px, growing with the text size; 4 px between the lock and the text; when the text wraps, the lock stays on the first line. No background and no border. Under the Notes field, from 900 characters, the counter "912 / 1,000" sits on the same line, on the right; a field error goes under that line (Lock lines_Mockups_2026.12.23.pdf; BA decision, 23 Dec 2026; was: the lock 16, 18 or 20 px, centred on a wrapped line, "Notes · only you see these" as the heading of the Notes block and "Notes (only you see these)" as the field label).
- **Upload progress:** out of the MVP, with Photos (MVP Scope v1.1 Invoice card). Was: a 32 px ring in `{colors.primary}` over the photo. A failed upload shows a `chip-danger` "Didn't upload" and a "Try again" text button.

### Documents and money

- **Document header** (Customer pages, the Estimate form and the Estimate screen, which look like the Customer's page: E4S 4.1, 4.6), in this order:
  1. The Provider's logo (max 56 px tall), or a 48 px initials monogram in `{colors.primary-tint}` with `{colors.primary}` letters.
  2. The business name in `{typography.title}`.
  3. The phone numbers and the address if set (FR-4). On the Customer's page each business phone is a tappable link: blue, with the phone icon, in `{typography.label}`, with a 48 px tap target. On the Provider's screens (the Estimate and Invoice screens and forms, the Company profile preview) the phones are plain text in `{typography.meta}`, ink-secondary. The Customer's phone in the For block is plain text everywhere (BA decision, 22 Dec 2026, as built).
  4. A divider.
  5. The Document title and number in `{typography.title}`: "Estimate E-0001" or "Invoice I-0001".
  6. "Created 10/27/2026" in meta, plus "Due on receipt" on Invoices: "Created 11/21/2026 · Due on receipt" (FR-40; E4S; client meeting #4, 4 Dec 2026).
  7. The Job title in `{typography.body-strong}` (E4S 4.1, 4.6, 4.7; BA decision, 21 Dec 2026, as built; was: not in this list).
  8. The Customer block: a light grey panel (`{colors.surface-subtle}`, `{rounded.md}`, 16 px padding) with no border: the label "For" in `{typography.meta}`, ink-secondary; the Customer's name in bold on its own line; then the Job's address and the Customer's first phone, each in `{typography.body}` and only if set (FR26, FR38). Under the panel, the label "Items" in `{typography.meta}`, ink-secondary, above the Line items. On a form opened from the Estimates & Invoices list before a Job is chosen, the panel is white with a dashed `{colors.border-strong}` edge, keeps the label "For" and says "Customer's data appears after Job is chosen." in grey (MVP Scope v1.1 Estimate card, Invoice card; BA decision, 22 Dec 2026, as built; was: "For Linda Moore" on one line).

  With no logo and no business name (the Provider tapped **Skip for now** and hasn't saved the Company profile yet), items 1–4 aren't shown. The Customer's pages and the Estimate and Invoice screens start with item 5. The Estimate and Invoice forms (New, Edit, Revise) show in their place the grey line "Your business name and logo appear after you add them in Company profile." in a white panel with a dashed border, as the empty For block, with no link. The header is taken from the current Company profile, so once it is saved the name and logo show on every Document (Empty company block_2026.12.22.pdf; BA decision, 23 Dec 2026; was: an empty monogram square and a divider).

  MVP Scope v1.1 lists the header as the provider name, phone number and address, and the Customer info as name, address and phone. Whether the Provider's logo and email stay in the header and whether the Customer's email is dropped are open `[OPEN — OQ-57]`.
- **Line items on Customer pages:** each Line item shows its S / M mark and whether it's taxable (MVP Scope v1.1 Estimate card, Invoice card). A row looks like a saved row on the Estimate and Invoice screens: the round S or M badge, the name, then "$65.00 × 2" with the Taxable or Not taxable label at the right end of that line; no line total (E4S 4.7; Story 5.9; BA decision, 21 Dec 2026, as built; OQ-62 closed for it; was: the look isn't in the sources).
- **Totals block:** a subtle grey panel. Subtotal and tax rows (with the tax name and %) in `{typography.body}`, words and amounts regular, the amounts right-aligned. Then a divider, the word **Total** in `{typography.body-strong}` at weight 700 (18 px) and the Total amount in `{typography.title}` (22 px bold), right-aligned, as the Profit amount on the Job screen. On the Provider's screens, under Total, "Approved" (Estimate) or "Paid" / "Paid in cash" (Invoice) with the date on the right, both in `{typography.body}`, regular, in {colors.success} (Job screen_Profit block_2026.12.18.pdf; BA decision, 18 Dec 2026; was: rows in amount, the Total in amount-large, "Approved on" and the date in bold). One shared block: the Estimate and Invoice screens, the forms and the Customer's pages; the Customer's pages have no row under Total.
- **Customer action buttons** (C-01, C-02): At the bottom, side by side, half the width each: **Reject**, a secondary (outlined) button, on the left, and on the right a primary button: **Approve** on C-01, **Pay $150.00** on C-02, with the amount in the label. At large text each takes a whole row, **Reject** on top (client meeting #4, 4 Dec 2026, as built). **Approve** opens the pop-up "Approve this estimate?" with **Yes, approve** and **Not yet**; **Reject** opens a bottom sheet "What would you like changed?" with a required comment and **Send** (E4S 4.8, 4.9; BA decision, 21 Dec 2026, as built; was: after the first tap, the confirming button, "Yes, approve" or "Send to Frank", replaces it in the same spot). **Pay $150.00** opens the Payment page with **Pay** and **Cancel** (MVP Scope v1.1 Customer pays the invoice).
- **Customer's answer block** (C-01, C-02): once the Customer has answered, a block above the Document and no buttons at the bottom. Approved or paid: a green block in `{colors.success-tint}` with a check in `{colors.success}`: "You approved this estimate on MM/DD/YYYY.", "You paid this invoice on MM/DD/YYYY." (paid online) or "You paid this invoice in cash on MM/DD/YYYY." (Paid in cash) (BA decision, 22 Dec 2026; was: "Paid MM/DD/YYYY."). Rejected: an amber block in `{colors.warning-tint}` with a 4 px `{colors.warning}` left edge and no icon: "You rejected this estimate on MM/DD/YYYY." or "You rejected this invoice on MM/DD/YYYY.", without the comment. Text in `{typography.body-strong}`, radius `{rounded.md}` (client meeting #4, 4 Dec 2026, as built).
- **Payment page** (C-03, simulated): a simple page with **Pay** and **Cancel** (MVP Scope v1.1 Customer pays the invoice). It shows the title "Payment"; a card with the business name, "Invoice I-0001 · <Job title>", "Amount to pay" and the amount in `{typography.amount-large}`, and the lines "This is a test payment." and "No real money is charged."; **Cancel** and **Pay** at the bottom; if the payment fails, a red banner "Couldn't pay." "Check your signal and try again." shows on top and **Pay** becomes **Try again** (Story 8.2; BA decision, 21 Dec 2026, as built; was: its look and texts aren't in the sources, OQ-62).
- **"Pay directly" box:** **out of the MVP**: every Invoice link has **Pay {total}**, which opens the Payment page (MVP Scope v1.1 Invoice (Customer's flow)). Was: on C-02, when online payment isn't offered, a subtle panel with "Pay Frank's Heating & Air directly", the phone number as a large tappable link in `{typography.amount}`, and a "Call" secondary button.
- **Message-only Customer page** (C-04): the whole page is one white card centred in the screen, with a 1 px `{colors.border-default}` border and `{rounded.lg}` corners, and nothing else: no Document header, no prices and no phone. In the card, an icon, then a bold title: "This link has expired." with a grey timer icon; "This estimate was canceled." / "This invoice was canceled." with a red ban icon; "Couldn't load." with a red alert icon, the grey line "Check your signal and try again." and an outlined **Try again** button. There's no support footer in the MVP (BA decision, 21 Dec 2026; was: the support footer still shows). (E4S 4.7; BA decision, 7 Dec 2026; BA decision, 22 Dec 2026, as built; was: the Document header with business details, one sentence in `{typography.title}` and one in body, and a tappable phone number.)
- **Support footer** (Release 2, with the Admin tool: Customer pages in the MVP have no support footer; FR-65; BA decision, 21 Dec 2026; closes OQ-54, option b; was: on every Customer page): one line in `{typography.meta}`, ink-secondary, above a top border: "Problem with this document? Contact support@{product domain}." It is the only place the product appears `[ASSUMPTION — UX-2]`.
- **Quoted comment** (the Customer's rejection comment, pinned in the Estimate editor and Document view): an amber-tinted block with a 4 px amber left edge. "Linda asked:" in `{typography.label}`, then her words in body, shown as plain text.
- **Profit figure:** a white card with rows in `{typography.body}`, words and amounts regular, a divider under each row, then the result: the word "Profit" and the amount both in `{typography.title}` (22 px bold), green; a Loss is the same size, only red. The rows are "Invoice (before tax)" with the Invoice total without the sales tax, and "Expenses" with the Total of Expenses (MVP Scope v1.1 Job profit; Epic 6 stories, 11 Dec 2026). The card ends with the result row, with no divider under it. Under the card, not in it, a caption: a lock icon and "Only you see the profit." in `{typography.meta}`, grey, the same lock pattern as "Notes · only you see these" on the Customer card (BA decision, 25 Nov 2026; caption under the card: Job screen_Profit block_2026.12.18.pdf, BA decision, 18 Dec 2026; was: the last row of the card). ("Invoiced, after refunds" and "Payment fees" are Release 2.) The Profit comes from the Invoice only, in any Invoice status; an Estimate is never used (client remark, 10 Dec 2026).

  | Case | What the Profit part shows |
  |---|---|
  | Invoice (Pending, Rejected or Paid), positive | "Profit $100.00", large, in green; no `Expected` label or chip: there's no profit forecast (MVP Scope v1.1 Job profit) |
  | Expenses larger than the Invoice total before tax | "Loss −$20.00", in red, with the minus sign and the word |
  | Invoice, no Expenses | Expenses $0.00; the Profit is the whole Invoice before tax |
  | No Invoice (nothing yet, only an Estimate or only Expenses) | Only the line "The profit shows once this job has an invoice.", grey, in a white card as the other empty parts; no rows and no result line (Epic 6 stories, 11 Dec 2026; card: Job screen_Empty sections_2026.12.18.pdf, BA decision, 18 Dec 2026) |
  | Canceled Job | Only the line "Profit isn't counted for a canceled job.", grey, in a white card as the other empty parts; no rows, no Profit and no Loss (Epic 6 stories, 11 Dec 2026; card: BA decision, 18 Dec 2026) |

- **Expenses part** (Job screen, after the Invoice): a card with one `list-row` per Expense, the name on the left and the amount with › on the right, the newest at the bottom, then a **Total** row in bold. With more than 3 Expenses only the 3 newest show, with the text button "Show all N expenses ⌄" ("Show fewer ⌃" when open). **Add expense** is a text button under the card, left-aligned, as **Add visit**; with no Expenses the part shows "No expenses yet." in a white card, as the empty Estimate and Invoice parts (Epic 6 stories, 11 Dec 2026; card: BA decision, 18 Dec 2026; was: grey text with no card, 15 Dec 2026).
- **Empty part (Job screen):** when the Estimate, Invoice, Expenses or Profit part has nothing to show, its one line ("No estimate yet.", "No estimate." (a Job with an Invoice added with no Estimate; no link under the card), "No invoice yet.", "No expenses yet.", "The profit shows once this job has an invoice.", "Profit isn't counted for a canceled job.") is grey `{colors.ink-secondary}` text in `{typography.body}` inside a white card with the same border, radius and side padding as the other cards of the Job screen, vertically centred; the text wraps inside the card. The part's Add link (**Add estimate**, **Add invoice**, **Add expense**) is under the card, left-aligned, as **Add visit** (Job screen_Empty sections_2026.12.18.pdf; BA decision, 18 Dec 2026; was: grey text with no card).
- **Notification card** (Notifications screen): a white card with one sentence in `{typography.body}`, for example "Linda Brown approved estimate E-0001 · $187.43", the Job title and the time ("Today, 9:14 AM") in `{typography.meta}`, and for a rejection the start of the comment on one line; regular text, no dot, not tappable. **See all estimates & invoices** is a light blue button across the screen, as See all jobs on Home, pinned above the bottom menu (Notifications mockups approved by the client, 15 Dec 2026; was: unread rows bold with a blue dot).

- **Version view banner:** out of the MVP scope, with the Status timeline (BA decision, 22 Dec 2026; OQ-48 closed; was: `banner-neutral` on top of an older Version: "Version 1 · sent 10/27/2026, 4:12 PM · read only"; no sticky action bar on this view).
- **Photos:** **out of the MVP** (MVP Scope v1.1 Invoice card: "Add photos – Out of scope").
  - **Before and After slots** in the Invoice editor: 120 px squares with a dashed border and the label under them. When filled, a slot shows the photo with "Replace" and "Remove" text buttons.
  - **"Add more"** shows extra photos as a 3-column grid of the same squares, with a counter "4 of 10".
  - **On C-02**, Photos show as a 2-column grid of full-width squares, each with its label.
  - A Photo that can no longer load (NFR-12) shows `{components.photo-unavailable}`: a sunken square with "Photo no longer available".
- **Calendar month:** **Release 2** (MVP Scope v1.1 Postponed Functionality: Month calendar). Day numbers in 18 px in a 7-column grid, each cell at least 48 px. A busy day has an 8 px `{colors.primary}` dot below the number. Today is outlined in `{colors.primary}`, and the selected day has a blue tint.
- **… menu (Job screen):** replaces the Job status control. A **…** button at the top right of the Job screen; a Completed Job has no **…** button. It opens a bottom sheet with the Job description at the top. Active Job: **Edit** filled `{colors.primary}`, **Delete job** (only when allowed) and **Cancel job** white with a 2 px `{colors.danger}` border and `{colors.danger}` text, and **Back to job** outlined. Canceled Job: **Move to Active** and **Back to job** only (BA decision, 24 Nov 2026). The Job status shows as a chip on the Job card, to the right of "Created MM/DD/YYYY".

## Do's and Don'ts

| Do | Don't |
|---|---|
| One blue primary button per screen, in the sticky bar | Two filled buttons side by side, or floating action buttons |
| A word next to every icon | Icon-only buttons, except Back, the three-dot button on My Items rows, the **…** button on the Job screen and ✕ on forms and sheets, which have accessible names (BA decision, 24 Nov 2026) |
| Status = chip word + colour family from the table | Coloured dots, colour-only states, or new chip colours per status |
| 18 px body, 16 px minimum, scaling with the phone's text size | Small grey hint text that carries information |
| Dates as 11/06/2026, amounts as $1,234.56, negatives as −$45.00 | "Nov 6", "6/11", or red for refunds |
| The Provider's logo, name and phones lead on Customer pages; our support line sits in the footer | Our product logo, ads or upsells on Customer pages |
| Plain numbers for money, with tabular numerals | Charts, sparklines or gauges in Profit & payments |
| White cards on light grey, 1 px borders | Heavy shadows, gradients, glassy effects |
| Blocked (Read-only) buttons keep their contrast and show a lock (Release 2) | Greying out buttons that still respond to a tap |
| High contrast that works in sunlight | Low-contrast "elegant" greys. Dark mode: requested by the client (M12 D9), Release 2 (MVP Scope v1.1 Postponed Functionality; M20 17:42); only the light tokens exist until then |
