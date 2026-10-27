---
name: Solo Service Provider App (working title)
description: A sturdy, plain, high-contrast work tool for solo service providers, mostly used on a phone outdoors by people around 60. The Provider's own brand leads on everything a Customer sees.
status: draft
created: '2026-10-27'
updated: '2026-10-27'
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
  focus-ring: '#F5A524'
typography:
  font-family:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
  headline:
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.5
  body-strong:
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.5
  label:
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
  meta:
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.4
  button:
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.2
  amount-large:
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.2
    note: 'tabular numerals (font-variant-numeric: tabular-nums)'
  amount:
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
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
  content-max: 640px
components:
  button-primary:
    background: '{colors.primary}'
    background-pressed: '{colors.primary-pressed}'
    text: '{colors.ink-on-primary}'
    typography: '{typography.button}'
    height: 56px
    radius: '{rounded.md}'
    width: 'full width on phone'
  button-secondary:
    background: '{colors.surface-base}'
    border: '2px solid {colors.primary}'
    text: '{colors.primary}'
    typography: '{typography.button}'
    height: 56px
    radius: '{rounded.md}'
  button-text:
    text: '{colors.primary}'
    typography: '{typography.button}'
    min-height: '{spacing.tap-target}'
  button-danger:
    background: '{colors.surface-base}'
    border: '2px solid {colors.danger}'
    text: '{colors.danger}'
    height: 56px
    radius: '{rounded.md}'
  sticky-action-bar:
    background: '{colors.surface-base}'
    border-top: '1px solid {colors.border-default}'
    padding: '{spacing.3} {spacing.margin-mobile}'
  input:
    background: '{colors.surface-base}'
    border: '1px solid {colors.border-strong}'
    border-focus: '2px solid {colors.primary}'
    border-error: '2px solid {colors.danger}'
    typography: '{typography.body}'
    label-typography: '{typography.label}'
    height: 56px
    radius: '{rounded.sm}'
  list-row:
    min-height: 64px
    padding: '{spacing.3} {spacing.margin-mobile}'
    divider: '1px solid {colors.border-default}'
  card:
    background: '{colors.surface-base}'
    border: '1px solid {colors.border-default}'
    radius: '{rounded.lg}'
    padding: '{spacing.4}'
  attention-card:
    background: '{colors.surface-base}'
    accent-edge: '4px left edge in the status colour'
    radius: '{rounded.lg}'
    padding: '{spacing.4}'
  status-chip:
    typography: '{typography.label}'
    radius: '{rounded.full}'
    padding: '{spacing.1} {spacing.3}'
    draft: '{colors.neutral-chip} on {colors.neutral-tint}'
    sent: '{colors.primary} on {colors.primary-tint}'
    approved: '{colors.success} on {colors.success-tint}'
    paid: '{colors.success} on {colors.success-tint}'
    rejected: '{colors.warning} on {colors.warning-tint}'
    not-delivered: '{colors.danger} on {colors.danger-tint}'
    void: '{colors.neutral-chip} on {colors.neutral-tint}'
    cancelled: '{colors.neutral-chip} on {colors.neutral-tint}'
  banner:
    radius: '{rounded.md}'
    padding: '{spacing.4}'
    info: '{colors.ink-primary} on {colors.primary-tint}'
    warning: '{colors.ink-primary} on {colors.warning-tint}'
    danger: '{colors.ink-primary} on {colors.danger-tint}'
  tab-bar:
    background: '{colors.surface-base}'
    border-top: '1px solid {colors.border-default}'
    height: 64px
    item-active: '{colors.primary}'
    item-inactive: '{colors.ink-secondary}'
    label-typography: '{typography.meta}'
  bottom-sheet:
    background: '{colors.surface-base}'
    radius-top: '{rounded.lg}'
    scrim: 'rgba(20, 23, 28, 0.45)'
  totals-block:
    background: '{colors.surface-subtle}'
    radius: '{rounded.md}'
    total-typography: '{typography.amount-large}'
  photo-slot:
    size: '120px square'
    border: '2px dashed {colors.border-strong}'
    radius: '{rounded.md}'
  document-header:
    background: '{colors.surface-base}'
    logo-max-height: 56px
    business-name-typography: '{typography.title}'
---

## Brand & Style

This is a **tool from the van**, not software from the office. It should feel like a good clipboard: sturdy, plain, always readable, and never in the way. The users are solo tradespeople, many around 60 and not comfortable with technology, working on a phone, often outdoors (T 16:35, T 1:21:49, T 1:39:53). So the visual language favours big type, strong contrast, plain shapes and words over icons. Nothing decorative competes with the job at hand.

There are two faces:
- **In the Provider app**, the product's own quiet identity: one calm blue for actions and neutral greys for everything else.
- **On Customer pages and Documents**, the **Provider's business is the brand.** Their logo, or a monogram of their initials, and their business name sit at the top, and the product stays nearly invisible. The client wants these providers to "look more professional" (T 36:35), so the Customer should see Frank's Heating & Air, not us.

The whole direction is `[ASSUMPTION]`: proposed by the team from what the client said about the users, and not yet shown to the client.

## Colors

The palette has one action colour, four status colours and neutrals. Every text and background pair meets WCAG AA contrast (4.5:1 or more), which matters in sunlight and for older eyes, even though the client asked for no special accessibility features.

- **Primary blue (`#1F5FBF`)** is the only colour that means "tap this": primary buttons, links, the active tab, and the Sent chip. It's never used for decoration. Pressed: `#174A94`. Tint `#E8F0FC` is for info banners and the Sent chip.
- **Ink (`#14171C`)** for body text, and **Ink secondary (`#4A5361`)** for supporting text. Grey text lighter than ink-secondary is only for disabled controls (`#8A929E`) and never carries information.
- **Surfaces:** white (`#FFFFFF`) for content; **Subtle (`#F4F5F7`)** for the app background and the totals block; **Sunken (`#E9ECF0`)** for inactive segment controls.
- **Success green (`#1E7A3C`)** means "good news, done": Approved, Paid, and positive profit.
- **Warning amber (`#8A5A00` on `#FFF4D6`)** means "needs you": Rejected, Payment failed, Trial ending.
- **Danger red (`#B42318` on `#FDECEA`)** means "something's wrong": Not delivered, Loss, destructive buttons, field errors.
- **Focus ring (`#F5A524`)**, 3 px, is a warm outline visible on both white and blue.

**Avoid:**
- colour as the only signal (every status also has a word);
- gradients;
- more than one accent on a screen;
- red for anything that isn't a problem.

## Typography

**System fonts only:** San Francisco on iPhone, Roboto on Android, Segoe on Windows. They're familiar to the user, load instantly on a weak signal, and render well at large sizes.

| Role | Token | Use |
|---|---|---|
| Headline | `{typography.headline}` 28/700 | Screen titles on Home and Money only |
| Title | `{typography.title}` 22/700 | Screen titles elsewhere; business name on Documents |
| Body | `{typography.body}` 18/400 | Everything people read: list rows, form values, Customer pages |
| Body strong | `{typography.body-strong}` 18/600 | Customer names in rows, key facts |
| Label | `{typography.label}` 16/600 | Field labels above inputs, chips, section headings |
| Meta | `{typography.meta}` 16/400 | Dates, secondary lines, tab labels |
| Button | `{typography.button}` 18/600 | All buttons |
| Amount large | `{typography.amount-large}` 32/700, tabular | The Total on Documents; "You made $920.20" |
| Amount | `{typography.amount}` 18/600, tabular | Amounts in rows and totals |

**Rules:**
- **Nothing below 16 px.**
- Sentence case everywhere; no all caps.
- Amounts always use tabular numerals, so columns of money line up.
- Line length on Customer pages is at most about 70 characters, using `{spacing.content-max}`.
- All sizes are in `rem`, so the phone's large-text setting and browser zoom scale them.

## Layout & Spacing

- **Spacing scale:** 4 / 8 / 12 / 16 / 24 / 32 / 48 px (`{spacing.1}` to `{spacing.7}`).
  - 16 px separates related things.
  - 24 px separates groups.
  - 32 px or more separates sections.
- **Margins:** 16 px on phone (`{spacing.margin-mobile}`), 32 px on desktop (`{spacing.margin-desktop}`).
- **Layout:** single column on phone. Content is capped at 640 px (`{spacing.content-max}`) on tablets and on Customer pages. On desktop, the editor and Job detail use two columns (see EXPERIENCE.md Responsive & Platform).
- **Thumb zone:** the main action always sits in the **sticky action bar** at the bottom. Nothing important sits only in the top corners, except Back and the Notifications bell.
- **Tap targets:** at least 48 × 48 px (`{spacing.tap-target}`), with at least 8 px between neighbours.
- **Density:** list rows are at least 64 px tall, and the app shows **fewer things, larger**. If something doesn't fit, it moves to the next screen. Text never shrinks to fit.

## Elevation & Depth

The app is flat. Structure comes from white cards on a subtle grey background and from 1 px borders, not shadows. Shadows appear only on things that float above content:
- the sticky action bar: a soft upward shadow, `0 -2px 8px rgba(20,23,28,0.08)`;
- bottom sheets and dialogs, which also get a scrim (`{components.bottom-sheet.scrim}`).

## Shapes

- **Radii:**
  - `{rounded.sm}` (6 px) for inputs;
  - `{rounded.md}` (10 px) for buttons, banners and the totals block;
  - `{rounded.lg}` (16 px) for cards, attention cards, and the top of bottom sheets;
  - `{rounded.full}` only for status chips and the notification count.
- Shapes are soft but solid. Nothing is pill-shaped except chips, so a chip is never confused with a button.
- Photo thumbnails follow their container's radius.

## Components

Visual specs. Behaviour is in EXPERIENCE.md (Component Patterns).

- **Primary button:** blue fill, white 18/600 text, 56 px tall, full width on phone. One per screen. When disabled: `{colors.surface-sunken}` fill and `{colors.ink-disabled}` text, with a one-line reason **below** it in `{typography.meta}`, for example "Add Linda's email to send".
- **Secondary button:** white with a 2 px blue border, the same size. At most one next to a primary.
- **Text button:** blue text, no border, 48 px tall. Used for "Add item", "More" and links inside cards.
- **Danger button:** white with a 2 px red border and red text, inside confirm dialogs only. Never a red filled button.
- **Input:**
  - Label above (`{typography.label}`), field 56 px tall, value in 18 px.
  - Border: 1 px `{colors.border-strong}`; 2 px blue on focus; 2 px red on error, with the message underneath in red 16 px plus a warning icon.
  - Amount fields show a fixed "$" prefix inside the field.
- **List row:** at least 64 px tall. Line 1 is the name in `{typography.body-strong}`, line 2 is meta in `{typography.meta}`. The amount and status chip sit on the right, with a chevron for "opens".
- **Status chip:** a pill with a word, 16/600, tinted background with dark text in the same family (see the frontmatter `status-chip`). Always the word, never a dot alone.
- **Attention card** (Home): a white card with a 4 px left edge in the status colour (green for approved and paid, amber for rejected and unpaid, red for not delivered). One sentence in 18 px naming the person and the amount, and one text button to act.
- **Totals block:** a subtle grey panel. Subtotal and tax rows in `{typography.amount}`, and the **Total** in `{typography.amount-large}`, right-aligned.
- **Document header** (Customer pages, previews): the Provider's logo (max 56 px tall) or a 48 px initials monogram in `{colors.primary-tint}` with `{colors.primary}` letters. Then the business name in `{typography.title}` and the phone as a tappable link. The product's own name doesn't appear `[ASSUMPTION — UX-2]`.
- **Customer action buttons** (C-01, C-02): **Approve** and **Pay $150.00** are primary buttons, full width, with the amount in the label. **Reject** is a secondary button. After the first tap, the confirming button replaces the first one in the same spot.
- **Photo slot:** a 120 px square with a dashed border and the label "Before" or "After" under it. When filled, it shows the photo with a small "Replace" text button.
- **Profit figure:** three rows in `{typography.amount}` (Invoiced, Costs, Card fee), then the result in `{typography.amount-large}`. Green with "Profit" when positive; red with a minus sign and "Loss" when negative.
- **Tab bar:** 64 px, white, top border. Each item is an icon (24 px) above a 16 px label. The active tab is blue, both icon and label; inactive tabs use ink-secondary.
- **Banner:** a full-width tinted block at the top of the content, with an icon, one sentence and one button. Not dismissible while the problem lasts.
- **Calendar month:** day numbers in 18 px in a 7-column grid, each cell at least 48 px. A busy day has a 8 px `{colors.primary}` dot below the number, and today is outlined in `{colors.primary}`.

## Do's and Don'ts

| Do | Don't |
|---|---|
| One blue primary button per screen, in the sticky bar | Two filled buttons side by side, or floating action buttons |
| A word next to every icon | Icon-only buttons (except Back and the bell, which have accessible names) |
| Status = colour + word | Coloured dots or colour-only states |
| 18 px body, 16 px minimum, scale with the phone's text size | Small grey hint text that carries information |
| The Provider's logo and name lead on Customer pages | Our product logo, ads or upsells on Customer pages |
| Plain numbers for money, with tabular numerals and a $ sign | Charts, sparklines or gauges in the Profit overview |
| White cards on light grey, 1 px borders | Heavy shadows, gradients, glassy effects |
| High contrast that works in sunlight | Dark mode or low-contrast "elegant" greys in v1 |
