# Design Note: Add the CI/CD pipeline
Story: [ci-cd](https://github.com/Reenbit/camp-2026-mmartsinko/issues/9)
Author: Andriy Kravchenko  Date: 03/11/2026

## 1. What this touches
- New: `.github/workflows/ci-cd.yml` and a "CI" section in the root `README.md`.
- Used as they are: analyzers and format rules (`Directory.Build.props`, `.editorconfig`), the Angular `lint`, `format:check`, `test`, `build` and `api:generate` scripts, `docker-compose.yml`, the server `Dockerfile` and `infrastructure/bicepconfig.json`.
- Trigger: pull requests into `main` or `feature/**`, pushes to `main`, and manual `workflow_dispatch`. A new push to a pull request cancels its running checks; a run on `main` is never cancelled, so a deploy can't be cut off.

## 2. Data flow
`dotnet`, `angular` and `bicep` run in parallel; `smoke` waits for the first two; `publish-images` and `deploy` run only after a push to `main`.

1. **`dotnet`**: restore - `dotnet format --verify-no-changes` - build with analyzers - check that `openapi.json` is up to date - tests - `dotnet list package --vulnerable --include-transitive` (it exits 0 even with findings, so the step fails on its output).
2. **`angular`**: `npm ci` - check that the NSwag-generated API client is up to date (needs the .NET SDK) - ESLint - Prettier check - tests (Vitest, headless) - build - `npm audit --audit-level=high`. `npm run build` does not lint, so these are separate steps.
3. **`bicep`**: `az bicep lint` and `build` for `infrastructure/main.bicep`; lint rules are errors.
4. **`smoke`**: starts `sqlserver`, `migrator` and `api` with Docker Compose (random database password and JWT key, masked), waits until `api` is healthy, calls `/health/ready` and `/api/status` (both must return 200) and runs `dotnet test` with `TEST_CONNECTION_STRING`, so the database tests run instead of being skipped. This also checks the `api` and `migrator` Docker targets.
5. **`publish-images`** (`packages: write`): pushes the `api` and `migrator` images to `ghcr.io/reenbit/camp-2026-mmartsinko/<name>` as `sha-<7 characters>` and `main`. No `web` image yet: the client `Dockerfile` has no production target.
6. **`deploy`** (push to `main`, after `publish-images`, `id-token: write`, one at a time): Azure login via OIDC, point the migrator job at the new image and start it (the job waits for it to finish; if it fails, the apps are not updated), update `api` to the new image, then call `/api/status` on the staging URL with retries (the apps scale to zero and the database may be paused). It is skipped until the repository variable `AZURE_CLIENT_ID` is set, together with `AZURE_TENANT_ID` and `AZURE_SUBSCRIPTION_ID`. `web` is not updated: no web image is built yet, so it stays on its current image. Azure note 1.1-T7/T8.

**Azure access for it:** the managed identity `id-service-provider-github` is declared in Bicep (`infrastructure/modules/identities.bicep`) with a federated credential `github-main` that trusts only workflow runs of this repository on the `main` branch (no stored secret). The organization uses immutable subject claims, so the subject carries the owner and repository IDs, not their names (the first deploy run failed with `AADSTS700213` until the credential used the subject printed by `azure/login`). Trusting a GitHub environment instead would allow required reviewers, but needs a repository admin; it is left for later. The identity has Container Apps Contributor and Container Apps Jobs Contributor on the resource group; the developer group can't assign them (its role-assignment right covers four other roles), so an administrator did, and the template leaves them out. Steps are in `infrastructure/README.md`. Pushing to GitHub Container Registry needs no Azure role (`GITHUB_TOKEN` is enough; confirmed by a temporary test job).

## 3. Alternatives
### Option A: GitHub Actions
- Pros:
  - The code, PRs and board are already in GitHub, so there is nothing new to set up or pay for.
  - Workflow lives in the repo and is reviewed like code.
  - Native OIDC to Azure (no stored secrets) and ready actions for .NET, Node and Azure.
- Cons:
  - Tied to GitHub; moving to another platform means rewriting the workflow.
  - Complex pipelines can get verbose in YAML.
### Option B: Azure DevOps Pipelines
- Pros:
  - Tight integration with Azure deployments and environments with approvals.
  - Built-in test and artifact reporting.
- Cons:
  - A second system next to GitHub: separate project, permissions and PR status wiring.
  - Not in the approved list and needs the mentor's decision.

## 4. Chosen approach and why
Option A. The repository, PRs and board are already in GitHub, and GitHub Actions is on the approved list. The checks run now without Azure; the deploy is added behind a condition, with OIDC and no stored secrets. The smoke test uses Compose because it runs the same Dockerfiles, migration bundle and health check as local development and staging.

## 5. Risks and impact
- The baseline passes locally (format, build with 0 warnings, tests, vulnerability check, all Angular steps, the smoke steps, and the Bicep lint, build and parameter build with the standalone Bicep CLI). `publish-images` and `deploy` have run on GitHub: the images were pushed, and the deploy logged in through OIDC, ran the migrations (`Succeeded`), updated `api` and got `200` from `/api/status` on staging (environment `Staging`, last migration applied).
- `npm audit` reports a moderate issue (`minimatch` through ESLint), below the `high` threshold. A new high finding can fail an unrelated PR.
- `smoke` adds minutes to every PR. Branches that add services or settings must update it: the sign-in branches need `JWT_SIGNING_KEY` (already written), and the email branch adds `mailpit` and tests that need `TEST_MAILPIT_SMTP` and `TEST_MAILPIT_URL`, which the job doesn't set yet.
- `publish-images` creates private packages on every merge to `main`; old tags pile up.
- The deploy is checked only through the API: `web` still runs the placeholder image, so the Angular client is not deployed. A wrong federated-credential subject fails the login (`AADSTS700213`); the organization's immutable subject must be used.
- Azure email (Communication Services) is not provisioned; it belongs to the deployment work.
- Blast radius: every PR and every merge to `main`. Verified with a draft PR (checks) and a merge to `main` (smoke test, image push).

## 6. Technologies
GitHub Actions; Docker Compose; ESLint, Prettier, dotnet format and Roslyn analyzers; `dotnet list package --vulnerable` and `npm audit`; EF Core migration bundle and SQL Server 2022; NSwag; Bicep linter and Azure CLI; GitHub Container Registry; Azure managed identity with a federated credential (OIDC).

## 7. Questions for the BA/QA intern
None

## 8. Estimate
4 hours: the `dotnet` and `angular` jobs, `smoke`, `bicep`, the generated-file checks, `publish-images`, `deploy`, the README section, the Azure deploy identity in Bicep, and verification on a PR and on `main`. Not included: the role assignment (an administrator), the repository variables, the `web` image, and the Azure setup that the first deploy needs.
