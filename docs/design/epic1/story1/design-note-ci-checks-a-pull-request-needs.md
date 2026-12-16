# Design Note: CI runs only the checks a pull request needs, each job costs less, and the PR stack flow is updated
**Task:** [CI: run only the checks a pull request needs, cut the cost of each job, and update the PR stack flow](https://github.com/Reenbit/camp-2026-mmartsinko/issues/636) (Story 1.1: "Project skeleton with the visual system, deployed")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-12-16

## 1. What this touches

The CI/CD pipeline in `.github/workflows/ci-cd.yml`. Today every pull request into `main` or `feature/**` runs all five check jobs (`.NET`, `Angular`, `Bicep`, `Smoke test`, `Web image`), whatever it changed, and a run bills about 21 minutes. After this task a pull request runs only the jobs its changed files can break. A draft runs nothing. Each job does less duplicate work, and every job has a time limit. A push to `main` and Run workflow still run everything, so publishing and deploying stay as they are.

Changed files:
- `.github/workflows/ci-cd.yml`: the new `changes` job, the job conditions, the trigger types, the timeouts, the `dev` stage condition, and the Docker layer cache experiment.
- `src/server/.editorconfig`: `dotnet_diagnostic.IDE0055.severity = warning` for C# files.
- `CLAUDE.md`: step 7 of the Flow, the new PR stack.
- `.claude/rules/infrastructure.md`: the `ci-cd.yml` line, plus the GitHub Actions row if the cache experiment is kept.

`docker-compose.yml` stays unchanged (see decision 5). What the jobs check does not change. Out of scope: the speed of the .NET tests (a separate task), another BOM check, caching the SQL Server image, larger runners, and concurrency.

## 2. Data flow

1. **Trigger.** A pull request into `main`, `feature/**` or `task/**`is opened, gets a push, is reopened or is marked **Ready for review** (`ready_for_review` is added to the trigger types). A push to `main` and Run workflow trigger as before. The `paths-ignore` list of the push trigger gains `layouts/**` and `.claude/**`, and the pull request trigger gets the same list. A PR that changes only documentation therefore starts no run at all.
2. **`changes` job (new, about 10 s).** On a draft pull request it is skipped, and so is every job after it. On a push or Run workflow it sets every output to `true`. On a pull request it checks out the full history (`fetch-depth: 0`), lists the changed files with `git diff -z --name-only --no-renames <base sha>...<head sha>` (the PR's own changes since the merge base; with `--no-renames` a moved file lists both paths, and with `-z` every name is printed as it is, never quoted), and sets one output per decision by matching the list against path patterns in a short bash step. The checkout downloads no file contents (`filter: blob:none`) and checks out only `.github`. The decision and its reason also go to the run's summary page, so a skipped job shows why. No third-party action is used.

   | Output | `true` on a pull request when a changed file matches |
   |---|---|
   | `dotnet` | `src/server/**`, `.github/workflows/**` |
   | `angular` | `src/client/**`, `src/server/ServiceProvider.Api/openapi.json`, `src/server/global.json`, `.github/workflows/**` |
   | `bicep` | `infrastructure/**`, `.github/workflows/**` |
   | `smoke` | `docker-compose.yml`, `src/server/Dockerfile`, `src/server/.dockerignore`, `src/server/dotnet-tools.json`, `src/server/global.json`, `.github/workflows/**`; or the base is `main` |
   | `web` | `src/client/Dockerfile`, `src/client/.dockerignore`, `src/client/nginx/**`, `src/client/ngsw-config.json`, `.github/workflows/**`; or the base is `main` |
   | `web_dev` | `src/client/Dockerfile`, `src/client/.dockerignore`, or the base is `main` |

   Documentation list (the `paths-ignore` of both triggers): `_bmad-output/**`, `docs/**`, `qa/**`, `layouts/**`, `.claude/**`, `_bmad/**` (the BMAD tooling, never shipped), `**/*.md`. Images and PDFs are not listed on their own: those in the documentation folders are covered by the folders, and the only others are the app icons (`src/client/public/icons/`), which are shipped files and must run CI and deploy. A PR that also changes other files runs, and these paths match no job's list.
3. **Check jobs.** Each job `needs: changes` and has a job-level `if:` on its output, never a `paths:` filter on the trigger. GitHub reports a skipped job as "Skipped", and a skipped job counts as passed. `Smoke test` (needs `.NET` and `Angular`) and `Web image` (needs `Angular`) use `if: ${{ !cancelled() && !contains(needs.*.result, 'failure') && !contains(needs.*.result, 'cancelled') && needs.changes.outputs.<x> == 'true' }}`. Without such a guard, a skipped job they need would skip them too, for example `Angular` on a server-only PR into `main`. `!failure()` alone is not enough: a job that hits its timeout ends `cancelled`, not `failure`, and would let them run after untested code.
4. **Inside the jobs.**
   - `.NET` loses the `Check formatting` step (70–90 s). The Build step now fails on bad C# layout through IDE0055.
   - `Web image` builds the `dev` stage only when `web_dev` is `true`.
   - Every job has `timeout-minutes`: `changes` 5, `.NET` 20, `Angular` 15, `Bicep` 5, `Publish images` 15. `Smoke test` 20, `Web image` 20 and `Deploy` 30 are unchanged.
5. **After a merge to `main`.** Every check job runs, then `Publish images` and `Deploy to staging` as before. Their conditions get a `!failure() && !cancelled()` guard. `Publish images` also requires `needs.smoke.result`, `needs.web-image.result` and `needs.bicep.result` to be `success`, so it never publishes without the tested images; `Deploy` requires `needs.publish-images.result == 'success'`.
6. **Docker layer cache (measured experiment).** A push to `main` or Run workflow writes the `type=gha` cache for the server images (one scope, `server`, written by the api build, because api and migrator share the restore stage) and the web image. Every run reads it. Docker's build record artifact and build summary are turned off. Only the `dotnet restore` and `npm ci` layers come from it; `dotnet publish` and `npm run build` still run.

## 3. Alternatives

### How the pipeline knows what changed

#### Option A1: A `changes` job with `git diff --name-only` and bash patterns

- **Pros:**
  - No third-party action: nothing to pin or audit. A popular changed-files action was compromised in a supply-chain attack in 2025.
  - The rules sit in one readable step, and `git diff` can be tried locally.
  - The full history is small (about 57 MB of packs), so `fetch-depth: 0` is cheap.
- **Cons:**
  - We maintain the pattern matching ourselves, a few lines of bash.
  - The job adds at least one billed minute to every run, also on a documentation-only PR.

#### Option A2: The REST API (`gh api .../pulls/<n>/files`) without a checkout

- **Pros:**
  - No clone at all, a few seconds.
- **Cons:**
  - Needs pagination (100 files a page) and has a limit of 3,000 files.
  - It cannot be tried with plain `git`, and it differs from what the issue asks for.

#### Option A3: `dorny/paths-filter`

- **Pros:**
  - Declarative YAML filters, widely used.
- **Cons:**
  - A third-party action, which the issue rules out.

### Where a job is skipped

#### Option B1: A job-level `if:` on the `changes` outputs

- **Pros:**
  - A skipped job still reports a check, and a skipped check counts as passed, so a required check never blocks a PR. `main` has no branch protection now, but this stays correct if it is added.
- **Cons:**
  - Needs a guard on every job that `needs` a job that can be skipped (`!failure() && !cancelled()`, and for `Smoke test` and `Web image` also no `cancelled` need, because a timed-out job ends `cancelled`).

#### Option B2: `paths:` filters on the `pull_request` trigger

- **Pros:**
  - The least YAML.
- **Cons:**
  - Works per workflow, not per job. A required check from a workflow that did not run stays "Expected" forever and blocks the merge.

### Whether a PR into a `task/**` branch runs CI

The trigger lists only `main` and `feature/**`. Yet 31 of the last 60 PRs were based on a `task/**` branch, and in the new stack PR 2 is always based on PR 1's branch. Today such a PR starts no run of its own. Retargeting it after PR 1 is merged is an `edited` event, which does not start a run either, so PR 2 is checked only after its next push.

#### Option C1: Keep the trigger as it is

- **Pros:**
  - No change outside the issue's list.
- **Cons:**
  - The build PR of a stack is not checked when it is opened, and the path rules for task branches in the issue never apply.

#### Option C2: Add `'task/**'` to the `pull_request` branches

- **Pros:**
  - The build PR is checked against its own changes. With the path rules, that costs only the jobs it touches.
- **Cons:**
  - More runs in total (one per stack PR). Most of them are short thanks to the path rules.

### How a documentation-only PR skips CI

#### Option D1: The run starts, and the `changes` job skips every job

- **Pros:**
  - Every check reports "Skipped", which would satisfy required checks if branch protection is added later.
- **Cons:**
  - The `changes` job still bills at least 1 minute.
  - It needs an extra condition, so that a PR into `main` that changes only documentation does not start `Smoke test` and `Web image`.

#### Option D2: `paths-ignore` on the pull request trigger, the same list as the push trigger

- **Pros:**
  - No run starts, so the cost is 0 minutes.
  - One documentation list for both triggers, and simpler conditions in the `changes` job.
- **Cons:**
  - The PR shows no checks. If required checks are ever added to `main` or `feature/**`, a documentation-only PR would wait for them forever.

### Where the optional third PR of a stack goes

#### Option G1: Before PR 1 or between PR 1 and PR 2 (for example a refactor that must land first)

- **Pros:**
  - The build PR reads against code that is already refactored.
- **Cons:**
  - It breaks the recommended pair: PR 1 is no longer the first PR, or PR 2 no longer follows PR 1.

#### Option G2: Last, after the build PR, based on its branch

- **Pros:**
  - The two recommended PRs stay unchanged. The third one only adds to them.
- **Cons:**
  - A refactor that the build depends on cannot go in its own PR; it goes into PR 2 as its own commit.

### Docker layer cache: how the cache is wired

#### Option E1: `cache_from`/`cache_to` in `docker-compose.yml`, and `docker/build-push-action` for the web image

- **Pros:**
  - The cache settings sit next to the build settings.
- **Cons:**
  - The `gha` cache needs the GitHub runtime token. That token exists only inside CI, and the default local Docker driver cannot export a cache, so local `docker compose up --build` would fail or need workarounds.

#### Option E2: `docker/bake-action` reads `docker-compose.yml` and the workflow sets the cache with `set:`; `docker/build-push-action` builds the web image

- **Pros:**
  - `docker-compose.yml` and local development stay unchanged.
  - Docker's own actions pass the runtime token to the `gha` cache. A plain `docker buildx` in a `run:` step does not get it.
  - `load: true` and fixed tags (`serviceprovider-api`, `serviceprovider-migrator`, `web-test`) keep `docker compose up --no-build`, `docker run` and `docker save` working.
- **Cons:**
  - Three new actions (`docker/setup-buildx-action`, `docker/bake-action`, `docker/build-push-action`) and a different build step in `Smoke test`.

#### Option E3: A registry cache in GitHub Container Registry

- **Pros:**
  - Not counted against the 10 GB Actions cache.
- **Cons:**
  - PR runs need registry access, and the cache images need housekeeping. Too much for an experiment.

### How C# formatting is checked

#### Option F1: Keep `dotnet format --verify-no-changes`

- **Pros:**
  - Also checks the UTF-8 BOM, line endings and the order of using directives.
- **Cons:**
  - 70–90 s per run, and it repeats the style and analyzer checks that the build already runs (`EnforceCodeStyleInBuild` is on).

#### Option F2: IDE0055 as a warning in the build (`TreatWarningsAsErrors` is on)

- **Pros:**
  - Costs nothing in CI. Tried on a copy: clean code builds with 0 warnings, and bad indentation fails the build.
- **Cons:**
  - The BOM, line-ending and using-order checks are lost in CI.
  - A badly formatted file now also fails a local build.

## 4. Chosen approach and why

1. **Detecting changes: Option A1, a `changes` job with `git diff`.**  
   **Reason:** it is what the issue asks for, has no third-party dependency, is easy to read and try locally, and the history is small enough to clone in full.

2. **Skipping: Option B1, a job-level `if:`: `!cancelled() && !contains(needs.*.result, 'failure') && !contains(needs.*.result, 'cancelled')` on `Smoke test` and `Web image`, `!failure() && !cancelled()` with explicit results on `Publish images` and `Deploy`.**  
   **Reason:** a skipped job counts as passed, so nothing blocks a merge, and the jobs after a skipped job still run when they should, but never after a need that failed, timed out or was cancelled. `Publish images` also checks that `Smoke test`, `Web image` and `Bicep` succeeded, so a skipped image job can never lead to publishing old or missing images.

3. **PRs into `task/**`: Option C2, add `'task/**'` to the trigger branches. A PR into a task branch follows exactly the same rules as a PR into `feature/**`.**  
   **Reason:** decided by the developer. The new stack puts the build in PR 2, which is based on PR 1's branch, so the build is checked when its PR is opened, and only the jobs its files can break run. Only a PR into `main` gets the extra rule for `Smoke test` and `Web image`.

4. **Documentation-only PR: Option D2, `paths-ignore` on the pull request trigger.**  
   **Reason:** decided by the developer: a documentation-only PR runs no CI at all, into any base. `main` has no branch protection or required checks, so a PR without checks can still be merged. Every other PR into `main` runs both Docker jobs. This differs from the issue, which asks for no `paths:` filter on the pull request trigger; the PR description says so.

5. **Docker layer cache: Option E2, an experiment that is measured.**  
   **Reason:** it leaves `docker-compose.yml` and local development alone, and Docker's actions handle the cache token. A push to `main` or Run workflow writes the cache (`mode=max`, because the restore layers are in the build stage; the server images share one scope written by the api build), and every run reads it. It is measured by seeding it with one Run workflow and then timing a pull request run, which only reads it. Measured 2026-12-16 on the throwaway branch (seed: Run workflow 49845533700; reads: re-runs of #650 and #649): with the cache, `Smoke test` took 176 s instead of 208 s and `Web image` 57 s instead of 113 s (2 billed minutes less when both run); the Docker cache takes 1.11 GB, 4.6 GB in all with the NuGet and npm caches, which stayed. The first write cost about 4.5 extra minutes (`Smoke test` 345 s, `Web image` 247 s); a later write uploads only changed layers. Kept (developer, 2026-12-16). Pull requests can read caches only from their own branch, their base and `main`. The cache is kept only if it saves at least about 1 minute per run and the repository cache stays well under 10 GB (3.5 GB used now). Otherwise it is removed and the PR says why.

6. **Formatting: Option F2, IDE0055 in the build.**  
   **Reason:** it removes 70–90 s from every .NET run, and the build already enforces every other style rule. The local `dotnet format ServiceProvider.slnx --verify-no-changes` stays in `CLAUDE.md` for the BOM, line endings and using-directive order.

7. **Draft PRs, the `dev` stage and timeouts as in the issue.**  
   **Reason:** a draft is not ready for review, so it runs nothing until "Ready for review". The `dev` stage only checks the Dockerfile used by local Compose. The timeouts are about twice the longest of the last 30 runs.

8. **The PR stack flow in `CLAUDE.md` step 7.** Retitled "Offer to prepare a stack of PRs":
   - **Limit:** a task has at most 3 PRs. The 1,000-line limit, the Balance rule and the advice to split along a natural seam are removed.
   - **Recommended, 2 PRs:**
     - PR 1, `task/<short-task-name>-design-and-tests-#<issue>`: the design note, the layouts and the failing tests.
     - PR 2, `task/<short-task-name>-build-#<issue>`: the build and the review fixes, in separate commits (one for the build, one or more for the fixes).
   - **A third PR** only when the task needs it. It comes last, after the build PR, and is based on PR 2's branch: `task/<short-task-name>-<part>-#<issue>`, where `<part>` says what it holds (Option G2, decided by the developer). The issue's example of a refactor that must land first is dropped; such a refactor goes into PR 2 as its own commit.
   - **Kept:** the rebase onto the latest `feature/<story>`, each branch based on the one before, branches linked to the issue, nothing pushed or opened before the developer says yes.
   - **Plan table:** PR, branch, base, commits, approximate lines. The lines are information only. The table marks PR 1 as failing CI on purpose: it must not be merged before PR 2.
   - **Step 8** (`pr-description`, "one for each PR of the stack") still reads correctly and stays.  
   **Reason:** it records the developer's decisions of 2026-12-16 and keeps the parts of the flow that still work.

## 5. Risks and impact

1. **A path rule misses a file that can break a job:** a task PR skips a job it needed, and the failure shows up only on the PR into `main` or after the merge. Examples: `src/server/global.json` used by the Angular job's NSwag, or root files such as `.gitattributes` and `.env.example`, which match no list. A push to `main` and every PR into `main` still run everything that matters, and Run workflow on a branch runs everything on demand.
2. **A job skipped by mistake after a skipped job, or run after a timed-out one:** without the guard, `Smoke test` and `Web image` would quietly skip on a server-only PR into `main`; with `!failure()` alone, they would run after a `.NET` or `Angular` job that timed out. Checks 2, 3 and 8 below cover the first; a forced timeout covers the second.
3. **Publishing with missing images:** the guard on `Publish images` is loosened. The explicit `result == 'success'` checks for `Smoke test` and `Web image` keep it from publishing without them.
4. **A draft PR shows every check as skipped:** a draft cannot be merged, and "Ready for review" starts the real run. A PR merged straight after being marked ready, before its run finishes, is a team habit to avoid.
5. **Formatting:** the BOM and using-directive order are checked only locally now; a root `.gitattributes` (`* text=auto eol=lf`) keeps line endings at LF without a check. A badly formatted file also stops a local build or test run until `dotnet format` fixes it. Generated EF migrations are not affected: an `AddColumn` migration with its Designer file and the regenerated model snapshot built with 0 warnings (checked 2026-12-16).
6. **The Docker cache does not pay off,** or it crowds out the npm and NuGet caches (10 GB per repository, least recently used first). It is an experiment with a keep-or-drop rule, and the result goes into the PR. `bake` reads `docker-compose.yml`, so the `.env` step must run before the build.
7. **Billed minutes:** a documentation-only PR costs 0 instead of about 21. Every other PR pays at least 1 minute for the `changes` job, so a client-only PR costs about 5.
8. **Breaking the pipeline itself:** any change to `.github/workflows/**` runs every job, so this task's own PR exercises the full path. The skip paths are checked on a throwaway branch with draft PRs.
9. **The new stack flow:** PR 1 fails CI on purpose. Merging it alone leaves a red `feature/<story>` branch, which the plan table and the PR description must state.
10. **Required checks added later:** with `paths-ignore` on the pull request trigger, a documentation-only PR has no checks. If branch protection with required checks is ever turned on, such a PR waits for them forever. Then the documentation list moves from the trigger into the `changes` job (Option D1).

## 6. Technologies

- GitHub Actions: `pull_request` (types `opened`, `synchronize`, `reopened`, `ready_for_review`), job outputs, the step summary, `needs`, `if:` with `!failure()`, `!cancelled()`, `contains(needs.*.result, …)` and `needs.<job>.result`, and `timeout-minutes`.
- `actions/checkout@v4` with `fetch-depth: 0`, `git diff --name-only`, bash.
- Docker Buildx with the `gha` cache backend: `docker/setup-buildx-action@v3`, `docker/bake-action@v6`, `docker/build-push-action@v6` (experiment).
- .NET 10 SDK analyzers: IDE0055 with `EnforceCodeStyleInBuild` and `TreatWarningsAsErrors`.

## 7. Questions for the BA/QA intern

- **Testing:** The checks are the 12 from the issue, run on a throwaway branch with draft PRs. Check 1 now expects that no run starts at all (instead of every job skipped). Check 12 expects 0 minutes for a documentation-only PR and about 5 for a client-only PR.
- **Future considerations:** The .NET test speed task, and branch protection with required checks on `main` (see risk 10).

## 8. Estimate

8 hours.

- `changes` job, path rules and job conditions: 2 h;
- draft PRs, the `task/**` trigger, timeouts, `dev` stage condition, formatting rule: 1 h;
- Docker layer cache experiment, measuring it and the keep-or-drop decision: 2 h;
- `CLAUDE.md` step 7 and `.claude/rules/infrastructure.md`: 0.5 h;
- the 12 checks on a throwaway branch with draft PRs, comparing billed minutes: 2.5 h.
