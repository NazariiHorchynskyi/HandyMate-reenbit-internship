# Design Note: 1.1-T12. Make the app installable - PWA
**Task:** [1.1-T12 Make the app installable - PWA](https://github.com/Reenbit/camp-2026-mmartsinko/issues/148) (Story 1.1: "Project skeleton with the visual system, deployed")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-18

## 1. What this touches

The Provider can add the app to the phone's home screen from the browser's menu. It then shows as an icon named **HandyMate** (the name the team chose; the icon stays a placeholder), opens full screen with no browser bar on the Jobs screen, and uses the token colours for the status bar and the splash screen. Nothing is hidden under the iPhone status bar or the home indicator, including the bottom navigation. A service worker keeps only the app's own files on the phone, and a banner "A new version is ready." with **Reload** appears when a new version has been deployed. Client and nginx only: no server, database or Bicep change.

Out of scope: push notifications, offline mode, an install button of our own, the "Add to Home Screen" hint (UX-DR50 in `epics.md`: shown once after the first sent Estimate; it needs Estimates, so it belongs to a later polish story), and the real icon.

**New files** (`src/client/`): `ngsw-config.json`; `public/manifest.webmanifest`; `public/icons/` (placeholder PNGs: 192, 512, 512 maskable, 180 touch icon); `src/app/app-update/app-update.service.ts` and `app-update-banner.ts` with their specs.

**Existing files the code changes** (owners to warn):

| File | Change |
| --- | --- |
| `src/client/src/index.html` | `<title>HandyMate</title>`; manifest link; `theme-color`; touch icon and the iPhone meta tags; `viewport-fit=cover` in the viewport tag |
| `src/client/angular.json` | `serviceWorker: "ngsw-config.json"` in the production configuration |
| `src/client/package.json`, `package-lock.json` | `@angular/service-worker` 22.2.4 |
| `src/client/src/app/app.config.ts` | `provideServiceWorker(...)` |
| `src/client/src/app/layout/provider-shell/provider-shell.ts` | The update banner source in `providers`, next to `EMAIL_UNVERIFIED_BANNER_SOURCE` |
| `src/client/src/app/layout/provider-shell/provider-shell.scss` | The tab bar offset includes the bottom safe area |
| `src/client/src/app/layout/provider-shell/main-nav/main-nav.scss` | The tab bar grows by the bottom safe area; the rail by the left one |
| `src/client/src/app/shared/ui/sticky-action-bar/sticky-action-bar.scss` | Outside the shell (signed-out pages) the bar's bottom padding includes the safe area |
| `src/client/src/app/shared/ui/toast/toast-outlet.scss` | Its distance from the bottom includes the safe area |
| `src/client/src/app/features/company-profile/document-preview/document-preview.scss` | Its scroll margin includes the safe area |
| `src/client/src/styles.scss` | Side safe areas on `body` (iPhone in landscape) |
| `src/client/nginx/default.conf.template` | No caching for `ngsw-worker.js`, `ngsw.json`, `manifest.webmanifest` |
| `CLAUDE.md`, `.claude/rules/client.md` | Tech Stack and Project Structure, after the task |

## 2. Data flow

**Install and launch**
1. The browser loads `index.html`, which links `manifest.webmanifest` (name, icons, `display: standalone`, `start_url: "/"`, colours).
2. The Provider picks "Add to Home screen" / "Install app" in the browser's menu. The phone shows the HandyMate icon.
3. Tapping it opens `/` full screen. The router does what it does today: signed in, `/` redirects to the first tab, Jobs; signed out, the auth guard opens Sign in.

**What the service worker keeps**
1. In a production build the app registers `ngsw-worker.js` once it is stable. In `ng serve` and in unit tests it is not registered.
2. The worker downloads the files listed in `ngsw.json` (the build's `index.html`, JS, CSS, icons, manifest) into its cache.
3. Every other request goes straight to the network and is never stored: `/config.json`, all API calls (another origin), and the Company logo from Blob Storage. There are no data groups.
4. Offline, the screens show their usual error states. If the installed app is started offline, the cached `index.html` loads, the `/config.json` request fails, and `main.ts` shows its existing "The app could not start. Please try again later."

**New version**
1. A new image is deployed: new hashes in `ngsw.json`. nginx serves `ngsw.json` and `ngsw-worker.js` uncached, so the worker sees the change.
2. The worker checks on every load. `AppUpdateService` also asks it to check when the page becomes visible again (`visibilitychange`), so a Provider who returns to the app from another app gets the check too.
3. When the new version has been downloaded (`VERSION_READY`), the service sets its `updateReady` signal.
4. The banner source in the signed-in shell turns the signal into an info banner "A new version is ready." with the action **Reload**. Signed-out screens show no banner; they get the new version on their next load.
5. **Reload** activates the new version and reloads the page. Nothing reloads by itself, so nothing typed is lost.

**Sign-out**
1. Sign-out clears the tokens as today. The worker's cache holds only app files, never customer data or API answers.
2. The next launch opens `/`; with no refresh token the guard opens Sign in. No auth code changes.

## 3. Alternatives

### How the service worker is added

#### Option A: Angular's service worker (`ng add @angular/pwa`)

- **Pros:**
  - Ships with Angular 22.2; `ngsw.json` is generated from the build with hashes; `SwUpdate` gives version events for the banner.
  - The issue names it; nothing written by hand that a later developer must understand.
- **Cons:**
  - The schematic adds Angular-logo icons and 8 sizes; they have to be swapped for our placeholder.

#### Option B: A hand-written service worker or Workbox

- **Pros:**
  - Full control over what is cached.
- **Cons:**
  - Our own cache and update code, more to test; Workbox is a new dependency with its own build step.

### How a new version is found

#### Option A: On load (the worker's own check) and when the page becomes visible again

- **Pros:**
  - Exactly the two moments in the issue; one listener.
  - No requests while the phone is in a pocket.
- **Cons:**
  - A Provider who keeps the app open on one screen for hours sees the banner only after switching away and back.

#### Option B: Also a check every N minutes

- **Pros:**
  - Finds a version while the app stays in front.
- **Cons:**
  - Not asked for; a timer to test and a request every N minutes on a mobile connection.

### What Reload does

#### Option A: Activate the new version, then reload the page

- **Pros:**
  - The documented way with `SwUpdate`; the page after reload runs the new files.
- **Cons:**
  - If activation fails, the reload must still happen, or the button does nothing (handled: reload in any case).

#### Option B: Reload only

- **Pros:**
  - One line.
- **Cons:**
  - Relies on the worker giving the new version to a reloaded page; not the documented flow.

### Where the update state and the banner live

#### Option A: A root `AppUpdateService` in `src/app/app-update/` plus a banner source provided by the shell

- **Pros:**
  - Same pattern as `EMAIL_UNVERIFIED_BANNER_SOURCE` and the `APP_BANNER_SOURCES` rules; the service holds no user data, so living in root is safe after Sign out.
  - The version events are watched from the start, also on signed-out screens, so the banner appears as soon as the shell opens.
- **Cons:**
  - One more top-level folder next to `auth/` and `config/`.

#### Option B: All the logic inside a banner source in the shell

- **Pros:**
  - One file.
- **Cons:**
  - Created again on every shell start; an event that arrived while signed out is lost.

### How the screen clears the iPhone status bar and home indicator

#### Option A: `viewport-fit=cover`, status bar style `default`, and `env(safe-area-inset-*)` padding

- **Pros:**
  - The status bar stays opaque, so nothing goes under it; the bottom inset is added once to the tab bar and to the offsets that sit above it (action bar, toast, document preview); 0 on phones without a home indicator and on desktop.
- **Cons:**
  - Six SCSS files change; every new element pinned to the bottom must remember the inset.

#### Option B: No `viewport-fit`, rely on the browser's default insets

- **Pros:**
  - No CSS changes.
- **Cons:**
  - On an installed iPhone app the bottom navigation can sit under the home indicator, which is the exact thing the issue rules out; `env()` returns 0 without `viewport-fit=cover`.

#### Option C: `black-translucent` status bar, content under it

- **Pros:**
  - Edge-to-edge look.
- **Cons:**
  - The screen header also needs the top inset; white text on our light header would not read.

### Status bar and splash colours

#### Option A: Status bar `surface-base` `#FFFFFF` (the screen header), splash `surface-subtle` `#F4F5F7` (the app background)

- **Pros:**
  - The status bar blends with the white screen header; the splash has the same colour as the first painted screen, so no flash.
- **Cons:**
  - Hex values are copied from `_tokens.scss` into JSON and HTML, where CSS variables cannot be used.

#### Option B: Status bar `primary` `#1F5FBF`

- **Pros:**
  - A branded bar.
- **Cons:**
  - A blue band above a white header looks like a separate strip; white status icons on blue would also need checking on both phones.

### The placeholder icon

#### Option A: Keep the schematic's Angular-logo icons

- **Pros:**
  - No work.
- **Cons:**
  - The Provider and the client would see a framework's logo on the home screen during testing.

#### Option B: A plain placeholder: "H" in white on `primary`, generated once to PNGs

- **Pros:**
  - Clearly ours and clearly temporary; four files (192, 512, 512 maskable with the content in the safe zone, 180 for iPhone); the real icon later replaces the same files.
- **Cons:**
  - A few minutes to make; the script is not committed.

### How the service worker is checked locally

The `web` service in Docker Compose runs `ng serve`, where the worker is off on purpose. The production image refuses an `http` `API_URL`, and the local API runs on `http://localhost:5000`.

#### Option A: The production `web` image next to Compose, with the API over HTTPS

Compose runs the database, Mailpit and Azurite; `docker compose stop api`; the API runs with `dotnet run --launch-profile https` (`https://localhost:5001`) and `Cors__AllowedOrigins__0=http://localhost:8081`; the image runs with `docker run -p 8081:8080 -e API_URL=https://localhost:5001 -e BLOB_ORIGIN=https://files.example.com web-local`.

- **Pros:**
  - Tests the real nginx config and the real build in one place.
- **Cons:**
  - Heavy: the API has to leave Compose and run over HTTPS with a CORS override, because the image and `loadRuntimeConfig` accept only an `https` API URL; the logo does not load (dummy Blob origin).

#### Option B: The production build on port 4200 with a static server, and the nginx headers checked on their own

1. `docker compose stop web`; the rest of Compose keeps running, the API on `http://localhost:5000`.
2. `npx ng build -c development,production --output-path <scratchpad>/pwa-check`: the production configuration (optimized, service worker) with the development environment, so `http://localhost:5000` is built in. A local `config.json` cannot carry it: `loadRuntimeConfig` rejects an `http` URL. Checked on 2026-11-18: the build has the URL and no `ngDevMode`, so `isDevMode()` is false and the worker registers.
3. `npx serve -s <scratchpad>/pwa-check/browser -l 4200` (run once with `npx`, not added to `package.json`). `-s` answers unknown paths with `index.html`, so deep links work, and `/config.json` gets HTML, which `loadRuntimeConfig` treats as "no file" and uses the built-in URL.
4. Port 4200 is the API's allowed CORS origin, and `localhost` is a secure context, so the worker registers.
5. The nginx headers: `docker build --target web --tag web-local src/client`, `docker run --rm -p 8081:8080 -e API_URL=https://api.example.com -e BLOB_ORIGIN=https://files.example.com web-local`, then `curl -I` on `/ngsw-worker.js`, `/ngsw.json` and `/manifest.webmanifest`: `Cache-Control: no-cache`, the security headers present, and `application/manifest+json` for the manifest.

- **Pros:**
  - No HTTPS set-up and no CORS override; the API, database, Mailpit and Azurite stay in Compose; a rebuild for the "new version" check is one `ng build`, not an image build.
- **Cons:**
  - The app check does not go through nginx, so the cache headers are checked separately with `curl`; the build uses the development environment file, not the production one (the only difference is the API URL).

#### Option C: Add a production `web` service to `docker-compose.yml`

- **Pros:**
  - One command for the next person.
- **Cons:**
  - A shared file and a second web service for one task; still needs the API over HTTPS.

## 4. Chosen approach and why

1. **Service worker: Option A, `ng add @angular/pwa`.**  
   **Reason:** the issue names it, it is part of Angular 22.2, and `SwUpdate` already gives the events the banner needs. After the schematic: `ngsw-config.json` keeps only the `app` and `assets` asset groups and **no data groups**; `angular.json` gets `serviceWorker` in the production configuration only; `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' })`, so `ng serve` and tests work as before. `/config.json` matches no group, so it always goes to the network.

2. **Finding a version: Option A, on load and when the page becomes visible again.**  
   **Reason:** it is what the issue asks for, with no timer. The service does nothing when `SwUpdate.isEnabled` is false (development, an unsupported browser), so it never calls `checkForUpdate()` where it would throw.

3. **Reload: Option A, activate then reload, and reload even if activation fails.**  
   **Reason:** the documented flow, and the button always does something. The reload goes through an injected function, so tests can check it without reloading jsdom.

4. **Where it lives: Option A, root `AppUpdateService` plus `APP_UPDATE_BANNER_SOURCE` in the shell's `providers`.**  
   **Reason:** it follows the banner pattern already used (one `computed` returning the banner or `null`), and no state about the user is kept. The banner: id `app-update`, variant `info`, message "A new version is ready.", action **Reload** (a `run` action, so the outlet makes it busy and ignores a second tap), priority 5, below "Confirm your email" (10). It cannot be dismissed and has no other action.  
   Automated tests (Vitest, `SwUpdate` replaced by a fake):
   - shows the "new version" banner when a new version is ready;
   - Reload activates the new version and reloads the page;
   - shows nothing when there is no new version;
   - shows nothing when the service worker is off (`isEnabled: false`), and never asks it to check;
   - the banner has only the Reload action and is not shown twice (a second `VERSION_READY` keeps one banner);
   - asks the worker to check when the page becomes visible again.

5. **Safe areas: Option A, `viewport-fit=cover`, status bar style `default`, `env()` padding.**  
   **Reason:** it is the only option that reliably keeps the bottom navigation above the home indicator. The inset is added in one place per bottom-pinned element; the tab bar height token stays 64 px and the bar adds the inset as padding below its tabs.

6. **Colours: Option A, status bar `#FFFFFF`, splash `#F4F5F7`.**  
   **Reason:** a seamless look with the white screen header and no flash on start. The values are written next to a short comment naming the token they come from.

7. **Icon: Option B, a plain "H" placeholder.**  
   **Reason:** nobody mistakes it for the final icon, and the real one later replaces the same four files.

8. **Page title:** `index.html` gets `<title>HandyMate</title>`. The routes keep their own titles (Jobs, More, Sign in…) as today.

9. **nginx:** exact locations `= /ngsw-worker.js`, `= /ngsw.json` and `= /manifest.webmanifest`, each with `expires -1` and `try_files $uri =404`, written above the 1-year rule for `.js`/`.css`. nginx chooses an exact location before any regex anyway; placing them first makes it readable. `expires`, not `add_header`, so the server-level security headers stay. The CSP does not change: the worker and the manifest are on the same origin, covered by `script-src 'self'` and `default-src 'self'`.

10. **Local check: Option B, the production build on port 4200 with a static server, plus `curl -I` on the web image.**  
    **Reason:** the same checks with the API left as it is in Compose, and no repository change. Manual checks in desktop Chrome: the manifest loads with no errors in DevTools › Application, Chrome offers to install, the installed window opens full screen on Jobs; Offline in DevTools shows the error states and no API answers in Cache Storage; a rebuild with a small visible change shows the banner after a reload or after switching tabs, and Reload brings the change; after Sign out the installed app opens on Sign in. Then `curl -I` on the three files from the web image, as in step 5 of Option B. A phone on the local network cannot test it (a worker needs HTTPS or `localhost`), so the Android and iPhone checks (icon, full screen, bottom navigation clear of the home indicator) happen on staging after merging.

## 5. Risks and impact

1. **Dark theme on the same files.** Andriy's dark theme design (1.1-T11, merged into `main` as a design only) plans a build that changes `index.html` (`theme-color`), `styles.scss` (`color-scheme`) and the tokens. This task adds the first `theme-color` and `viewport-fit` to `index.html` and safe-area lines to `styles.scss`, so whichever task comes second must merge, not replace. The manifest has one `theme_color` and one `background_color`, so the splash screen stays light on a dark phone; the dark build should add a second `theme-color` tag with `media="(prefers-color-scheme: dark)"`. To agree with Andriy before either is merged.
2. **Starting offline.** With the worker, an installed app started without a connection shows "The app could not start. Please try again later." instead of the browser's offline page, because `/config.json` is never cached (by design). Screens opened while online show their usual error states. Question 1 below.
3. **Long-open app.** A Provider who keeps the app in front for hours does not see the banner until they leave and come back. Accepted; the next deploy is not urgent for them.
4. **A stale worker after a bad deploy.** If nginx ever cached `ngsw-worker.js` or `ngsw.json`, phones would keep an old version. The exact locations prevent it; the manual check reads the response headers (`Cache-Control: no-cache`).
5. **Lazy chunks after a deploy.** Today an open tab that loads a lazy screen after a deploy can get a 404 for an old chunk. With the worker the old chunks are in its cache until Reload, so this gets better, not worse.
6. **Bottom-pinned elements.** Six SCSS files change; the sticky action bar, toast and tab bar must be checked at 360, 600 and 1024 px in desktop Chrome so nothing moves when the inset is 0. A future element pinned to the bottom must include the inset; the comment in `provider-shell.scss` says so.
7. **Copied colours.** `#FFFFFF` and `#F4F5F7` in `manifest.webmanifest` and `index.html` do not follow a token change. Low risk: these tokens are stable; the comments name them.
8. **Content type of the manifest.** If the `nginx-unprivileged:1.29` image does not map `.webmanifest` to `application/manifest+json`, the location adds it with `types`. Checked in DevTools during the manual check.
9. **Security and data.** No customer data, API answers or tokens are stored by the worker; the refresh token stays where it is today (`localStorage`). The CSP and the server are unchanged.
10. **Tests.** jsdom has no service worker; the tests use a fake `SwUpdate`. Installability, full screen and safe areas are checked by hand only.

## 6. Technologies

- Angular 22.2.4, `@angular/service-worker` 22.2.4 (new), `@angular/pwa` schematic (run once, not a dependency).
- Web App Manifest, `env(safe-area-inset-*)`, `viewport-fit=cover`, `apple-touch-icon` and `apple-mobile-web-app-*` meta tags.
- nginx (`nginxinc/nginx-unprivileged:1.29-alpine`).
- Vitest 5.0.5 with jsdom 30.1.3.
- Desktop Chrome DevTools (Application panel, Offline), then Android Chrome and iPhone Safari on staging.

## 7. Questions for the BA/QA intern

- **Acceptance criteria:** Started offline, the installed app shows "The app could not start. Please try again later." Is that acceptable as the "can't connect" state, or should it say something like "No internet connection. Connect and try again."? Until answered, the existing text stays.
- **Acceptance criteria:** The new-version banner sits below "Confirm your email" when both show. OK?
- **Requirements:** The browser tab and the phone's app switcher show the route title ("Jobs", "More") as today, and "HandyMate" only on the home screen icon and before the first screen loads. Should titles read "Jobs - HandyMate"? That would be a small follow-up.
- **Testing:** The phone checks (Android Chrome, iPhone Safari) need staging after merging. Who installs on which phone, and which iOS and Android versions?

## 8. Estimate

**About 3 hours** suggested; Roman's own estimate goes here.

| Task | Estimate | Actual | Similar to this task in |
| --- | --- | --- | --- |
| 1.3-T6 sign out | 2 h | about 2.5 h | A small client service with tests plus a long manual browser check |
| 1.4-T5 account not found | 2 h | about 2 h | Several small changes across existing files with a manual check |
| 1.3-T9 toast component | 2 h | about 10 min of agent runs plus review | A new `shared/ui` piece wired into the shell, bottom offsets |

The code is small (one service, one banner source, config files, safe-area lines), but the fixed parts take longer than in those tasks: two production builds for the update check, one image build for the headers, install and offline checks.

- `ng add`, manifest, placeholder icons, `index.html`, `ngsw-config.json` - 0.5 h;
- `AppUpdateService`, banner source, tests - 0.75 h;
- Safe areas in six SCSS files and a check at three widths - 0.5 h;
- nginx locations - 0.25 h;
- Manual check with the production build (install, offline, new version, sign-out) and `curl -I` on the web image - 0.75 h;
- Project checks, Tech Stack and Project Structure update - 0.25 h.

**Actual:** about 1 h 20 min (2026-11-18, 20:40 – 22:00), from the start of the implementation to the docs update, including the manual check in desktop Chrome (steps 1–6 passed) and `curl -I` on the web image. The Design Note itself was written before 20:40 and is not included. Differences from the plan: `ng add @angular/pwa` stopped at once ("Cannot statically analyze bootstrapApplication call in src/main.ts", because the app starts with `buildAppConfig(config)`), so its steps were done by hand; the rail's left inset was dropped, since `body` already pads the sides; `AppUpdateService` is started with `provideAppInitializer`. The checks on a real Android phone and iPhone remain for staging.
