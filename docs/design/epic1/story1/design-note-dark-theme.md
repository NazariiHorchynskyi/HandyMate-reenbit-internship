# Design Note: 1.1-T11. Design the dark theme and agree its look with the client
**Task:** [1.1-T11 Design the dark theme and agree its look with the client](https://github.com/Reenbit/camp-2026-mmartsinko/issues/113) (Story 1.1: "Project skeleton with the visual system, deployed")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-18

## 1. What this touches

The client asked for a dark theme that follows the phone's system setting (decision D9 of the 12 Nov meeting; open question OQ-43). This task only **designs** it and agrees the look with the client. Nothing is built, and `DESIGN.md` is not changed until the client approves.

It produces:
- A dark palette for the 23 colour tokens of `DESIGN.md`, with contrast checked (section 4).
- Mock-ups of the screens built so far in dark. Sign up (phone, phone with errors, desktop) is already on the design canvas ("Dark · sign up" boards). Sign in, the app shell and Company profile follow.
- A short proposal of the build and its timing for the next client meeting.

Why the build is small: every colour in the client comes from `src/client/src/styles/_tokens.scss`, and no component stylesheet has a hex colour. The build needs a dark token set plus a few fixes: `color-scheme: light` in `styles.scss`, the select chevron in `_fields.scss` (its colour is inside an inline SVG), company logo tiles, and `theme-color` in `index.html`.

## 2. Data flow

1. The phone switches between light and dark; the browser reports it as `prefers-color-scheme`.
2. `:root` keeps the light tokens. A `@media (prefers-color-scheme: dark)` block overrides only the `--color-…` properties; typography, spacing and radii stay.
3. Components already use `var(--color-…)`, so every screen repaints live with no component changes. `color-scheme: light dark` makes native controls (select list, scrollbar, autofill) follow.

The look is agreed first: palette from each token's role, mock-ups drawn from the real light mock-ups with colours changed only, then shown to the client with the timing.

## 3. Alternatives

### How dark surfaces and text are chosen

#### Option A: Soft dark (off-black surfaces, off-white text)

- **Pros:** easy on the eyes, which is the client's reason (white is hard on the eyes); body text is 14.4:1 on a card; keeps the "grey page, raised card" structure, so no layout changes.
- **Cons:** cards and page are close in tone (1.1:1), as in the light theme; the card border carries the edge.

#### Option B: True black with pure white text

- **Pros:** highest contrast; saves OLED battery.
- **Cons:** the glare of pure white on black tires the eyes, the opposite of the request; cards still need a grey.

#### Option C: Automatic inversion (`filter: invert()`)

- **Pros:** no palette work.
- **Cons:** inverts logos, photos and status colours (green turns magenta), so colour can no longer be trusted.

### How the theme is applied

#### Option A: CSS only, follows the system

- **Pros:** exactly the request; no state, storage or settings screen.
- **Cons:** the Provider cannot pick a theme different from the phone's.

#### Option B: Add a Light / Dark / System switch in Account

- **Pros:** lets a Provider use light in the sun whatever the phone says.
- **Cons:** the client did not ask for it; a new setting, storage and a control; the theme must be set before first paint, and the server's `script-src 'self'` blocks an inline script, so it needs a separate small file.

## 4. Chosen approach and why

1. **Look: Option A, soft dark.**  
   **Reason:** it answers the actual complaint and keeps the structure of the light theme. Text never uses pure white.

2. **Application: Option A, follows the system.**  
   **Reason:** it is the whole request. The switch is asked of the client as a question (section 7); if they want it, it is part of the same build.

3. **The dark palette.** Each token keeps its role: surfaces get lighter as they rise, the action and status colours are lightened to read on dark, tints become dark tints, and the focus ring is inverted.

   | Token | Light | Dark |
   |---|---|---|
   | `surface-subtle` (app background) | `#F4F5F7` | `#0E1116` |
   | `surface-base` (cards, inputs, bars) | `#FFFFFF` | `#171B21` |
   | `surface-sunken` (disabled, track, skeleton) | `#E9ECF0` | `#262C35` |
   | `ink-primary` | `#14171C` | `#E8EAEE` |
   | `ink-secondary` | `#4A5361` | `#AAB2BF` |
   | `ink-disabled` | `#8A929E` | `#6B7380` |
   | `ink-on-primary` | `#FFFFFF` | `#0B1220` |
   | `border-default` | `#C3C9D2` | `#333A45` |
   | `border-strong` (input border) | `#6B7480` | `#7B8594` |
   | `primary` / `primary-pressed` / `primary-tint` | `#1F5FBF` / `#174A94` / `#E8F0FC` | `#7AAAF7` / `#5B91EC` / `#16253F` |
   | `success` / `-tint` | `#1E7A3C` / `#E6F4EA` | `#6FD39A` / `#10291A` |
   | `warning` / `-tint` | `#8A5A00` / `#FFF4D6` | `#F0B84A` / `#2E2410` |
   | `danger` / `-tint` | `#B42318` / `#FDECEA` | `#FF8F85` / `#341714` |
   | `neutral-chip` / `-tint` | `#5B6472` / `#EEF0F3` | `#B4BCC8` / `#262C35` |
   | `focus-ring` / `focus-ring-offset` | `#14171C` / `#FFFFFF` | `#E8EAEE` / `#171B21` |
   | `scrim` | `#14171C` at 45% | `#000000` at 60% |

   Checked with a script against the `DESIGN.md` bars (4.5:1 text, 3:1 non-text): `ink-primary` 14.4:1 and `ink-secondary` 8.1:1 on a card, links 7.3:1, text on the primary button 8.0:1, danger text 7.8:1, status text on its tint 6.5 to 8.5:1, input border 4.6:1, focus ring 14.4:1. All required pairs pass. Only `ink-disabled` on sunken is below (2.9:1), which is allowed for disabled controls, as in the light theme.

## 5. Risks and impact

1. **Sunlight:** `DESIGN.md` chose light-only for direct sun. The theme follows the phone, so without a switch a Provider outdoors on a dark phone gets the dark theme.
2. **Logos:** a dark logo on a transparent background vanishes on a dark tile. Planned fix: keep logo tiles light in both themes.
3. **Light blocks on a dark screen:** the Document preview in Company profile, and later Documents and Customer pages, show what the customer sees, so they stay light. It must look deliberate (border, no glow).
4. **Native controls:** `color-scheme` changes from `light` to `light dark`; the select list, autofill and scrollbar must be checked on a real iPhone and Android phone.
5. **Tests:** Vitest in jsdom does not evaluate media queries. Dark colours are covered by a test that every token has a dark value and by a manual check with emulated `prefers-color-scheme: dark`.
6. **Future screens:** a raw hex in one component breaks it in dark. The tokens-only rule already exists; a lint rule for raw colours is worth a small task.
7. No effect on the server, data, security or deployment.

## 6. Technologies

- CSS custom properties, `prefers-color-scheme`, `color-scheme`, `theme-color` meta; SCSS in Angular 22.2.4 (for the build).
- The shared design canvas for the mock-ups.
- WCAG contrast ratio calculated with a Node script (not committed); browser DevTools emulation of `prefers-color-scheme`.

## 7. Questions for the BA/QA intern

- **Requirements:** Does the client want a manual Light / Dark / System switch in Account, or only the phone's setting?
- **Requirements:** Should Customer pages, PDFs and emails follow dark mode? Proposed: no, they stay light.
- **Acceptance criteria:** Is it acceptable that the Document preview and logo tiles stay light inside a dark screen?
- **Future considerations:** Should every new story have "looks right in dark" in its acceptance criteria?

## 8. Estimate

1 hour for this design task.

- Palette, contrast check and Sign up in dark - 0.25 hours (done);
- Sign in, app shell and Company profile in dark - 0.5 hours;
- Short proposal for the client meeting - 0.25 hours.

The build after approval is a separate task of about 3 hours.
