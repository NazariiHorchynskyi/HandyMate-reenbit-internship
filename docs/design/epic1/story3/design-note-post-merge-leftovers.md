# Design Note: leftovers after rebasing 1.3 onto 1.2 (1.3-T8)
Story: [1.3-T8 Leftovers after rebasing 1.3 onto 1.2](https://github.com/Reenbit/camp-2026-mmartsinko/issues/78) (Story 1.3)
Author: Andriy Kravchenko   Date: 2026-11-10

## 1. What this touches
State on `feature/1.3-sign-in` (2026-11-10): `EmailConfirmationController` has `[AllowAnonymous]` on the whole class and resend takes `{ email }`; there is no `GET /api/me`, no `CurrentUserService` and no provider in `APP_BANNER_SOURCES`, so the client cannot show the email banner or ask for a new link; the interceptor's `SESSION_PATHS` lacks `confirm-email`; `HomePage` is not routed, so Sign out is unreachable; Data Protection keys sit on the container's disk, so confirmation links break after a restart; and two review comments are open (`ClientLinkBuilder`, the DI helpers in `DependencyInjection.cs`). One correction to item 7 of the issue: only `confirm-email` goes into `SESSION_PATHS` (calls that carry no token); `resend-confirmation` is authorized now and needs the token, so listed it would get `401`. The line in the 1.2-T3 note (section 8) naming both paths should be fixed in the same PR. Already done: `authGuard` on the shell, `KnownNetworks`, the banner outlet in `ProviderShell`. This task closes these gaps in the server (`Api`, `Application`, `Infrastructure`, one migration, `openapi.json`), the Bicep and README for the keys, and the client (`CurrentUserService`, the banner source, the interceptor, the More screen). Not in scope: the Payment and Read-only banners, the Account screen P-26 (1.9), password reset (1.4), a toast, and refreshing `/api/me` on tab focus.

## 2. Data flow
1. The shell starts → `GET /api/me`. `emailVerified: false` → the banner shows (nothing shows while loading).
2. **Resend confirmation** → `POST resend-confirmation` (token, no body) → `202` always → reload `/api/me`.
3. The mail link → `/verify-email` (public) → `confirm-email` → **Continue** → a new shell → `/api/me` → banner gone.
4. Sign out destroys the shell and the service with it, so the next user never sees old state.
5. Keys: the API reads the key ring from SQL on start (creates and saves a key the first time); on staging each key is unwrapped with the Key Vault key and cached. Any new container validates links made by an old one.

## 3. Alternatives
Only where the Data Protection keys live has real alternatives; the other items have one reasonable way each.
- **A. SQL wrapped with a Key Vault key (chosen).** Same in Compose and Azure; a database dump holds only wrapped keys, so links cannot be forged. Needs a table, an RSA key and the role `Key Vault Crypto User` (an administrator: the developer group's role right is limited).
- **B. Blob Storage.** The API identity already has `Storage Blob Data Contributor`; no migration. Keys are not wrapped; a new container and a second place to look in Compose.
- **C. SQL unwrapped.** Simplest, but a database reader can forge links; rejected in 1.2-T3.

## 4. Chosen approach and why
Keys: A, as 1.2-T3 recommended. **Rollout:** the Bicep parameter `wrapDataProtectionKeys` is `false` in `staging.bicepparam`, so the first deployment does not need the role (keys are stored unwrapped in SQL until then). **When an administrator assigns `Key Vault Crypto User` on the key `data-protection` to the API identity, set `wrapDataProtectionKeys = true` and deploy again, then force a wrapped key and check it** (`infrastructure/README.md`, step 5, items 3 and 4). **Fallback:** if the role cannot be assigned in time, keep `false` (acceptable on staging, not in production), or use B. `CurrentUserService` and the banner source live in the `providers` of `ProviderShell`: their state dies with the shell (no leftovers after sign-out) and is loaded again on every shell start, so **Continue** needs no extra code. Resend keeps answering `202` always, so the client does not change. The review items and Sign out are moves.

## 5. Risks and impact
1. **Links sent before the change stop working once** (old keys are lost with the containers). They expire in 60 minutes anyway; the banner lets the user ask again.
2. **Key or role missing in Azure:** sending and confirming links fail with `500` (logged); sign-in is unaffected (JWT does not use Data Protection). Both must exist before the setting is deployed. The RSA key `data-protection` (`wrapKey`, `unwrapKey` only, no secret material) is a Bicep resource (`Microsoft.KeyVault/vaults/keys`): creating it is a management-plane action, which Contributor may do (confirmed 2026-11-10: the key was created with `az rest` under the developer account, `exportable: false`; `DataProtection__KeyVaultKeyUri` is its versionless URI `https://kv-svcprov-waow4s.vault.azure.net/keys/data-protection`, so a new version is picked up without a deployment). The Bicep resource must be checked with `what-if` against the existing key before the first deployment, so it does not create a second version. The role `Key Vault Crypto User` on that key for `id-service-provider-api` is not in the four roles the developer group may assign (checked 2026-11-10 in the condition of its RBAC Administrator role), so an administrator assigns it once, as a manual step in `infrastructure/README.md` (like the email role), not in Bicep, which would fail the deployment.
3. **First `Unprotect` after a start** calls Key Vault (about 100 ms), then it is cached. Keys rotate every 90 days; a few rows a year.
4. **`SetApplicationName`** is one constant for every environment, with a test.
5. **Authorized resend breaks anonymous callers:** only this web client calls it, and the generated client changes in the same PR. The limit stays per IP.
6. **`/api/me` is read at shell start:** a user who confirms on another device sees the banner until the next load. Accepted.
7. **Sign out on More is temporary**, until the Account row (1.9); until then it is the only way out.
8. **Shared files:** `openapi.json`, `api-client.ts` (regenerate on conflict), `DependencyInjection.cs` (move in its own commit), the migrations folder (timestamp after `AddRefreshTokens`).

Blast radius: the resend contract, one endpoint, one table, Key Vault and API settings, the signed-in shell.

Verification:
- Server: resend `401` without a token, `202` with one, sends to the `sub` user's email only; `confirm-email` still anonymous; `/api/me` `401`/`200`, `no-store`, flag before and after confirming; a link with `+`, `/`, `=` round-trips; a token from one service provider validates in a second sharing the database; existing forwarded-header, rate-limit and auth tests pass unchanged.
- Client (Vitest): `CurrentUserService`; the banner only for `emailVerified: false`, not while loading; the action resends and reloads; the interceptor skips the token for `confirm-email` and adds it for `resend-confirmation` and `/api/me`; More's button signs out; no `HomePage` import left.
- Before the PR: `dotnet format --verify-no-changes`, `build`, `test` (Compose database), `list package --vulnerable`; `npm run check`, `npm audit --omit=dev`; `az bicep lint`, `build`, `what-if`.
- Compose and browser: sign up → banner → Resend → Mailpit → link → Continue → banner gone; `docker compose restart api` between sending and opening the link, the link still works; sign out from More.
- Staging: key and role exist; a link opened after the API scaled to zero works.

## 6. Technologies
Approved stack, plus `Microsoft.AspNetCore.DataProtection.EntityFrameworkCore` and `Azure.Extensions.AspNetCore.DataProtection.Keys` (uses the `Azure.Identity` already present), and Key Vault (an RSA key, role `Key Vault Crypto User`).

## 7. Questions for the BA/QA intern and the team
 
 None

## 8. Estimate
Server (resend, `/api/me`, tests) 1 h; client (service, source, interceptor, tests) 1 h; keys (table, registration, wrapping, Bicep key, README, test) 1 h, not counting the wait for the administrator to assign the role; review items and Sign out with the `HomePage` removal 0.5 h; the checks before the PR 0.5 h (1.2-T3 estimated about 1 h for resend and 2 h for `/api/me` with the banner, so this is the tight side).

Estimated: **4 hours**, in two PRs: server (items 1 to 5), then client (6 to 8), which needs the regenerated API client.
