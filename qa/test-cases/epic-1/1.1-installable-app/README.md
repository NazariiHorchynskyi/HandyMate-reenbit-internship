# Test cases: Story 1.1 installable app (PWA)

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Each case links the task that built it: #148 1.1-T12 "Make the app installable - PWA" (design note `docs/design/epic1/story1/design-note-installable-app.md`).
- Phones only, on staging: the service worker needs HTTPS, so the app can't be installed from a local build on a phone.
- **Test account:** A `qa+1@[domain]`, password `Plumber2026`. Install HandyMate once (TC-1.1-01); the other cases start from the installed icon.
- **Open question from the design note:** starting offline shows "The app could not start. Please try again later." (TC-1.1-04). The developers ask whether it should say something like "No internet connection. Connect and try again." Until answered, the existing text is expected.
- **Not tested:** the "A new version is ready." banner (it needs a new deploy at the right moment), the "Add to Home Screen" hint (a later story), push notifications, offline mode, the real icon (the "H" is a placeholder).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-1.1-01](TC-1.1-01.md) | The app installs to the home screen and opens full screen | Installable app | High |
| [TC-1.1-02](TC-1.1-02.md) | In the installed app nothing is hidden under the status bar or the home indicator | Safe areas, status bar | High |
| [TC-1.1-03](TC-1.1-03.md) | The installed app keeps the user signed in and opens Sign in after sign-out | Launch and sign-out | Medium |
| [TC-1.1-04](TC-1.1-04.md) | The installed app started without internet shows a plain message | Starting offline | Medium |
