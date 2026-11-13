---
title: '1.7-T1 Connect Azure Blob Storage for the Company logo'
type: 'feature'
created: '2026-11-12'
status: 'done'
baseline_commit: '85399b0a35d2c7f7ea531f30bca815660ffa7050'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story7/design-note-company-logo-storage.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider cannot have a logo. There is no private file storage, no upload or remove endpoint and no logo in the Company profile (issue #37).

**Approach:** Implement the approved design note as it stands: upload through the API (multipart), a private `logos` container, one blob per Provider, a 15-minute read-only link in `logoUrl`. The client screen is a later task.

## Boundaries & Constraints

**Always:**
- Validate before anything is stored, with all errors as `400 validation.failed` on the field `logo`:
  - JPG or PNG from the first bytes, never from `Content-Type` → `profile.logo_type_invalid`. WebP, HEIC, GIF, an empty file and a missing file are refused the same way.
  - ≤ 2 MB (2 × 1024 × 1024 bytes) and ≤ 4096 px on each side, read from the header → `profile.logo_too_large`.
- Load the Provider only through the isolation-filtered repository; an unknown or another Provider's id → `404 resource.not_found`, and no blob is written.
- Blob name `{providerId}/{guid}.{png|jpg}` in `logos`, written with the detected `Content-Type`. `LogoBlobName` is `nvarchar(200)`, null.
- `SetLogo` and `RemoveLogo` raise `Version` by 1. A save conflict → `409 resource.changed_elsewhere` and the new blob is deleted. The previous blob is deleted after a successful save, best-effort and logged.
- Only a save that returns "not saved" deletes the new blob. A save that throws has an unknown outcome (it may have committed), so the new blob is kept and the exception goes on.
- Every clean-up delete (new blob after a conflict, previous blob, removed blob) has its own 10-second timeout, and any failure of it, a timeout included, is only logged and never changes the answer.
- `DELETE` without a logo still returns `200`. `PUT` and `DELETE` return the full profile with `Cache-Control: no-store`.
- `logoUrl` is in every profile answer (GET, onboarding, PUT profile, logo PUT and DELETE). It is `null` without a logo, otherwise a read-only SAS valid 15 minutes, starting 5 minutes in the past.
- If the link cannot be signed (storage or Entra down, the delegation key refused), the answer is still the profile with `logoUrl` `null` and a warning is logged, never a `500`. `GetReadUrlAsync` returns `string?`; the caller's own cancellation still propagates, and the failure is not cached.
- Signing sits behind `IFileStorage`. Azure: `Storage:BlobEndpoint` with `DefaultAzureCredential` and a user delegation key. Local: `Storage:ConnectionString` (account key). Local links use a public host (`Storage:PublicBlobEndpoint`, `localhost`) because the browser cannot reach `azurite`.
- `StorageOptions` has an `IValidateOptions` validator (exactly one of endpoint or connection string). `ValidateOnStart` is skipped under `IsBuildTimeDocumentGeneration`.
- `PUT` is rate limited by a new per-IP policy and capped by a request size limit just above 2 MB.
- `profile.logo_*` are defined in `ProfileErrorCodes`, referenced from Api `ErrorCodes`, and have texts in `error-messages.ts`.
- `openapi.json` and `generated/` are regenerated, never hand-edited. XML `<remarks>` stay on one line.
- `container-apps.bicep` gives the web app one new env variable with the Blob origin. The web check script validates it, and the CI `web-image` job passes and checks it.

**Never:**
- Client screen, downscaling, initials, preview, server-side EXIF stripping or image libraries.
- Copying the logo into sent Documents. Storage health checks.
- `Testcontainers.Azurite`. Tests use a fake `IFileStorage`.
- `IgnoreQueryFilters`. Public or SAS-upload containers.
- `Azure.Storage.Blobs` at a version that needs a newer `Azure.Core` than `Azure.Identity 1.17.1` allows.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Upload OK | own id, valid PNG ≤ 2 MB | `200` profile, `version` + 1, `logoUrl` set, one blob | N/A |
| Replace | own id with a logo, valid JPEG | new blob, old blob deleted after save | failed delete only logged |
| Wrong type | GIF, WebP, text renamed `.png`, empty or no file | `400`, `logo` → `profile.logo_type_invalid`, nothing stored | N/A |
| Too big | 2 MB + 1 byte, or 4097 px | `400`, `logo` → `profile.logo_too_large`, nothing stored | N/A |
| Foreign or unknown id | any logo endpoint | `404 resource.not_found`, no blob | N/A |
| Save conflict | version raised between load and save | `409 resource.changed_elsewhere`, new blob deleted | N/A |
| Storage failure | blob write throws | `500 server.unexpected`, profile unchanged | N/A |
| Save throws | the save fails with an unknown outcome (timeout, dropped connection) | the exception goes on (`500`), the new blob is kept | N/A |
| Clean-up fails | the delete of an old or removed blob throws or times out | success answer as usual, warning logged | only logged |
| Signing fails | the read link cannot be signed | `200` profile, `logoUrl` `null`, warning logged | N/A |
| Remove | own id with a logo | `200`, `logoUrl` null, `version` + 1, blob deleted | N/A |
| Remove, none | own id, no logo | `200`, `version` unchanged | N/A |
| No token | any logo endpoint | `401 auth.unauthorized` | N/A |
| Read | with and without a logo | `logoUrl` link or `null` | N/A |

</frozen-after-approval>

## Code Map

Server paths are under `src/server/`; "SP." means `ServiceProvider.`.
- `SP.Domain/Providers/Provider.cs`, `CompanyProfileRules.cs`: `LogoBlobName`, `SetLogo`, `RemoveLogo` (both `Version++`, guards throw `ArgumentException`), name length 200. Tests in `tests/SP.Domain.Tests/Providers/`.
- `SP.Application/Providers/`: add `UploadLogo/` and `RemoveLogo/` (command, handler, result; copy `UpdateProfile/` and `ProfileChangeStatus`), `IFileStorage` (upload, delete, `GetReadUrl`), plain-code image header inspector (no ASP.NET types: `LayerDependencyTests`), the two codes in `ProfileErrorCodes`, `AddScoped` in `DependencyInjection.cs`. Add `LogoUrl` to `GetProvider/ProviderProfile.cs`; `From` is sync, so `ProviderReader` and the handlers add the link.
- `SP.Infrastructure/Storage/` (new): `StorageOptions` + validator (copy `Client/ClientOptions*`), `BlobFileStorage` (copy the ACS "connection string, else endpoint + credential" switch in `DependencyInjection.cs`). Register beside `IProviderReader`.
- `SP.Infrastructure/Persistence/`: `ProviderConfiguration.cs` (`HasMaxLength(200)`), `ProviderReader.cs`, migration `AddProviderLogo` after `20261111122500_AddCompanyProfile` with the `dotnet-ef` command in `src/server/README.md` (~line 118) and a migration test like `AddCompanyProfileMigrationTests`.
- `Directory.Packages.props` and the Infrastructure csproj: `Azure.Storage.Blobs` (a version that builds with `Azure.Identity 1.17.1`; run the vulnerable-package check).
- `SP.Api/`: `ProvidersController.cs` (`PUT` and `DELETE {id:guid}/logo`, `[FromForm] IFormFile`, reuse `ToActionResult`), a rate limit settings class like `SignUpRateLimitSettings` registered in `RateLimitingExtensions.cs`, `ProviderProfileResponse.LogoUrl`, `Errors/ErrorCodes.cs`, `appsettings.Development.json` (Azurite).
- `tests/SP.Api.Tests/TestSupport/ApiFactory.cs`: default `Storage:*` and a fake `IFileStorage` (a plain `AddSingleton` in `configureServices` wins). `ErrorCodesTests` and `ProvidersControllerTests` (`AssertOwnProfileAsync` property list gets `logoUrl`) need updates. The logo tests need their own copies of the private helpers or a shared one.
- `infrastructure/modules/storage.bicep` (`containerNames` += `logos`), `modules/container-apps.bicep` (web env l.340-350; the endpoint ends with `/`), `infrastructure/README.md` (rows at l.14, l.103, Verify l.215).
- `docker-compose.yml`, `.env.example`, `README.md`: `azurite` (volume, `127.0.0.1` port, healthcheck, API version flag if needed) → `storage-init` (creates `logos`, `photos`, `documents`, exits 0) → `api` (`depends_on`, `Storage__*`). CI smoke has no extra `.env` lines, so all new variables need `:-` defaults.
- `src/client/nginx/default.conf.template` (`img-src`), `nginx/10-check-api-url.sh`, `Dockerfile` (no envsubst filter: an unset variable stays a literal `${…}`), `.github/workflows/ci-cd.yml` `web-image` job.
- `src/client/src/app/api/error-messages.ts` + `.spec.ts`: two texts after the `Profile_*` block. Then `dotnet build` (rewrites `openapi.json`) and `npm run api:generate`.

## Tasks & Acceptance

**Execution:**
- [x] Domain, Application (inspector, handlers, codes, port) and their unit tests: every matrix row with a fake `IFileStorage`, including the conflict clean-up and failed-delete logging.
- [x] Infrastructure options, `BlobFileStorage`, EF mapping, `ProviderReader`, migration and tests (validator, migration, model).
- [x] Api endpoints, rate limit, DTO, codes and integration tests on the container database (isolation, validation, `409`, no token, `logoUrl`).
- [x] Bicep, Compose, `.env.example`, nginx, Dockerfile, CI, READMEs.
- [x] `openapi.json`, the generated client, `error-messages.ts` and its spec.

**Acceptance Criteria:**
- Given Docker Compose, when a PNG is uploaded with curl, then `logoUrl` opens the image from Azurite on `localhost`, and `GET` shows the same link source.
- Given two accounts, when one uploads and the other sends its own id, then the other gets `404` and sees no logo.
- Given a replaced and a removed logo, when `logos` is listed, then only the current blob is left.
- Given the CI checks, when run, then every command passes and `openapi.json` and `generated/` are committed.

## Implementation Notes

- **Package:** `Azure.Storage.Blobs` 12.27.0 (12.28+ needs `Azure.Core` 1.51, newer than `Azure.Identity 1.17.1` builds with).
- **Version:** the logo endpoints take no version from the client (last upload wins); a save collision gives `409`. `UpdateProfile` and `CompleteOnboarding` handlers now take `IFileStorage` so their answers carry `logoUrl`; `ProviderProfile.FromAsync` signs the link.
- **OpenAPI:** `InlineFormFileSchemaTransformer` writes the file as inline `string/binary`; without it NSwag emitted a client that did not compile.
- **Rate limit:** `RateLimiting:LogoUpload`, 10 per 15 minutes per IP (default).
- **Compose:** Azurite 3.37.0 with `--skipApiVersionCheck`; `storage-init` uses `azure-cli` and Azurite's public dev key. New env `BLOB_ORIGIN` on the web image (required, no default).
- **Texts to check by UX:** "Use a JPG or PNG image." and "This image is too big. Use a file up to 2 MB and up to 4096 pixels wide or tall."
- **Known gaps:** a body over the size limit sent without a `Content-Length` (chunked) still gets the bare `400 validation.failed` (with a `Content-Length` it gets `logo_too_large`, after the review patch), and a non-multipart request gets an empty `415`. A failure signing the read link no longer gives `500`: see the post-review decisions in the Spec Change Log. The Azure managed-identity signing path is untested until the staging check. `ProvidersControllerTests.Each_Provider_reads_its_own_profile` fails on this Windows machine (expects `Europe/Kyiv`, gets `America/New_York`); it fails the same way on the baseline.
- **Verified in step 3:** logo-related tests re-run here (Domain 50, Application 59, Infrastructure 59, Api 33, all passed, container tests included). The full suite, format, Release build, vulnerability check, client `npm run check`, Bicep lint and web-image run were reported passing by the implementation subagent, plus a manual Compose check with curl on every matrix row.
- **Tests trimmed (2026-11-13, on the human's request):** 16 weak or duplicate tests removed, no production code touched. `StorageOptionsValidatorTests` 20 → 11 (null options, the http-only public address theory, and the extra rows of the two other theories). `UploadLogoCommandHandlerTests` 27 → 21 and `RemoveLogoCommandHandlerTests` 8 → 7: the exact 2 MB / 4096 px boundary, the over-size and over-pixel cases and the foreign or missing id, all kept end to end in `ProviderLogoTests`. Every row of the I/O matrix still has a passing test, and the ordering, clean-up, failure and bounded-read tests stay at handler level. After the trim: Application 293, Infrastructure 255 (+1 skipped), Domain 124, Architecture 8, Api 296 (+4 skipped, 1 baseline failure).

## Spec Change Log

- **2026-11-13, human decision after a second, external review of commit `3053b05`** (three findings, all approved by the human; the frozen block was changed on the human's instruction):
  - **A.** Triggered by: the `catch` around `SetLogo` and `SaveChangesAsync` deleted the new blob on any exception, including a save that had already committed (triage row 15 was `low`, but five reviewers raised it). Amended: only a "not saved" result deletes the new blob; a throwing save keeps it. Known-bad state avoided: a saved row that points at a deleted blob, a broken logo until the next upload.
  - **B.** Triggered by: the clean-up delete ran with `CancellationToken.None` and a filter that let an SDK timeout through. Amended: a 10-second timeout of its own, and every failure is only logged. Known-bad state avoided: a committed change answered with `500`, a request held for the SDK retry window.
  - **C.** Triggered by: a failure to sign the read link turned every profile answer into `500` (triage row 6 was rejected as `low`, but four reviewers raised it). Amended: `GetReadUrlAsync` returns `string?`, `BlobFileStorage` logs a warning and returns `null`, and the answer carries `logoUrl` `null`. Known-bad state avoided: the Company profile depending on the image store, and a retry after a saved change getting `409`.
  - **KEEP:** the order validate, load, write blob, save, delete the old blob; the `409` and the clean-up of the new blob on a clean "not saved"; the caller's cancellation still propagating out of signing.
  - Not done (follow-up, outside this spec): a test seam for the delegation-key cache, an automated Azurite upload in the CI smoke job.

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap). Findings that several layers filed are one row.

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| 1 | Edge and blind: a body over the request size limit (2 MB + 64 KB) gets a generic `400 validation.failed` with no `logo` field error; the size limit itself has no test | medium | patch | Verified: `InvalidModelStateResponseFactory` returns `ValidationFailed()` with no fields, and the only oversize test sends 2 MB + 1 byte, inside the 64 KB slack. The frozen intent says a file over 2 MB gets `profile.logo_too_large` on `logo`. Fix: that answer for an over-limit body, plus a test (or an endpoint-metadata assertion if the test server does not enforce the limit). |
| 2 | Edge: root `README.md` `docker run` example and CI row for the web image lack `BLOB_ORIGIN`; the documented command now exits | medium | patch | Verified at `README.md:99,105,109`: only `API_URL` is given, and the check script refuses to start without `BLOB_ORIGIN`. Fix: add `BLOB_ORIGIN` to the example and the CI row. |
| 3 | Edge: CI deploys only the web image, and `BLOB_ORIGIN` (and the `logos` container) come from Bicep, so the first deploy of this change fails until Bicep has run | medium | patch | Verified in `ci-cd.yml` (`az containerapp update --image`) and `infrastructure/README.md:103-105`: the web app gets the variable only from a Bicep deployment, and the check script exits without it. Fix: document in the infrastructure README that Bicep goes first. The frozen intent makes the variable required, so no code fallback. |
| 4 | Edge and blind: `ProviderProfile.From` stays public beside `FromAsync`, so a caller can drop the logo link without noticing | low | patch | Verified: `From` has no caller except `FromAsync`. Making it private removes surface and is a one-word fix. |
| 5 | Edge and blind: comment says a blob name is 41 characters | low | patch | Verified: 36 + 1 + 36 + 4 = 77. Fix the comment in `CompanyProfileRules.cs`. |
| 6 | Blind and edge: a signing failure turns profile answers into `500`, even after a committed save | low | rejected | Needs Entra or storage to be down; then an error is more honest than a silently missing logo. The fix adds a catch and a logger to a static method and a visible behaviour choice. |
| 7 | Blind: `RemoveLogo()` raises `Version` with no logo | false | rejected | The design note says both raise `Version`; the handler returns before calling it when there is no logo, and a test covers that. |
| 8 | Blind: the rate limit is per IP, not per Provider | false | rejected | The frozen intent says a per-IP policy, like the other policies. |
| 9 | Blind: no EXIF stripping or re-encode, header-only checks | false | rejected | Excluded by the frozen intent (Never) and accepted in the design note (risk 8). |
| 10 | Blind: orphaned blobs have no clean-up job or lifecycle rule | false | rejected | Accepted in the design note (risk 8): failed deletes are logged. |
| 11 | Blind: `IFileStorage` and `BlobFileStorage` use logo constants, so Photos would inherit them | low | rejected | The port is new and has one use. Changing its signature is public surface for a later task. |
| 12 | Blind and gap: the delete clean-up and log message are copied into both handlers; the event name is not asserted by a test | low | rejected | Same event name on purpose, different ids; a refactor and a new test for a log name, no user harm. |
| 13 | Blind: `DefaultAzureCredential` is broad; `_delegationKey` is not `volatile`; `azure-cli` image is large; `--skipApiVersionCheck` | low | rejected | `DefaultAzureCredential` follows the existing email client; reference reads are atomic and the key is checked again under the lock; the rest is local-dev trade-off. |
| 14 | Blind: the review diff leaves out generated files, and CRLF/BOM differences | false | rejected | That is how the review diff was staged. `openapi.json` is byte-identical on a second build, and `format` and the CI `git diff --exit-code` check the rest. |
| 15 | Edge: `SaveChangesAsync` throws or is cancelled after SQL committed, and the new blob is deleted | low | rejected | Needs a cancel in the microseconds after the commit; the fix adds a re-read branch. |
| 16 | Edge: a second `DELETE` sent at once gets `409` | low | rejected | It is the save-conflict rule (`409 resource.changed_elsewhere`); a retry loop adds complexity. |
| 17 | Edge: a benign profile save between load and save gives `409` and the file must be sent again | false | rejected | Written in the design note (step 5) and the frozen matrix ("Save conflict"). |
| 18 | Edge: a non-multipart request gets an empty `415` | low | rejected | The generated client always sends multipart; the fix adds a mapping. |
| 19 | Edge: `ToPublicUrl` slices the URL without checking its prefix; a SAS-only connection string cannot sign; `appsettings.Development.json` port is fixed | low | rejected | Local use only, with Azurite's own string; covered by the signing and rewrite tests. Guards for setups nobody has. |
| 20 | Edge: a `PUT` with a bad file and another Provider's id gets `400`, not `404` | false | rejected | Design note, data flow steps 2–3: validation before the Provider is loaded. The tests assert it on purpose. |
| 21 | Edge: "last upload wins" in the notes while overlapping uploads give `409` | low | rejected | Wording only in the controller remarks, which already name the `409`. |
| 22 | Gap: real `UploadAsync`, `DeleteAsync` and the delegation-key cache are not run by any test | low | rejected | Accepted in the design note (risk 3) and the frozen intent (no `Testcontainers.Azurite`); the code reads right (`>` renews). A test needs a new seam. Kept as a limit in the summary. |
| 23 | Gap: `BLOB_ORIGIN` derived in Bicep is not evaluated by CI | low | rejected | The expression reads right (`https:`, empty, host, joined) and a wrong value stops the web container loudly. |

Pass 2 (a second, external review of commit `3053b05`, about 40 findings, many repeating rows 1–23). Re-opened by the human: rows 6 and 12 in part (signing failure, clean-up timeout) and row 15 (a save that throws). They became decisions A, B and C in the Spec Change Log. All other findings keep their rows above, with these extra notes:
- The claim that the over-limit branch never runs on real Kestrel is not borne out: MVC's form value provider maps an `IOException` (which `BadHttpRequestException` is) to a model error, which reaches `InvalidModelStateResponseFactory`. Only a body without `Content-Length` still gets the bare `400`. A real-Kestrel test would settle it fully.
- Per-Provider rate limit, EXIF and re-encode, a sweeper for orphans, `volatile` and negative caching of the delegation key, a prefix check in `ToPublicUrl`, a deploy-order check in CI: rejected as before.
- Follow-ups outside this spec: a seam to test the delegation-key cache, an automated Azurite upload in the CI smoke job, `Protocol = Https` on the Azure SAS.

## Design Notes

The alternatives are in the design note (sections 3–4); not redone here. The Azure signing path (user delegation key) cannot run against Azurite, so it is verified only by one real upload on staging, which is a manual step for the human.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass, `openapi.json` unchanged by a second build (Docker is needed).
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- expected: nothing.
- `cd src/client && npm run api:generate && npm run check && npm audit --audit-level=high` -- expected: pass.
- `az bicep lint` and `az bicep build` on `infrastructure/main.bicep`; the CI `web-image` steps run locally if Docker is available.

**Manual checks:**
- Compose with curl: upload PNG, JPEG replace, wrong type, 2 MB + 1 byte, DELETE, a foreign id.
- Staging: sign in, `PUT` a logo, open `logoUrl`, check the CSP and the *Storage Blob Data Contributor* role. Done by the human; the agent cannot reach staging.
