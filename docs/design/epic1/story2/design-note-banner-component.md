# Design Note: 1.2-T4. Banner component

Story: [Add the banner component](https://github.com/Reenbit/camp-2026-mmartsinko/issues/13)
Author: Nazarii Horchynskyi   Date: 2026-11-07

## 1. What this touches

Client only. No server, API or `openapi.json` changes.

```
src/app/
  app.html                   <app-banner-outlet /> above <router-outlet />
  shared/
    ui/
      icon/                  exists; adds the 'info' and 'warning' icons
      banner/
        banner.ts            <app-banner>: the look of UX-DR13, four variants, one sentence, at most one action
        banner.scss          its styles: variant tints and icon colours, wrapping of the sentence and the action
        banner-outlet.ts     <app-banner-outlet>: shows the app-wide banners, handles the busy state of their actions
        app-banner.ts        AppBanner type and the APP_BANNER_SOURCES token
  features/
    auth/
      sign-up/
        form-message/        removed: the sign-up page uses <app-banner variant="danger"> instead
```

Not in scope:
- The real banners of later tasks: email not verified, couldn't save, trial, past due, Read-only, Version view, cancelled Job and so on. Each one is added by its own task, either inline on its page or as a banner source (section 2).
- The "Resend confirmation" request, the session field that says whether the email is verified, and the signed-in layout. None of them exist yet 

## 2. Data flow

A banner is a view of a condition: email not verified, payment failed, save failed, Job cancelled. It is shown while the condition lasts and is never dismissed by the user (UX-DR13). So a banner is never "created" or "closed" by code: it is derived from the state it describes, and it disappears when that state changes.

Two kinds of banners use one component:

| Kind | Examples | Where it lives |
|---|---|---|
| **Page banner** | couldn't save, Job cancelled, older Version, overlap warning, a sign-up form error | the page's own template: `@if (condition()) { <app-banner …> }` |
| **App-wide banner** | email not verified, trial countdown, past due, Read-only | a banner source of a feature, shown by `<app-banner-outlet>` at the top of every screen |

- `variant`: `info | warning | danger | neutral`. It sets the tint, the icon and its colour:

| Variant | Background | Icon | Icon colour | Used for |
|---|---|---|---|---|
| `info` | `primary-tint` | info | `primary` | trial countdown, email not verified |
| `warning` | `warning-tint` | warning | `warning` | payment failed, Payout account restricted, overlap warning |
| `danger` | `danger-tint` | alert | `danger` | couldn't save, Disputed, form errors |
| `neutral` | `neutral-tint` | info | `neutral-chip` | Read-only mode, an older Version, a cancelled Job |

- `icon`: optional override of the variant's icon (for the Read-only lock later).
- The sentence is projected content, so a page can put a date or an amount in it as it needs. The text is always `ink-primary`, so the colour is never the only signal (icon + words + colour).
- The action, at most one:
  - `actionLabel` + `(action)`: a `<button>` in the text-button style (`text-action` mixin, 48 × 48 px tap target);
  - `actionLabel` + `actionLink`: an `<a routerLink>` with the same look, for actions that open a screen ("Subscribe", "Update card", "Fix").
- `busy`: the button shows the spinner, gets `disabled` and `aria-busy`, so a second tap sends nothing.
- `announce`: `status` (default) or `alert`. A banner that is there when the page opens uses `role="status"`, so the screen reader does not interrupt the user on every navigation. A banner that appears because of what the user just did (couldn't save, a sign-up error) uses `role="alert"`. `focus()` moves focus to the banner, as the sign-up form message does now.
- Layout: full width of its container, `{rounded.md}`, `{spacing.4}` padding, a 24 px icon on the left centred on the first line, the sentence and the action wrap under each other when there is no room (a short sentence keeps the action at the end of its line). The action's 48 px tap target reaches into the padding, so it does not make a one-line banner taller; the `{spacing.4}` gap between rows keeps its focus ring clear of the sentence. Long words break rather than overflow. The banner has no outer margin: the page decides where it sits (top of the content, or under a field for the overlap warning) and how far it is from its neighbours.
- The host carries the class `banner-<variant>`, the `role` and `tabindex="-1"`; a class the page puts on `<app-banner>` (for its margin) is kept.

**App-wide banners:**

```ts
export interface AppBanner {
  id: string;                  // 'email-unverified', 'past-due'…
  variant: BannerVariant;
  message: string;
  priority: number;            // higher first
  action?: { label: string; link: string } | { label: string; run: () => Promise<unknown> };
}

export const APP_BANNER_SOURCES = new InjectionToken<readonly Signal<AppBanner | null>[]>('APP_BANNER_SOURCES');
```

1. A feature registers a source with a multi provider: a `computed` that returns a banner while its condition lasts and `null` otherwise. For example, will add the source "the email is not verified → `info` 'Confirm your email to send documents.' with **Resend confirmation**".
2. `<app-banner-outlet>` injects all the sources (the token is optional), drops the `null` ones, sorts the rest by priority (higher first; equal priorities keep the order of their providers) and shows each one with `<app-banner>` (`role="status"`), stacked, in order.
3. When the user taps an action with `run`, the outlet makes that banner busy until the promise settles, resolved or rejected; it keeps the busy banner ids in a `signal<ReadonlySet<string>>`. Only one run per banner happens at a time. A rejected run goes to Angular's `ErrorHandler` and the outlet keeps working. What happens after the run (a toast, an inline message, a new state that removes the banner) belongs to the feature that owns the source.
4. When the condition is gone, the source returns `null` and the banner disappears on the next render. Nothing has to remove it.

With no sources registered (this task), the outlet renders nothing.

Registartion template:  
  
```ts
{
  provide: APP_BANNER_SOURCES,
  multi: true,
  useFactory: () => {
    return computed<AppBanner | null>(() =>
      condition()
        ? null
        : { id: '', variant: '', priority: ,
            message: '',
            action: { label: '', run: () => } },
    );
  },
}
```

**Sign-up:** `<app-sign-up-form-message>` is replaced with `<app-banner variant="danger" announce="alert">`. The behaviour stays the same: the message gets focus and disappears on the next **Create account**.

## 3. Alternatives

### Choice 1: how a banner appears and disappears
#### Option A: banners are derived from state (computed signals)
- Pros: a banner is there exactly while its condition lasts, which is the "not dismissible while the problem lasts" rule; no add or remove calls, so no banner that stays forever or shows twice; each source is a small `computed` tested without a component.
- Cons: every app-wide banner needs a state it can be derived from (for example, the session must know if the email is verified).
#### Option B: factories and a banner service (`banners.show(infoBanner(...))`, `banners.hide(id)`)
- Pros: familiar "notification service" pattern; any code can show a banner at any time.
- Cons: every place that shows a banner must also remember to hide it when the state changes, across reloads, sign-out and other devices; callbacks stored in the service lose the injection context of the code that created them; the banner can drift from the real state.

### Choice 2: where banners are placed
#### Option A: page banners in the page template, app-wide banners through sources and one outlet
- Pros: page banners need no shared code, just `@if`; app-wide banners are added by a feature with one provider and no change to the outlet; `shared/` never imports a feature, as the Feature-Based structure requires.
- Cons: two ways to show a banner, so the rule (section 2) has to be followed.
#### Option B: every banner goes through the outlet
- Pros: one way for everything.
- Cons: page banners such as the overlap warning sit under a field, not at the top of the screen; a page would have to register and unregister its banner on enter and leave, which is Choice 1 Option B again.
#### Option C: every page places all its banners itself
- Pros: no outlet and no token.
- Cons: past due and Read-only are on every screen, so every page would repeat them and know about subscription and session state.

### Choice 3: how the message is passed to `<app-banner>`
#### Option A: content projection for the sentence, inputs for the variant and the action
- Pros: the page can format the sentence (a date, an amount, bold text) without the component knowing about it; the action stays typed (a button or a link).
- Cons: the outlet has to pass a plain string, so app-wide banners have plain text only.
#### Option B: everything as inputs (`message`, `actionLabel`, ...)
- Pros: one simple API; easy to build from data.
- Cons: no formatting in the sentence; dates and amounts must be formatted into a string before.

## 4. Chosen approach and why

**Choice 1: Option A, derived from state.** Specs says a banner stays while the problem lasts. With a `computed` that is true by construction: the banner shows the state, it does not copy it. With factories and a service (Option B), every place that shows a banner must also hide it. Each source is a small function of signals, tested without a DOM. The cost is that an app-wide banner needs state to derive from, but every banner in the specs already has one (session, subscription, Payout account).

**Choice 2: Option A, page banners inline and app-wide banners through the outlet.** Page banners depend on page state (a failed save, a cancelled Job) and some sit under a field, so the page template is the right place for them. App-wide banners are on every screen and come from account state, so one outlet shows them and each feature adds its own source through `APP_BANNER_SOURCES`. The cost is two ways to show a banner; the rule is short: "page state → template, account state → source".

**Choice 3: Option A, content projection.** Page banners often carry a date or an amount ("by 11/13/2026", "$150.00"), and projection lets the page format them with the shared formatting helpers. The outlet passes a plain string through the same projection, so one component serves both kinds.

The outlet sits in `app.html` above `<router-outlet>` for now, because there is no signed-in layout yet. When 1.3-T2 adds it, the outlet moves into that layout, so signed-out pages (sign-up, sign-in) never show app-wide banners.

Layout per width: the banner is full width of its container on every width. On tablet and desktop the container is the page column (`page-column` mixin), so the banner lines up with the content. At 200% zoom and with large text, the action wraps under the sentence, with no horizontal scroll or truncated text, because all sizes come from rem tokens.

## 5. Risks and impact

- **No real app-wide banner yet.** The outlet and the token are tested with test sources only. The first real source (email not verified) needs the resend endpoint and the session field from 1.2-T3 and 1.3-T2.
- **Outlet position.** It sits in `app.html` until the signed-in layout exists, and has to move there in 1.3-T2.
- **Sign-up change.** The form message is replaced; its focus and `role="alert"` behaviour has to stay the same. The existing sign-up page tests cover it.
- **Outlet placement before the signed-in layout.** In `app.html` the outlet has no page column and no spacing, and a page with `min-height: 100dvh` (sign-up) would be pushed past the bottom of the viewport by any banner above it. So the first real source (email not verified) must not ship before the outlet sits in the signed-in layout (1.3-T2), which gives it the page column and spacing.
- **Focus while busy.** Disabling the focused action button while its `run` is pending moves focus to `body`, the same pattern as the sign-up **Create account** button. Keeping focus (for example `aria-disabled` instead of `disabled`) is deferred as a project-wide decision for every busy button.
- **Very narrow widths.** At 360 px and 200% zoom (180 CSS px) nothing is cut or scrolls sideways, but the sentence column is about 65 CSS px wide, so long words break inside the word. At 768 and 1440 px with 200% zoom the banner reads normally.
- **Screen readers.** A wrong `announce` value either interrupts the user on every page (`alert`) or says nothing after an error (`status`). The default is `status`; `alert` is used only for banners caused by the user's last action.
- **Blast radius:** every banner in UX-DR13, UX-DR24, UX-DR36, UX-DR38, UX-DR41, UX-DR42 and UX-DR44 uses this component. The style budget is 4 kB per component.
- **Verification:** Vitest unit tests for `<app-banner>` (each variant's icon and class, projected text, button vs link, busy state, `role` per `announce`, `focus()`), for `<app-banner-outlet>` (no sources → nothing; `null` sources dropped; priority order; a banner disappears when its source turns `null`; busy while `run()` is pending and one run at a time), and the existing sign-up page tests with the banner; `npm run check`; a visual check at 390, 768 and 1440 px in headless Edge, including 200% zoom.

## 6. Technologies

Approved stack only: Angular 22 (standalone components, signals, OnPush, multi providers, Router), SCSS with the existing tokens and mixins, Vitest. Icons are inline SVG in the existing `app-icon`; no icon or UI library is added.

## 7. Questions for the BA/QA intern

1. When two or more app-wide banners apply at once (for example, email not verified and past due), are they all shown, stacked, most important first, or only the most important one? The note assumes stacked.
2. What is the order of importance of the app-wide banners? Assumed: Read-only > past due > Payout account restricted > email not verified > trial countdown.

## 8. Estimate

3 hours: the info and warning icons; `<app-banner>` with four variants, the button and link action, busy state and roles; `AppBanner`, `APP_BANNER_SOURCES` and `<app-banner-outlet>`; switching the sign-up form message to the banner; unit tests; contrast and layout checks at three widths.
