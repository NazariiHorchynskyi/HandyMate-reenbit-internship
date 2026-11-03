# Design Note: Import the design tokens from DESIGN.md into the client (1.1-T4)
Story: [1.1-T4 design-tokens](https://github.com/Reenbit/camp-2026-mmartsinko/issues/5)
Author: Roman Melnychuk   Date: 2026-11-03

## 1. What this touches
- Source of truth: the frontmatter of `_bmad-output/planning-artifacts/ux-designs/ux-camp-2026-mmartsinko-2026-10-27/DESIGN.md` (the copy in `docs/discovery/27-10-26/DESIGN.md` is identical today). Only `colors`, `typography`, `rounded`, `spacing` and `components.focus-indicator` are in scope (UX-DR1, UX-DR2, UX-DR3, UX-DR5).
- `src/client/src/styles/` (new):
  - `_functions.scss`: a `rem($px)` Sass function (16 px = 1 rem).
  - `_tokens.scss`: the token values as Sass maps written in px, copied one to one from the frontmatter, and a `custom-properties` mixin that emits them as CSS custom properties. The file itself outputs no CSS, so other SCSS files can `@use` it without duplicating `:root`.
  - `_focus.scss`: one global `:focus-visible` rule for the two-tone focus indicator.
  - Only the Sass module system is used: `@use` and `math.div`, no `@import` and no `/` division.
- `src/client/angular.json`: `stylePreprocessorOptions.includePaths: ["src/styles"]`, so any SCSS file can write `@use 'tokens'` or `@use 'functions'` without relative paths.
- `src/client/src/styles.scss`: `@use` the files above, include the mixin under `:root`, and minimal `body` defaults (system font stack, body size and line height, `ink-primary` text, `surface-subtle` background). `:root` gets `color-scheme: light`.
- `src/client/README.md`: a short section on how to use and add tokens.
- Naming mirrors the frontmatter so every property can be traced back to DESIGN.md:
  - `--color-<name>`, for example `--color-primary`, `--color-surface-subtle`;
  - `--font-family-system`; per role `--typography-<role>-font-size`, `-font-weight`, `-line-height`, and `--typography-amount-font-variant-numeric: tabular-nums` (same for `amount-large`);
  - `--spacing-<name>`, for example `--spacing-4`, `--spacing-tap-target`, `--spacing-content-max`;
  - `--rounded-<name>`, for example `--rounded-md`;
  - `--focus-ring-color`, `--focus-ring-width`, `--focus-ring-offset-color`, `--focus-ring-offset-width`.
- Not in scope: component tokens (`button-primary`, chips, banners and so on; each component maps them when it is built, for example the banner in 1.2-T4), the placeholder screen (1.1-T5), breakpoints (CSS custom properties cannot be used in media queries), dark mode, icons.

## 2. Data flow
1. A developer edits a value in `_tokens.scss` in px, the same number as in DESIGN.md.
2. `ng build` / `ng serve` compiles `styles.scss` with Sass (already part of the Angular build). The `rem()` function turns every length into rem, for example `18px` → `1.125rem`, `56px` → `3.5rem`.
3. The compiled global stylesheet contains one `:root { --color-…; --typography-…; … }` block.
4. Components use only `var(--…)`, never raw hex or px values, for example `font-size: var(--typography-body-font-size)`.
5. In the browser, rem resolves against the root font size. The root font size is never overridden in CSS, so the user's browser text-size setting and zoom change every rem value together.

Conversion rules:
- Font sizes, spacing, sizes (tap target, control and row heights, tab bar, rail, content max, icon) and radii → rem.
- Kept in px: the focus ring width (3 px) and gap (2 px), so the indicator stays a crisp line at any text size, and `rounded-full` (9999 px), which only means "fully round".
- Unitless line heights and numeric font weights are emitted as they are.

## 3. Alternatives
### Option A: Hand-written CSS custom properties in rem
A plain `tokens.css` with values already converted by hand, for example `--spacing-4: 1rem; /* 16px */`.
- Pros: simplest; no Sass logic.
- Cons: the source is not authored in px as the task asks; every value is converted by hand, so a typo (1.375 vs 1.357) is easy to miss in review; comparing with DESIGN.md means reading comments.

### Option B: Sass maps in px plus a `rem()` function, emitted as custom properties
Values are written in px in Sass maps; an `@each` loop emits them under `:root` through `rem()`.
- Pros: authored in px and output in rem, exactly what the task says; values compare one to one with DESIGN.md; Sass is already in the Angular build, so no new dependency; the conversion is in one function.
- Cons: a small amount of Sass code (maps, a loop, a function) the team must read; values are still copied by hand from DESIGN.md.

### Option C: Generate the tokens from the DESIGN.md frontmatter with a script
A Node script parses the YAML frontmatter and writes `tokens.css`; CI checks the file is up to date.
- Pros: DESIGN.md is the only source; no manual copying.
- Cons: needs a YAML parser package (new dependency) and a CI step; DESIGN.md is still a draft with many component keys the script would have to skip; too much for a sprint 1 task.

### Option D: PostCSS plugin `postcss-pxtorem`
Write px everywhere and let a plugin convert all px to rem at build time.
- Pros: developers write px in every file.
- Cons: new dependency and custom PostCSS configuration in the Angular build; converts every px, including borders and the focus ring, unless exceptions are configured.

## 4. Chosen approach and why
Option B. It matches the requirement literally (px authored, rem output) without adding any package, because Sass is already part of the Angular build. Values in `_tokens.scss` can be checked line by line against the DESIGN.md frontmatter, and the px-to-rem rule lives in one place, checked through the compiled CSS. Option C can replace the hand-copied maps later if DESIGN.md changes often; the custom property names would stay the same, so components would not change.

## 5. Risks and impact
What can break:
- **Drift from DESIGN.md:** values are copied by hand. Mitigation: names mirror the frontmatter keys, and the PR lists the DESIGN.md version (`updated: '2026-10-28'`) the tokens were taken from.
- **Root font size overridden later:** a rule like `html { font-size: 62.5% }` would break both the 16 px = 1 rem rule and text scaling. A comment in `_tokens.scss` says the root font size must not be set.
- **Phone large-text setting:** rem follows the browser's text-size setting and zoom. iOS Safari does not apply the system Dynamic Type size to web pages by default; only Safari's own page text size works there. Recorded as a known limitation; full WCAG is not required (client decision).
- **Layout scales with text:** because spacing and sizes are in rem too, controls grow with the text instead of clipping it, but a fixed 64 px tab bar becomes taller at large text sizes. That is intended (no truncation, UX-DR47).
- **Focus ring only for keyboard:** `:focus-visible` shows the ring for keyboard and switch users, not after a tap or mouse click (browser default behaviour). The ring follows the element's radius (outline plus a box-shadow for the white gap).
- **Dark mode:** `color-scheme: light` keeps native controls (inputs, scrollbars) light when the phone is in dark mode; there are no `prefers-color-scheme` rules.

Blast radius: only global client styles. The current client has one empty global stylesheet and no component styles that use colours or sizes, so nothing existing changes visually except the body font, size and background. No server changes.

How it will be verified:
- `npm run check` (format, lint, tests, build) passes.
- The compiled CSS from `ng build` contains every custom property, with spot checks: `--typography-body-font-size: 1.125rem`, `--spacing-control-height: 3.5rem`, `--rounded-md: 0.625rem`, `--color-primary: #1f5fbf`, `--focus-ring-width: 3px`.
- A side-by-side check of all values in `_tokens.scss` against the DESIGN.md frontmatter (part of the PR review).
- Manual, in Chrome on a 360 px wide viewport: computed body font size is 18 px; with the browser font size set to "Very large" (20 px root) it becomes 22.5 px; at 200% zoom there is no horizontal scroll; Tab shows the two-tone ring on a test button.

## 6. Technologies
All from the pre-approved list, nothing new installed:
- Angular 22 with its built-in Sass (SCSS) support (`@angular/build`), `sass:math` for the division in `rem()`.
- CSS custom properties, `:focus-visible`, `color-scheme`.

## 7. Questions for the BA/QA intern
1. Component tokens (button, chip, banner and so on) are left for each component's own task. Is that fine, or does the story expect them in T4?
2. The focus ring appears for keyboard use only (`:focus-visible`), not after a tap. Is that acceptable for QA, given the users mostly tap?
3. Which manual checks from section 5 ("How it will be verified") should go into the QA test cases for this task or for 1.1-T5?

## 8. Estimate
2 hours. Includes: the `rem()` function, the token maps and `:root` output, the focus rule and `body` defaults, a value-by-value check against DESIGN.md, the manual scaling and zoom checks, and a short section in `src/client/README.md` on how to use and add tokens.
