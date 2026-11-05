# Design Note: Add the CI/CD pipeline
Story: [ci-cd](https://github.com/Reenbit/camp-2026-mmartsinko/issues/9)
Author: Andriy Kravchenko  Date: 03/11/2026

## 1. What this touches
- New: `.github/workflows/ci-cd.yml` and a "CI" section in the root `README.md` (what runs, how to repeat it locally).
- Used as they are, not changed: `src/server/Directory.Build.props` (analyzers, warnings as errors), `src/server/.editorconfig` (format rules), `src/client/.prettierrc`, `src/client/eslint.config.js` and the `lint`, `format:check`, `test`, `build` scripts in `src/client/package.json`. They were added with the project skeleton, so the baseline already passes.
- Trigger: pull requests into `main` or `feature/**`, and manual `workflow_dispatch`. Each stack is one job, and the two jobs run in parallel (no `needs`); `contents: read` is the only permission, and a new push to the same ref cancels the running one.

## 2. Data flow
**Pull request (implemented).**
1. Pull request, two parallel jobs:
   - .NET job (`src/server`, SDK from `global.json`): restore - `dotnet format --verify-no-changes` - build with analyzers - tests - `dotnet list package --vulnerable --include-transitive`. That command exits 0 even when it finds something, so the step reads its output and fails on "has the following vulnerable packages".
   - Angular job (`src/client`, Node from `.nvmrc`): `npm ci` - ESLint - Prettier check - tests (Vitest on jsdom, headless, no browser to install) - build - `npm audit --audit-level=high`. `npm run build` does not lint or check formatting, so those are separate steps.

**Merge to main and deploy (planned, not in the workflow).**
2. Merge to main: the same two jobs, then a `smoke` job. It starts SQL Server 2022 as a service container on the runner, applies the migrations with the migration bundle (the same one as the Compose `migrator`), starts the API and calls `/api/status`; the run fails if it does not return 200. `/api/status` and the health endpoints exist now. The workflow also needs a `push` trigger on `main`.
3. A `deploy` job (Azure login via OIDC, push images to GitHub Container Registry, start the migrator job, update `api` and `web` in Container Apps, smoke test of the staging URL) follows the Azure note (1.1-T7/T8). It is in the workflow but skipped until the Azure services are set up, and is enabled by setting the repository variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_SUBSCRIPTION_ID`. The staging database may be paused, so the smoke call to the staging URL retries.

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
Option A. The repository, PRs and board are already in GitHub, and GitHub Actions is on the approved list. It runs the checks now without Azure; the Azure deploy is added behind a condition when services are configured, with OIDC and no stored secrets.

## 5. Risks and impact
- Analyzers as errors may fail existing code. The baseline was checked: the Angular steps pass locally; the .NET steps could not be run locally (SDK 10.0.302 installed, 10.0.403 required), so the first run of the .NET job on the PR is the real check.
- The `dotnet` and `angular` jobs have no dependencies between them, so a failure in one does not stop the other; both results show as separate checks on the PR.
- `npm audit` currently reports a moderate `minimatch` issue through ESLint; it is below the `high` threshold, so it does not fail the job. A new high finding can fail an unrelated PR; then the dependency is updated or the finding is reviewed.
- A green pipeline does not prove the staging deploy works.
- A wrong federated-credential subject will fail the Azure login later; to be verified then.
- Blast radius: every PR and every merge to main. The PR checks are verified with a draft PR; the smoke test with a merge to main.

## 6. Technologies
Approved technologies used: GitHub Actions; ESLint, Prettier, dotnet format and Roslyn analyzers for linting and formatting; `dotnet list package --vulnerable` and `npm audit` for dependency scanning; EF Core migration bundle and SQL Server 2022 (smoke job).


## 7. Questions for the BA/QA intern
None

## 8. Estimate
1 hour for the pull request checks: workflow with the two jobs, the vulnerable-packages check, the README section, and a verification run on a PR.

2 hours for the rest: `smoke` job with SQL Server and the migration bundle, the `push` trigger on `main`, the gated Azure job, a README section on enabling it, and a verification run on main. The Azure setup and staging deploy themselves are not included.
