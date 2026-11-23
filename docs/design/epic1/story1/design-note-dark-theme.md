# Design Note: 1.1-T11. Design the dark theme and agree its look with the client
**Task:** [1.1-T11 Design the dark theme and agree its look with the client](https://github.com/Reenbit/camp-2026-mmartsinko/issues/113) (Story 1.1: "Project skeleton with the visual system, deployed")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-11-18

## 1. What this touches

The client asked for a dark theme that follows the phone's system setting (decision D9 of the 12 Nov meeting; open question OQ-43). This task only **designs** it, including a small Light / Dark / System switch on the More screen, and agrees the look with the client. Nothing is built, and `DESIGN.md` is not changed until the client approves.

It produces:
- A dark palette for the 23 colour tokens of `DESIGN.md`, with contrast checked (section 4).
- Mock-ups in dark, in [`dark-theme/`](dark-theme/index.html): Sign up, Sign in, Jobs (app shell), More with the new Appearance switch, Company profile (phone and desktop) and the status banners. One example of each kind of screen, not every state. They are static HTML pages with PNG pictures, made from the light mock-ups with colours changed only. The design canvas has more screens and states ("Dark theme" rows).
- A short proposal of the build and its timing for the next client meeting.

Why the build is small: every colour in the client comes from `src/client/src/styles/_tokens.scss`, and no component stylesheet has a hex colour. The build needs a dark token set plus a few fixes: `color-scheme: light` in `styles.scss`, the select chevron in `_fields.scss` (its colour is inside an inline SVG), company logo tiles, and `theme-color` in `index.html`. The switch is a new section in the More page, which already groups rows under headings.

## 2. Data flow

1. The phone switches between light and dark; the browser reports it as `prefers-color-scheme`.
2. `:root` keeps the light tokens. A `@media (prefers-color-scheme: dark)` block overrides only the `--color-…` properties; typography, spacing and radii stay.
3. Components already use `var(--color-…)`, so every screen repaints live with no component changes. `color-scheme: light dark` makes native controls (select list, scrollbar, autofill) follow.
4. The Provider can override the phone in More › Appearance (System, Light or Dark). The choice is kept on the device, and sets a `data-theme` attribute on `<html>` that the same tokens react to. **System** is the default and removes the override.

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
- **Cons:** the Provider cannot pick a theme different from the phone's, for example light outdoors in the sun.

#### Option B: Follows the system by default, with a Light / Dark / System switch

- **Pros:** lets a Provider use light in the sun whatever the phone says; the default still is the phone's setting.
- **Cons:** the client did not ask for it; a setting stored on the device and a control; the theme must be set before first paint, and the server's `script-src 'self'` blocks an inline script, so it needs a separate small file.

### Where the switch lives

#### Option A: A section "Appearance" on the More screen

- **Pros:** one tap, and the result is visible at once; More already groups rows under headings; the segmented control is already in `DESIGN.md` (sunken track, 48 px); no new route.
- **Cons:** More shows a control among rows that open screens.

#### Option B: A row "Appearance" in More that opens its own page

- **Pros:** the same pattern as the other rows; room for more display settings later.
- **Cons:** a whole page for one setting; three taps instead of one; a new route and screen.

#### Option C: A section on the Account screen

- **Pros:** no new section on More.
- **Cons:** Account is about the sign-in (email, password, sign out), so a Provider will not look for the look of the app there.

## 4. Chosen approach and why

1. **Look: Option A, soft dark.**  
   **Reason:** it answers the actual complaint and keeps the structure of the light theme. Text never uses pure white.

2. **Application: Option B, follows the system by default, with a switch.**  
   **Reason:** the default is exactly the request, and the switch removes the sunlight risk of `DESIGN.md` (a dark phone outdoors) at a small cost.

3. **Where the switch lives: Option A, a section "Appearance" on More.**  
   **Reason:** for a user who is not comfortable with technology the fewest steps win, and one setting does not need its own page. If more display settings appear, the section can become a row that opens a page. The mock-up is `dark-theme/more-appearance-phone`: three segments **System** (default), **Light**, **Dark**, and the line "System follows your phone's light or dark setting." The selected segment has a check mark, a border and the primary colour, not only a lighter fill, because on a dark track a fill alone is too weak (1.2:1) and colour must not be the only signal.

4. **The dark palette.** Each token keeps its role: surfaces get lighter as they rise, the action and status colours are lightened to read on dark, tints become dark tints, and the focus ring is inverted.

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

1. **Sunlight:** `DESIGN.md` chose light-only for direct sun. The theme follows the phone, so a Provider outdoors on a dark phone gets the dark theme. The switch in More lets them pick Light, but they have to know it is there.
2. **No flash on load:** the stored choice must be applied before the first paint, or a Provider who chose Dark sees a light flash. The server's `script-src 'self'` blocks an inline script, so this needs a separate small script file.
3. **Logos:** a dark logo on a transparent background vanishes on a dark tile. Planned fix: keep logo tiles light in both themes.
4. **Light blocks on a dark screen:** the Document preview in Company profile, and later Documents and Customer pages, show what the customer sees, so they stay light. It must look deliberate (border, no glow).
5. **Native controls:** `color-scheme` changes from `light` to `light dark`; the select list, autofill and scrollbar must be checked on a real iPhone and Android phone.
6. **Tests:** Vitest in jsdom does not evaluate media queries. Dark colours are covered by a test that every token has a dark value and by a manual check with emulated `prefers-color-scheme: dark`.
7. **Future screens:** a raw hex in one component breaks it in dark. The tokens-only rule already exists; a lint rule for raw colours is worth a small task.
8. No effect on the server, data, security or deployment. The choice stays on the device (it does not follow the Provider to another phone).

## 6. Technologies

- CSS custom properties, `prefers-color-scheme`, `color-scheme`, `theme-color` meta, `localStorage` for the choice; SCSS in Angular 22.2.4 (for the build).
- The shared design canvas for the mock-ups.
- WCAG contrast ratio calculated with a Node script (not committed); browser DevTools emulation of `prefers-color-scheme`.

## 7. Questions for the BA/QA intern

- **Requirements:** The client asked only for the phone's setting. Is the Light / Dark / System switch in More › Appearance welcome, and should the choice stay on the device only, not follow the Provider to another phone?
- **Requirements:** Should Customer pages, PDFs and emails follow dark mode? Proposed: no, they stay light.
- **Acceptance criteria:** Is it acceptable that the Document preview and logo tiles stay light inside a dark screen?
- **Future considerations:** Should every new story have "looks right in dark" in its acceptance criteria?

## 8. Estimate

1 hour for this design task.

- Palette, contrast check and Sign up in dark - 0.25 hours (done);
- The other screens in dark, and the Appearance section in More - 0.5 hours (done);
- Short proposal for the client meeting - 0.25 hours.

The build after approval is a separate task of about 3 hours, including the switch (theme service and stored choice, the section in More, no flash on load, tests).
