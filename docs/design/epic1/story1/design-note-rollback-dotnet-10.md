# Design Note: Roll back the server to .NET 10
Task: 1.1-T9 <!-- TODO: link to the board card -->
Author: Nazarii Horchynskyi Date: 02/11/2026
## 1. What this touches
Server build configuration only. No application code and no client changes.
- `src/server/global.json`: SDK `11.0.100-rc.3.26522.148` → `10.0.403` (roll-forward stays `latestFeature`).
- `src/server/Directory.Build.props`: `TargetFramework` `net11.0` → `net10.0`.
- `src/server/Directory.Packages.props`: `Microsoft.AspNetCore.OpenApi` `11.0.0-rc.3.26522.148` → `10.0.14`. Test packages (xUnit, Microsoft.NET.Test.Sdk, coverlet) don't depend on the framework version and stay as they are.
- `Microsoft.Extensions.DependencyInjection.Abstractions` and `Microsoft.Extensions.Configuration.Abstractions` `10.0.14` added back to `Directory.Packages.props` and referenced from `ServiceProvider.Application` / `ServiceProvider.Infrastructure`. .NET 11 ships them in the base framework, .NET 10 doesn't, so without them the `DependencyInjection` classes don't compile.
- Docs: `src/server/README.md`, root `README.md` and §5/§6 of `design-note-init-project.md`.
## 2. Data flow
No change.
## 3. Alternatives
### Option A: Roll back to .NET 10 (LTS)
- Pros:
  - Generally available, with regular patches; long-term support until 14 Nov 2028.
  - Broader third-party support today (hosting and container images, CI runners, libraries and tools), which is the reason for this task.
  - The server code only uses APIs that exist in .NET 10, so only build settings change.
- Cons:
  - No .NET 11 features (we use none yet).
  - A later upgrade to the next LTS is still needed.
  - The OpenAPI document becomes version 3.1 instead of 3.2, so NSwag generation must be checked against 3.1.
### Option B: Stay on .NET 11 and wait for general availability
- Pros:
  - Newest runtime and C# version; no rework now.
- Cons:
  - Still a pre-release (RC 3) today.
  - Short-term support release; third-party services add support later than for LTS releases.
  - Every developer and CI agent needs the pre-release SDK.
## 4. Chosen approach and why
Option A. .NET 11 currently has more limited support from third-party services. .NET 10 is a released LTS version, and moving to it costs only build-settings changes because no code depends on .NET 11.
## 5. Risks and impact
Low. Only build settings change; no migrations.
- Every developer and CI agent must install the .NET 10 SDK (10.0.403 or a later 10.0 feature band). An SDK of another major version won't build it: `global.json` doesn't roll forward across major versions.
- The C# version goes from 15 to 14, and the analyzer rule set comes from .NET 10. The build may surface different warnings; with warnings as errors, they must be fixed or the change reverted.
- OpenAPI document version 3.2 → 3.1 (see §3).
- Verification: `dotnet build` with 0 warnings, `dotnet format --verify-no-changes`, `dotnet test`, `dotnet list package --vulnerable`; run the API and check `/openapi/v1.json` and the CORS header for `http://localhost:4200`.
## 6. Technologies
ASP.NET Core Web API on .NET 10 LTS (SDK 10.0.403, runtime 10.0.14), Microsoft.AspNetCore.OpenApi 10.0.14.
## 7. Questions for the BA/QA intern
None
## 8. Estimate
30 minutes. That covers installing the .NET 10 SDK, changing the settings files and package references, the verification in §5, and updating the READMEs and the init-project design note.
