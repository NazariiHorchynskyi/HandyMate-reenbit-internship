# Design Note: 1.7-T3. Store the Company logo in Azure Blob Storage
**Story:** [1.7-T1 Company logo storage](https://github.com/Reenbit/camp-2026-mmartsinko/issues/37)  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-12  
**Updated:** 2026-11-13, decisions after the code review (sections 2, 4 and 5); 2026-11-23, the Blob host is also allowed in `connect-src` because of the service worker (sections 1, 3 and 5)

## 1. What this touches
The Provider can have one logo, stored privately in Azure Blob Storage and returned as a short-lived link in the Company profile. Server, local stack and Azure setup only; the P-21 screen (upload, downscaling, initials, preview) is a separate task.

- **Infrastructure:** `storage.bicep` gets a private `logos` container; `container-apps.bicep` gets a web env variable (the Blob host); `nginx/default.conf.template` allows that host in `img-src` and in `connect-src` (the second one because the service worker fetches the logo itself, see section 5, point 5).
- **Local stack:** `docker-compose.yml` gets Azurite (with a volume, on `127.0.0.1`) and a one-off `storage-init` service that creates the containers; `.env.example` gets the local settings.
- **Domain and Application:** `Provider.LogoBlobName` with `SetLogo` / `RemoveLogo` (both raise `Version`), the port `IFileStorage`, the upload and remove handlers, the codes `profile.logo_type_invalid` and `profile.logo_too_large`.
- **Infrastructure code:** `BlobFileStorage`, `StorageOptions` with a validator, the EF mapping, the migration `AddProviderLogo`, `ProviderReader`.
- **Api and contract:** `PUT` and `DELETE /api/providers/{id}/logo`, `logoUrl` in the profile response, `openapi.json`, the generated client, `error-messages.ts`.
- **Not here:** the client screen, server-side EXIF stripping, the email field, and whether a sent Document keeps its own copy of the logo (section 7).

## 2. Data flow
**Upload:** `PUT /api/providers/{id}/logo` (multipart, rate limited, request size limit just above 2 MB)
1. JwtBearer checks the token (`401` otherwise).
2. Validation before anything is stored: type from the first bytes (PNG or JPEG), not from `Content-Type` (`profile.logo_type_invalid`); at most 2 MB and 4096 px on a side, read from the file header (`profile.logo_too_large`). Any error → `400 validation.failed` on the field `logo`.
3. The Provider is loaded through the isolation filter (`404` for an unknown or another Provider's id).
4. The blob `logos/{providerId}/{guid}.{png|jpg}` is written with the detected `Content-Type`.
5. `SetLogo`, `Version` + 1, save. A version collision (the save returns "not saved") gives `409 resource.changed_elsewhere` and the new blob is deleted. If the save throws, its outcome is unknown (a timeout or a dropped connection can come after the commit), so the new blob is **kept** and the error goes on: a small unreferenced file is harmless, a deleted file under a saved reference is a broken logo.
6. The previous blob is deleted after the save (best-effort: the delete has its own 10-second timeout, and any failure, a timeout included, is only logged and never changes the answer).
7. `200` with the full profile and `no-store`.

**Read:** the profile answers carry `logoUrl`: a read-only link valid for 15 minutes (`null` without a logo). In Azure it is signed with a user delegation key (managed identity, the account has no keys); locally with the Azurite account key. The start time is 5 minutes in the past for clock drift. If the link cannot be signed (storage or Entra down, throttling, the delegation key refused), the profile answer is still `200` with `logoUrl` `null` and a warning is logged: the profile (name, phones, `readyToSend`) must not depend on the image store, and the client shows the initials, as it does without a logo. A cancelled request still stops. The failure is not cached.

**Remove:** `DELETE …/logo` clears the reference, raises `Version`, deletes the blob after the save (same best-effort delete as in step 6) and returns the profile. Without a logo it still returns `200`.

**Local:** `azurite` → `storage-init` (creates `logos`, `photos`, `documents`, then exits) → `api`. Links use the public address `localhost`, because the browser cannot reach `azurite`.

**Data written:** `Providers.LogoBlobName` (nvarchar(200), null); one blob per Provider in `logos`.

## 3. Alternatives

### A. How the file reaches Blob Storage
#### Option A: Through the API (multipart)
- **Pros:** the file is checked before it is stored and the reason comes back in the same answer; same isolation and rate limits; no CORS, and the browser never uploads to the storage host (the read link still needs the host in the CSP, see section 5, point 5).
- **Cons:** the file passes through the API (at most 2 MB); a size limit and timeout must be set.

#### Option B: Straight to Blob with an upload link (SAS)
- **Pros:** the file never loads the API.
- **Cons:** a link cannot limit size or content, so a bad file is found only after it is stored; needs CORS, upload calls from the browser to the storage host, a cleanup of unconfirmed files, and two client calls.

### B. Where the logo lives
#### Option A: A new container `logos`
- **Pros:** its own place and rules; Photos get their own later. **Cons:** one small Bicep change.

#### Option B: `logos/{providerId}/` inside `photos`
- **Pros:** no infrastructure change. **Cons:** logos and Photos mix; a later Photos rule would hit them.

### C. Image processing (EXIF, resizing)
#### Option A: None on the server; the browser downscales to 512 px and re-saves as PNG (drops EXIF)
- **Pros:** no library or licence question; the only person at risk from a GPS tag is the uploader, who uses our screen. **Cons:** a direct API call can keep metadata in the uploader's own file.

#### Option B: Re-encode on the server with a library
- **Pros:** always valid, small, clean. **Cons:** a new dependency (native files or a licence check); needed for Photos anyway (NFR12).

## 4. Chosen approach and why
**A.A** (the logo is at most 2 MB and a refusal must come back in words in one answer), **B.A** (small change, keeps Photos apart), **C.A** (the server checks type and size; the browser strips metadata; the library is decided in the Photos story). One logo per Provider with a unique blob name per upload; replacing or removing deletes the previous blob, and the rate limit bounds abuse. Logo changes raise `Version`. Both signing paths sit behind `IFileStorage`.

Decisions after the code review (2026-11-13):
- **A save that throws keeps the new blob.** Only a clean "not saved" (a version collision) deletes it. An orphan costs a few kilobytes; a dangling reference costs a visible broken logo.
- **Clean-up deletes are bounded and never fail the request.** A 10-second timeout of their own, and every failure is only logged. Before, a slow delete after a committed save could turn the `200` into a `500` or hold the request for the SDK retry window.
- **A failure to sign the read link degrades to `logoUrl` `null`.** `IFileStorage.GetReadUrlAsync` returns `string?`; `BlobFileStorage` catches the failure, logs a warning and returns `null`. Rejected alternative: let it throw. Then GET profile, onboarding, edit and the logo endpoints answer `500` (after a save that already went through, so a retry gets `409`) whenever the image store is down, for every Provider that has a logo.

## 5. Risks and impact
1. **Isolation:** the Provider id is in the blob name and the Provider is loaded through the filter; integration tests cover another Provider's id.
2. **Container names can drift** between `storage.bicep` and `storage-init`: a missing one works locally and fails on staging.
3. **The Azure signing path does not run locally** (Azurite uses the account key; its user delegation support is not checked), so a mistake shows on staging.
4. **The role may be missing:** `createRoleAssignments = false` skips *Storage Blob Data Contributor* and every upload fails with `500`.
5. **The CSP blocks the image** without the Blob host in `img-src` **and** in `connect-src`. In production the Angular service worker intercepts every request of the page, the logo `<img>` included, and fetches it itself; a worker's `fetch()` is checked against `connect-src`, not `img-src`. Missing there, the browser blocks the request and the worker answers `504` (found on staging: the logo vanished after Save, issue #191). None of this runs locally (`ng serve`, no worker). CI checks the host in both directives for the page and for `ngsw-worker.js`, whose own headers set the worker's policy. Accepted: scripts of the web app may fetch from the whole storage account; it is private and a read needs a signed link. An already installed worker keeps the old policy until it updates, so a staging check needs a fresh profile or "Update on reload". The `envsubst` variable filter of the web image is not checked.
6. **Azurite quirks:** a newer SDK may ask for an API version Azurite lacks; port 10000 may be taken; WSL2 clock drift.
7. **A link works until it expires** (15 minutes). Accepted: a logo is shown to customers anyway.
8. **Orphans and weak checks:** a failed delete, or a save that threw (the new blob is kept), leaves a small file (logged for a failed delete; nothing sweeps it); the header check does not prove the image opens; metadata stays on direct API calls. All accepted.
9. **A signing failure is quiet:** profile answers carry `logoUrl` `null` and only a warning is logged, so a broken delegation key or a missing role on a Provider that already has a logo shows as missing logos, not as errors. The one real upload on staging, and an alert on the warning, are the signals.
10. **Contract and shared files:** `logoUrl` and the new codes break `error-messages.ts` until texts exist; merge conflicts are possible in `ProvidersController`, `ErrorCodes`, `openapi.json`, the client and the snapshot. The Blob package version must match `Azure.Identity 1.17.1` (`Azure.Core`).

**Verification:** unit tests (fake `IFileStorage`), integration tests (isolation, validation, `409`), a manual check with Docker Compose, and one real upload on staging, with the logo checked under an active service worker (reload twice, no Content Security Policy violation for the storage host).

## 6. Technologies
Already in use: .NET 10, EF Core 10, SQL Server, `Azure.Identity`, NSwag, xUnit, NSubstitute, Docker Compose; Blob Storage itself is in `storage.bicep`.

New, to be agreed:
- `Azure.Storage.Blobs`: write, delete, sign links. Alternative: the REST API by hand (more code and risk). Trade-off: its version must match `Azure.Core`. Mentor's decision: pending.
- Azurite (development only): run the storage without an Azure account. Alternative: a real account per developer (cost, credentials). Mentor's decision: pending.
- `Testcontainers.Azurite` (tests only, optional). Alternative: a fake `IFileStorage`, which does not test the SDK calls. Mentor's decision: pending.

## 7. Questions for the BA/QA intern
- Should a sent Document keep the logo it was sent with (like the name and phones), or always show the current logo? Until answered, only the Company profile has a logo and nothing is copied.
- Is 2 MB acceptable (OQ-41: "below 5 MB, not agreed")? The screen text "up to 5 MB" must follow the answer.
- Are WebP and HEIC (iPhone default) refused with the reason in words? Assumed yes: only JPG and PNG.
- Is 4096 px a side acceptable as a server guard (the screen downscales to 512 px)?

## 8. Estimate
About **4 hours** with AI assistance: Bicep, CSP and web env 0.25 h; options, `IFileStorage`, `BlobFileStorage` 0.75 h; domain, mapping, migration 0.5 h; handlers, validation, codes 0.75 h; endpoints, contract, client 0.25 h; Docker Compose 0.5 h; tests 0.75 h; manual and staging check 0.25 h. Not included: the client screen, the email field, server-side EXIF stripping. Tight: it can grow by 2–3 h if Azurite or the staging deploy gives trouble.
