# Design Note: Add the CI/CD pipeline
Story: [ci-cd](https://github.com/Reenbit/camp-2026-mmartsinko/issues/<N>)
Author: <developer> Date: 03/11/2026

## 1. What this touches
`.github/workflows/ci-cd.yml`, `Directory.Build.props` (analyzers, warnings as errors), `.editorconfig` (format rules), Prettier config and the Angular lint/test scripts in `package.json`. 

## 2. Data flow
1. Pull request: 
   - .NET job: restore - `dotnet format --verify-no-changes` - build with analyzers - tests - `dotnet list package --vulnerable --include-transitive`.
   - Angular job: `npm ci` - ESLint - Prettier check - tests (headless) - build - `npm audit --audit-level=high`.
2. Merge to main: the same two jobs, then a `smoke` job. It applies migrations to a throwaway database on the runner, starts the API and calls `/api/status`; the run fails if it does not return 200.
3. A `deploy` job (Azure login via OIDC, migrations and deploy to staging, smoke test of the staging URL) is in the workflow but skipped until Azure services are set up. It is enabled by setting the repository variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_SUBSCRIPTION_ID`.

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
- Analyzers as errors may fail existing code, so the baseline is checked before turning them on.
- A green pipeline does not prove the staging deploy works.
- A wrong federated-credential subject will fail the Azure login later; to be verified then.
- Blast radius: every PR and every merge to main. Verified with a draft PR (checks) and a merge to main (smoke test).

## 6. Technologies
Approved technologies used: GitHub Actions; ESLint, Prettier, dotnet format and Roslyn analyzers for linting and formatting; `dotnet list package --vulnerable` and `npm audit` for dependency scanning; EF Core migrations.


## 7. Questions for the BA/QA intern
None

## 8. Estimate
2 hours: workflow with two jobs and a smoke job, analyzers, format and Prettier config, the gated Azure job, a README section on enabling it, and a verification run on a PR and on main. The Azure setup and staging deploy are not included.