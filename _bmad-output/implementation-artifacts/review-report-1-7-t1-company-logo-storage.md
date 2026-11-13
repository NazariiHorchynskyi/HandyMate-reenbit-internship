# Review report: 1.7-T1 Connect Azure Blob Storage for the Company logo

For the review agent. Every changed file is listed with what changed and why. Links are relative to this file.

- **Commit:** `3053b05ee6dc9dbfe45afe07152d690130568eba` (local, not pushed), on `feature/1.7-edit-the-company-profile`. Baseline: `85399b0a35d2c7f7ea531f30bca815660ffa7050`.
- **Uncommitted follow-up on top of it (2026-11-13):** three decisions A, B, C made after a second, external review. They are described in section 3.8 and marked "(A)", "(B)" or "(C)" in the tables. They are written in the spec's Spec Change Log and in the design note (sections 2, 4, 5).
- **Spec (source of truth):** [spec-1-7-t1-connect-azure-blob-storage-for-the-logo.md](spec-1-7-t1-connect-azure-blob-storage-for-the-logo.md) (frozen intent, I/O matrix, review triage log, change log).
- **Design note:** [design-note-company-logo-storage.md](../../docs/design/epic1/story7/design-note-company-logo-storage.md).
- **Issue:** [1.7-T3 Company logo storage](https://github.com/Reenbit/camp-2026-mmartsinko/issues/37).

## 1. What the change does

A Provider can have one logo. It is stored privately in Azure Blob Storage and shown as a 15-minute read-only link (`logoUrl`) in every Company profile answer.

- `PUT /api/providers/{id}/logo` (multipart): the type comes from the file's first bytes (PNG or JPEG), at most 2 MB and 4096 px a side. Errors are `400 validation.failed` on field `logo` with `profile.logo_type_invalid` or `profile.logo_too_large`.
- `DELETE /api/providers/{id}/logo`: clears the logo, `200` with the profile.
- Both raise the profile `Version`. A replaced or removed blob is deleted after the save (best-effort, bounded, only logged on failure).
- Azure: managed identity and a user delegation key. Local: Azurite and the account key.
- If the read link cannot be signed, the profile still answers `200` with `logoUrl` null (C).
- Out of scope: the client screen, EXIF stripping, copying the logo into sent Documents.

## 2. Verification already done

| Check | Result |
|-------|--------|
| `dotnet format --verify-no-changes`, Release build | pass, 0 warnings; a second build leaves `openapi.json` byte-identical |
| `dotnet test` (Domain 124, Application 293, Architecture 8, Infrastructure 256, Api 301; counts include the follow-up and a later trim of 16 weak or duplicate tests: validator permutations, and handler tests already covered end to end by `ProviderLogoTests`) | pass, except one test that already fails on the baseline: `ProvidersControllerTests.Each_Provider_reads_its_own_profile` expects `Europe/Kyiv`, gets `America/New_York` on this Windows machine |
| `dotnet list package --vulnerable --include-transitive` | no vulnerable packages |
| `npm run api:generate` (generated client unchanged by a re-run), `npm run check` (771 tests), `npm audit --audit-level=high` | pass |
| Bicep lint and build, web image run locally (before the follow-up; the follow-up touches no Bicep or web files) | pass, reported by the implementation agent |
| Manual check on Docker Compose (Azurite) with curl (before the follow-up) | upload, replace, wrong type, too big, DELETE twice, foreign id, no token, rate limit all as in the spec |
| **Not verified** | the Azure managed-identity signing path (needs one real upload on staging, a human step); the CI workflow itself; the follow-up A, B, C was not re-run by hand on Compose |

## 3. Changed files

### 3.1 Domain

| File | What changed | Why |
|------|--------------|-----|
| [Provider.cs](../../src/server/ServiceProvider.Domain/Providers/Provider.cs) | New `LogoBlobName` (nullable), `SetLogo(blobName)` and `RemoveLogo()`; both raise `Version` | The profile owns the reference to its logo blob; a logo change is a profile change, so it must raise the edit-conflict version |
| [CompanyProfileRules.cs](../../src/server/ServiceProvider.Domain/Providers/CompanyProfileRules.cs) | New `LogoBlobNameMaxLength = 200` | One source for the guard and the column length |
| [ProviderTests.cs](../../src/server/tests/ServiceProvider.Domain.Tests/Providers/ProviderTests.cs) | Tests for `SetLogo` / `RemoveLogo` (version, guards) | Cover the new domain methods |

### 3.2 Application

| File | What changed | Why |
|------|--------------|-----|
| [IFileStorage.cs](../../src/server/ServiceProvider.Application/Providers/IFileStorage.cs) | New port: `UploadAsync`, `DeleteAsync`, `GetReadUrlAsync` (returns `string?`, null = the link could not be made, a cancelled token still throws; C), and `LogosContainer` | Application stays free of the Azure SDK; tests use a fake |
| [LogoRules.cs](../../src/server/ServiceProvider.Application/Providers/LogoRules.cs) | New: 2 MB, 4096 px, link lifetime 15 min, clock skew 5 min, clean-up delete timeout 10 s (B) | One place for the limits |
| [ImageHeaderInspector.cs](../../src/server/ServiceProvider.Application/Providers/UploadLogo/ImageHeaderInspector.cs) | New: reads PNG or JPEG type and size from the header in plain code | The type must come from the file, not `Content-Type`; no image library (the spec forbids one) and Application cannot use ASP.NET types |
| [UploadLogoCommand.cs](../../src/server/ServiceProvider.Application/Providers/UploadLogo/UploadLogoCommand.cs), [UploadLogoCommandHandler.cs](../../src/server/ServiceProvider.Application/Providers/UploadLogo/UploadLogoCommandHandler.cs), [UploadLogoResult.cs](../../src/server/ServiceProvider.Application/Providers/UploadLogo/UploadLogoResult.cs) | New upload flow: read at most 2 MB + 1 byte, validate, load the Provider, write the blob, `SetLogo`, save. Only a "not saved" result (conflict) deletes the new blob; a save that throws keeps it (A). The previous blob is deleted after the save, with a 10-second timeout of its own, and any failure is only logged (B) | Design note data flow, steps 2–6. Validation runs before the Provider is loaded so nothing is stored for a bad file |
| [RemoveLogoCommand.cs](../../src/server/ServiceProvider.Application/Providers/RemoveLogo/RemoveLogoCommand.cs), [RemoveLogoCommandHandler.cs](../../src/server/ServiceProvider.Application/Providers/RemoveLogo/RemoveLogoCommandHandler.cs), [RemoveLogoResult.cs](../../src/server/ServiceProvider.Application/Providers/RemoveLogo/RemoveLogoResult.cs) | New remove flow: clear, save, delete the blob after the save (the same bounded, log-only delete; B); without a logo return the profile unchanged | Spec matrix rows "Remove" and "Remove, none" |
| [ProfileErrorCodes.cs](../../src/server/ServiceProvider.Application/Providers/ProfileErrorCodes.cs) | New `profile.logo_type_invalid` and `profile.logo_too_large` | Business error codes for the new validation |
| [ProviderProfile.cs](../../src/server/ServiceProvider.Application/Providers/GetProvider/ProviderProfile.cs) | New `LogoUrl` (null without a logo or when the link could not be made; C); new `FromAsync` signs the link; `From` is private | `logoUrl` is in every profile answer; the link needs the storage, and a public sync `From` could silently drop it |
| [CompleteOnboardingCommandHandler.cs](../../src/server/ServiceProvider.Application/Providers/CompleteOnboarding/CompleteOnboardingCommandHandler.cs), [UpdateProfileCommandHandler.cs](../../src/server/ServiceProvider.Application/Providers/UpdateProfile/UpdateProfileCommandHandler.cs) | Take `IFileStorage` and build the answer with `FromAsync` | Their answers carry `logoUrl` too |
| [DependencyInjection.cs](../../src/server/ServiceProvider.Application/DependencyInjection.cs) | Register the two new handlers | Wiring |
| Tests: [UploadLogoCommandHandlerTests.cs](../../src/server/tests/ServiceProvider.Application.Tests/Providers/UploadLogo/UploadLogoCommandHandlerTests.cs), [RemoveLogoCommandHandlerTests.cs](../../src/server/tests/ServiceProvider.Application.Tests/Providers/RemoveLogo/RemoveLogoCommandHandlerTests.cs), [ImageHeaderInspectorTests.cs](../../src/server/tests/ServiceProvider.Application.Tests/Providers/UploadLogo/ImageHeaderInspectorTests.cs), [LogoImages.cs](../../src/server/tests/ServiceProvider.Application.Tests/Providers/UploadLogo/LogoImages.cs) (test image builder), [CompleteOnboardingCommandHandlerTests.cs](../../src/server/tests/ServiceProvider.Application.Tests/Providers/CompleteOnboarding/CompleteOnboardingCommandHandlerTests.cs), [UpdateProfileCommandHandlerTests.cs](../../src/server/tests/ServiceProvider.Application.Tests/Providers/UpdateProfile/UpdateProfileCommandHandlerTests.cs), [ServiceProvider.Application.Tests.csproj](../../src/server/tests/ServiceProvider.Application.Tests/ServiceProvider.Application.Tests.csproj) | Every matrix row at handler level (type, size, pixels, 404, conflict clean-up, a save that throws keeps the blob, failed or timed-out delete, storage failure, no link); the two older handler tests get the new constructor argument; the csproj links the shared fake | Spec matrix coverage |

### 3.3 Infrastructure code

| File | What changed | Why |
|------|--------------|-----|
| [StorageOptions.cs](../../src/server/ServiceProvider.Infrastructure/Storage/StorageOptions.cs), [StorageOptionsValidator.cs](../../src/server/ServiceProvider.Infrastructure/Storage/StorageOptionsValidator.cs) | New `Storage` section (`BlobEndpoint`, `ConnectionString`, `PublicBlobEndpoint`) and a validator: exactly one of endpoint or connection string | The spec asks for validated options; a wrong setting must stop the start, not fail on the first upload |
| [BlobFileStorage.cs](../../src/server/ServiceProvider.Infrastructure/Storage/BlobFileStorage.cs) | New `IFileStorage` on Azure Blob: upload with `Content-Type`, `DeleteIfExists`, read SAS (account key locally, user delegation key with a cached key in Azure), host rewritten to the public address locally. Signing failures (the key request included) are caught when the caller has not cancelled, logged as warning `LogoReadLinkFailed` (event id 2201) and return null; the failure is not cached (C) | Azure account has no keys; the browser cannot reach `azurite`; the profile must not depend on the image store |
| [DependencyInjection.cs](../../src/server/ServiceProvider.Infrastructure/DependencyInjection.cs) | `AddStorage`: options, validator (`ValidateOnStart` skipped during build-time OpenAPI generation), singleton `IFileStorage` | Wiring; same pattern as email and client options |
| [ProviderConfiguration.cs](../../src/server/ServiceProvider.Infrastructure/Persistence/Configurations/ProviderConfiguration.cs) | `LogoBlobName` max length 200 | EF mapping |
| [20261112175121_AddProviderLogo.cs](../../src/server/ServiceProvider.Infrastructure/Persistence/Migrations/20261112175121_AddProviderLogo.cs), [.Designer.cs](../../src/server/ServiceProvider.Infrastructure/Persistence/Migrations/20261112175121_AddProviderLogo.Designer.cs), [AppDbContextModelSnapshot.cs](../../src/server/ServiceProvider.Infrastructure/Persistence/Migrations/AppDbContextModelSnapshot.cs) | New nullable `nvarchar(200)` column `Providers.LogoBlobName` (generated with `dotnet-ef`) | Persist the logo reference; existing Providers get no logo |
| [ProviderReader.cs](../../src/server/ServiceProvider.Infrastructure/Persistence/ProviderReader.cs) | Takes `IFileStorage` and returns the profile with the link | GET profile carries `logoUrl` |
| [ServiceProvider.Infrastructure.csproj](../../src/server/ServiceProvider.Infrastructure/ServiceProvider.Infrastructure.csproj), [Directory.Packages.props](../../src/server/Directory.Packages.props) | `Azure.Storage.Blobs` 12.27.0 | 12.28+ needs `Azure.Core` 1.51, newer than `Azure.Identity 1.17.1` allows |
| Tests: [BlobFileStorageTests.cs](../../src/server/tests/ServiceProvider.Infrastructure.Tests/Storage/BlobFileStorageTests.cs) (signing, host rewrite; C: null plus warning with a SAS-only connection string and no secret in the log, failure not remembered, a cancelled token still throws), [StorageOptionsValidatorTests.cs](../../src/server/tests/ServiceProvider.Infrastructure.Tests/Storage/StorageOptionsValidatorTests.cs), [AddProviderLogoMigrationTests.cs](../../src/server/tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddProviderLogoMigrationTests.cs), [AddCompanyProfileMigrationTests.cs](../../src/server/tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddCompanyProfileMigrationTests.cs) (one line: `ProviderReader` has a new argument), [ProviderRepositoryTests.cs](../../src/server/tests/ServiceProvider.Infrastructure.Tests/Persistence/ProviderRepositoryTests.cs) (logo save, isolation, conflict), [AppDbContextModelTests.cs](../../src/server/tests/ServiceProvider.Infrastructure.Tests/Persistence/AppDbContextModelTests.cs) (column shape), [InfrastructureServices.cs](../../src/server/tests/ServiceProvider.Infrastructure.Tests/InfrastructureServices.cs) (valid `Storage` settings), [ServiceProvider.Infrastructure.Tests.csproj](../../src/server/tests/ServiceProvider.Infrastructure.Tests/ServiceProvider.Infrastructure.Tests.csproj) | Signing and host rewrite, validator rules, migration on a container database, isolation | Cover the new infrastructure; the host must still start in tests |

### 3.4 API and contract

| File | What changed | Why |
|------|--------------|-----|
| [ProvidersController.cs](../../src/server/ServiceProvider.Api/Controllers/ProvidersController.cs) | New `PUT` and `DELETE {id}/logo`; `PUT` is rate limited, multipart, with a request size limit of 2 MB + 64 KB; `no-store`; one-line `<remarks>` | The endpoints from the spec; reuses `ToActionResult` |
| [UploadLogoRequest.cs](../../src/server/ServiceProvider.Api/Dto/UploadLogoRequest.cs) | New form DTO with a nullable `IFormFile` | A missing file becomes `logo_type_invalid`, not a generic binding error |
| [ProviderProfileResponse.cs](../../src/server/ServiceProvider.Api/Dto/ProviderProfileResponse.cs) | New `LogoUrl` (doc: null when there is no logo or the link could not be made; C) | Contract |
| [ErrorCodes.cs](../../src/server/ServiceProvider.Api/Errors/ErrorCodes.cs) | Publish the two logo codes | They reach `openapi.json` and the client enum |
| [InlineFormFileSchemaTransformer.cs](../../src/server/ServiceProvider.Api/Errors/InlineFormFileSchemaTransformer.cs) | New: writes `IFormFile` as inline `string/binary` in the OpenAPI document | Without it NSwag emitted a client that does not compile (`FileParameter` missing) |
| [DependencyInjection.cs](../../src/server/ServiceProvider.Api/DependencyInjection.cs) | Register the transformer; `InvalidModelStateResponseFactory` answers `logo_too_large` on `logo` for a body over the endpoint's size limit | A file over the request limit must also get the words, not a bare `validation.failed` (a body without `Content-Length` still gets the bare answer) |
| [LogoUploadRateLimitSettings.cs](../../src/server/ServiceProvider.Api/Configuration/LogoUploadRateLimitSettings.cs), [RateLimitingExtensions.cs](../../src/server/ServiceProvider.Api/Extensions/RateLimitingExtensions.cs) | New per-IP policy `logo-upload`, 10 per 15 minutes | A 2 MB upload is limited on its own (spec: per-IP policy) |
| [appsettings.Development.json](../../src/server/ServiceProvider.Api/appsettings.Development.json) | `Storage` block for Azurite | Local run outside Docker |
| [openapi.json](../../src/server/ServiceProvider.Api/openapi.json) | Regenerated by `dotnet build` | New endpoints, `logoUrl`, codes; CI compares it |
| [api-client.ts](../../src/client/src/app/api/generated/api-client.ts) | Regenerated by `npm run api:generate` | New client methods and `logoUrl`; CI compares it |
| Tests: [ProviderLogoTests.cs](../../src/server/tests/ServiceProvider.Api.Tests/Controllers/ProviderLogoTests.cs) (container database; C: GET and PUT answer `200` with null `logoUrl` when the link cannot be made), [InvalidModelStateResponseTests.cs](../../src/server/tests/ServiceProvider.Api.Tests/Errors/InvalidModelStateResponseTests.cs), [ProvidersControllerTests.cs](../../src/server/tests/ServiceProvider.Api.Tests/Controllers/ProvidersControllerTests.cs) (property list gets `logoUrl`), [ErrorCodesTests.cs](../../src/server/tests/ServiceProvider.Api.Tests/Errors/ErrorCodesTests.cs), [ApiFactory.cs](../../src/server/tests/ServiceProvider.Api.Tests/TestSupport/ApiFactory.cs) (default `Storage:*` and the fake storage), [ServiceProvider.Api.Tests.csproj](../../src/server/tests/ServiceProvider.Api.Tests/ServiceProvider.Api.Tests.csproj), [FakeFileStorage.cs](../../src/server/tests/Shared/FakeFileStorage.cs) (in-memory `IFileStorage`, shared by three test projects; C: `ReadUrlUnavailable` switch) | Isolation, validation, `409`, `500`, `401`, rate limit, `logoUrl` in every answer | Matrix coverage on the real pipeline |

### 3.5 Client

| File | What changed | Why |
|------|--------------|-----|
| [error-messages.ts](../../src/client/src/app/api/error-messages.ts), [error-messages.spec.ts](../../src/client/src/app/api/error-messages.spec.ts) | Two texts: "Use a JPG or PNG image." and "This image is too big. Use a file up to 2 MB and up to 4096 pixels wide or tall." (my wording, marked for UX) | The `Record<ApiProblemDetailsCode, string>` type does not compile without a text for each new code |
| [jobs-page.spec.ts](../../src/client/src/app/features/jobs/jobs-page/jobs-page.spec.ts) | `logoUrl: undefined` in a test profile | `logoUrl` is a new field of the generated model |

### 3.6 Infrastructure, local stack, web and CI

| File | What changed | Why |
|------|--------------|-----|
| [storage.bicep](../../infrastructure/modules/storage.bicep) | `logos` added to `containerNames` | Private container for logos (`publicAccess: None` by the existing loop) |
| [container-apps.bicep](../../infrastructure/modules/container-apps.bicep) | Web app gets `BLOB_ORIGIN`, the Blob endpoint without its trailing `/` | The CSP `img-src` needs the Blob origin |
| [docker-compose.yml](../../docker-compose.yml) | `azurite` 3.37.0 (volume, `127.0.0.1` port, healthcheck, `--skipApiVersionCheck`), one-off `storage-init` (creates `logos`, `photos`, `documents`), `api` gets `Storage__*` and waits for `storage-init` | Run the storage locally without an Azure account |
| [.env.example](../../.env.example) | `AZURITE_BLOB_PORT=10000` | Host port setting, with a default in Compose so CI needs no new `.env` line |
| [default.conf.template](../../src/client/nginx/default.conf.template) | `img-src 'self' data: ${BLOB_ORIGIN}` | The browser must be allowed to load the logo from the Blob host |
| [10-check-api-url.sh](../../src/client/nginx/10-check-api-url.sh), [Dockerfile](../../src/client/Dockerfile) | `BLOB_ORIGIN` is required and checked as a bare https origin; comments updated | The image has no `envsubst` filter, so an unset variable would stay a literal `${BLOB_ORIGIN}` in the CSP header |
| [ci-cd.yml](../../.github/workflows/ci-cd.yml) | `web-image` job passes `BLOB_ORIGIN`, checks the `img-src`, and refuses a missing or bad value | Keep the web image test in step with the new variable |

### 3.7 Documentation and BMAD artifacts

| File | What changed | Why |
|------|--------------|-----|
| [README.md](../../README.md) | Compose services table (Azurite, `storage-init`), the port variable, `docker run` example and CI row with `BLOB_ORIGIN` | The documented command would otherwise exit |
| [infrastructure/README.md](../../infrastructure/README.md) | `logos` container, `BLOB_ORIGIN`, the Verify list, a note that the Bicep deployment must run before the first CI deploy of this change; C: without the Blob role a saved logo shows `logoUrl` null, and the warning to look for | CI only updates images, so the web app gets the variable only from Bicep |
| [src/server/README.md](../../src/server/README.md) | New endpoints, `Storage:*` and `RateLimiting:LogoUpload` settings; C: `logoUrl` is null when the link cannot be made and the answer is still `200` | Keep the settings table and the endpoint table complete |
| [design-note-company-logo-storage.md](../../docs/design/epic1/story7/design-note-company-logo-storage.md) | (A, B, C) sections 2, 4, 5 updated and an "Updated" date | The follow-up decisions belong in the design note |
| [epic-1-context.md](epic-1-context.md) | Recompiled by the workflow | The cached copy was older than `EXPERIENCE.md` |
| [spec-1-7-t1-connect-azure-blob-storage-for-the-logo.md](spec-1-7-t1-connect-azure-blob-storage-for-the-logo.md) | The spec, with implementation notes, the review triage log and, after the follow-up, new rules and matrix rows plus a Spec Change Log entry | The change's own account of itself |

### 3.8 Follow-up decisions A, B, C (uncommitted, after a second external review)

Decided by the human on 2026-11-13. Triggers: findings of the second review that several reviewers raised. Files are the ones marked (A), (B) or (C) above.

| Decision | What changed | Why |
|----------|--------------|-----|
| **A.** A save that throws keeps the new blob | The `catch` around `SetLogo` and `SaveChangesAsync` that deleted the new blob is gone; only a "not saved" result deletes it. The test now asserts the blob is kept and the exception goes on | A timeout or dropped connection can come after the commit. A deleted blob under a saved reference is a broken logo; an unreferenced blob is a harmless few KB |
| **B.** Bounded, log-only clean-up | `TryDeleteAsync` in both handlers uses its own `CancellationTokenSource` (`LogoRules.BlobDeleteTimeout`, 10 s) and catches every exception (the `when` filter is gone). New tests: a delete throwing `OperationCanceledException` or `TaskCanceledException` is only logged; the delete gets its own cancellable token | An SDK timeout after a committed save used to turn the `200` into a `500`, and a hung delete could hold the request for the SDK retry window |
| **C.** Signing failure degrades to `logoUrl = null` | `GetReadUrlAsync` returns `string?`; `BlobFileStorage` logs a warning and returns null (the failure is not cached; a cancelled caller still gets the exception); `FakeFileStorage` gets a `ReadUrlUnavailable` switch; docs and `openapi.json` text updated | Before, a signing failure made GET profile, onboarding, edit and both logo endpoints answer `500`, after the data was already saved, so a retry got `409`. The profile (name, phones, `readyToSend`) must not depend on the image store; the client shows initials without a logo |

## 4. What the review agent should look at closely

1. **Upload flow ordering** in `UploadLogoCommandHandler`: validate, load, write blob, save, delete the old blob. After A, only a clean "not saved" deletes the new blob; check that no other path deletes a referenced blob. A throwing save leaves a harmless orphan on purpose.
2. **Signing in `BlobFileStorage`**: the user delegation key cache (reuse only while the key outlives a link by more than 1 minute), `ToPublicUrl`, and the catch from C (cancellation must still propagate, failures must not be cached). The Azure branch has no automated test.
3. **Isolation**: a foreign id gives `404` and writes no blob. For `PUT`, a bad file with a foreign id gives `400` first, by design (validation runs before the load).
4. **Over-limit body**: the branch in `InvalidModelStateResponseFactory` is tested with a hand-built context, because the test server does not enforce the Kestrel limit.
5. **Web image and deploy order**: `BLOB_ORIGIN` has no default, so the web app breaks if the image ships before Bicep.

## 5. Known gaps, accepted and recorded in the spec

- Azure managed-identity signing and key renewal after 2 hours are verified only by the manual staging upload.
- A failure to sign the link is now quiet: profile answers carry `logoUrl` null and only the `LogoReadLinkFailed` warning is logged (C). Nothing alerts on it yet.
- A body over the size limit sent without `Content-Length` (chunked) gets the bare `400 validation.failed`; a non-multipart request gets an empty `415`.
- The two error texts have no agreed UX copy.
- Follow-ups outside this spec: a seam to test the delegation-key cache, an automated Azurite upload in the CI smoke job, `Protocol = Https` on the Azure SAS.
- Rejected findings, with reasons, are in the spec's Review Triage Log (23 rows for the first review, plus the notes for the second one).
