---
title: 'CI runs only the checks a pull request needs, each job costs less, and the PR stack flow is updated'
type: 'chore'
created: '2026-12-16'
status: 'done'
route: 'dispatch'
review_loop_iteration: 1
baseline_commit: 'c40622195ac0dc4a7dd13f59f0f12ebf51efb634'
context:
  - '{project-root}/docs/design/epic1/story1/design-note-ci-checks-a-pull-request-needs.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Every PR into `main` or `feature/**` runs all five check jobs (about 21 billed minutes), whatever it changed; PRs into `task/**` (stack PRs) run nothing; drafts run; jobs have no timeouts; `CLAUDE.md` step 7 still describes the old 1,000-line balanced stack.

**Approach:** Implement the approved design note (issue #636): a `changes` job decides which jobs run, job-level `if:` skips the rest, documentation-only PRs start no run, drafts run nothing, formatting moves into the build, the `dev` stage and Docker builds get cheaper, and step 7 describes the new 2–3 PR stack.

## Boundaries & Constraints

**Always:**
- PR trigger: branches `main`, `feature/**`, `task/**`; types `opened`, `synchronize`, `reopened`, `ready_for_review`; `paths-ignore` = the documentation list, identical on push and PR: `_bmad-output/**`, `docs/**`, `qa/**`, `layouts/**`, `.claude/**`, `**/*.md`. Decision (developer, 2026-12-16, review pass 1): no image or PDF patterns; the only images outside these folders are the app icons in `src/client/public/icons/`, which are shipped files and must run CI and deploy.
- A PR into `task/**` follows exactly the rules of a PR into `feature/**`.
- Push to `main` and Run workflow (any branch) run every check job.
- Every other skip is a job-level `if:`; no third-party action for change detection.
- `Publish images` runs only when `Smoke test`, `Web image` and `Bicep` all have result `success`.
- Docker layer cache: written only on a push to `main` or Run workflow, read always. Keep only if it saves ≥ ~1 min per run and the repo cache stays well under 10 GB; otherwise remove it and record why in Implementation Notes.
- Step 7: at most 3 PRs; PR 1 `task/<short-task-name>-design-and-tests-#<issue>` = design note, layouts, failing tests (fails CI on purpose, never merged before PR 2); PR 2 `task/<short-task-name>-build-#<issue>` = build and review fixes in separate commits; an optional third PR comes last, after PR 2, based on its branch.

**Never:**
- Change what any job checks, concurrency, runners, or the .NET test speed.
- Touch `docker-compose.yml` for caching (local `docker compose up --build` must keep working).
- Push or open throwaway PRs, or run workflows on GitHub, without the developer's yes.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Docs only | PR changes only `**/*.md` or files in the documentation folders (images there included) | No run starts | N/A |
| App icon | PR into `feature/**` changes only `src/client/public/icons/*.png` | `Angular` runs; a push to `main` runs everything and deploys | N/A |
| Client only | PR into `feature/**` changes `src/client/src/**` | `Angular` runs; `.NET`, `Bicep`, `Smoke test`, `Web image` skipped | N/A |
| Server, openapi changed | `src/server/**` incl. `openapi.json` | `.NET` and `Angular` run | N/A |
| nginx into task branch | `src/client/nginx/**`, base `task/**` | `Angular`, `Web image` run (no `dev` stage); `Smoke test` skipped | N/A |
| Compose file | `docker-compose.yml` only | `Smoke test` runs although `.NET`/`Angular` skipped | N/A |
| Workflow file | `.github/workflows/**` | Every check job runs | N/A |
| Into main | any non-docs change, base `main` | `Smoke test`, `Web image` (with `dev` stage) run even if `Angular` skipped | N/A |
| Draft | draft PR, then Ready for review | All jobs skipped; the ready event starts a full decision run | N/A |
| Upstream failure | `.NET` fails | `Smoke test` skipped, run red | N/A |
| Bad C# layout | badly indented `.cs` | `.NET` fails in Build with IDE0055 | N/A |

</frozen-after-approval>

## Code Map

- `.github/workflows/ci-cd.yml` -- the whole pipeline: triggers (push `paths-ignore` already lists 4 paths), `dotnet` (`Check formatting` step to remove), `angular`, `smoke` (needs dotnet, angular; `docker compose up --build ... api`; saves `serviceprovider-api`/`serviceprovider-migrator` on main), `bicep`, `web-image` (needs angular; `docker build --target dev`, `--target web --tag web-test`), `publish-images`, `deploy`. Keep every check step and comment that still holds.
- `src/server/.editorconfig` -- `[*.cs]` section; `Directory.Build.props` already has `EnforceCodeStyleInBuild` and `TreatWarningsAsErrors`.
- `src/client/Dockerfile` -- stages `dev` (npm ci), `build` (npm ci, npm run build), `web`. `src/server/Dockerfile` -- `build` (dotnet restore), `bundle`, `migrator`, `publish`, `api`. Not changed.
- `docker-compose.yml` -- `name: serviceprovider`; `api`/`migrator` build from `./src/server`; required vars `MSSQL_SA_PASSWORD`, `MSSQL_DB`, `JWT_SIGNING_KEY`. Not changed.
- `CLAUDE.md` -- Flow step 7 (lines ~81–87); step 8 stays; Commands keep `dotnet format`.
- `.claude/rules/infrastructure.md` -- `ci-cd.yml` line in Project Structure; GitHub Actions row in Tech Stack.
- `.claude/rules/server.md:338` -- "check, as in CI" comment on `dotnet format`.

## Tasks & Acceptance

**Execution:**
- [x] `.github/workflows/ci-cd.yml` -- triggers per Always; new `changes` job (`timeout-minutes: 5`, `if` not a draft PR, checkout `fetch-depth: 0`, `git -c core.quotePath=false diff --name-only --no-renames base.sha...head.sha` (a rename lists both paths; non-ASCII paths unquoted), bash patterns (`src/client/.dockerignore` also turns on `web` and `web_dev`, `src/server/.dockerignore` turns on `smoke`), outputs `dotnet`, `angular`, `bicep`, `smoke`, `web`, `web_dev`, all `true` outside `pull_request`); path rules per the design note §2 table (`smoke`/`web`/`web_dev` also `true` when base is `main`); every check job `needs: changes` + `if` on its output; `Smoke test` and `Web image` add `!failure() && !cancelled()`; `publish-images` and `deploy` check `needs.<job>.result`; timeouts `.NET` 20, `Angular` 15, `Bicep` 5, `Publish images` 15; remove `Check formatting`; `dev` stage only when `web_dev`; cache via `docker/setup-buildx-action@v3`, `docker/bake-action@v6` (`source: .`, `files: docker-compose.yml`, targets `api`, `migrator`, `load: true`, tags `serviceprovider-api`/`serviceprovider-migrator`, `type=gha` scopes `api`/`migrator`, `mode=max`) then `docker compose up --no-build`, and `docker/build-push-action@v6` for `web` (`load: true`, tag `web-test`, scope `web`); update comments that the change makes wrong.
- [x] `src/server/.editorconfig` -- add `dotnet_diagnostic.IDE0055.severity = warning` under `[*.cs]`, with a comment.
- [x] `CLAUDE.md` -- rewrite step 7 ("Offer to prepare a stack of PRs") per Always; keep the rebase onto `feature/<story>`, each branch based on the one before, linked branches, nothing pushed before a yes; plan table PR, branch, base, commits, approximate lines (information only).
- [x] `.claude/rules/infrastructure.md`, `.claude/rules/server.md` -- describe the `changes` job and path rules; add the Docker actions to the GitHub Actions row if the cache is kept; server.md: CI checks layout through IDE0055 in the build.
- [x] `README.md`, `src/server/README.md` -- correct the CI descriptions the change makes wrong: triggers (a draft starts a run in which every job is skipped), the ignored files (`**/*.md` and the documentation folders), the .NET row without nested parentheses, the `dev` stage, `dotnet format` as a local check.
- [x] `docs/design/epic1/story1/design-note-ci-checks-a-pull-request-needs.md` -- the documentation list loses "images and PDFs" (the developer's decision above), with a short reason.

**Acceptance Criteria:**
- Given the edited workflow, when it is linted with `actionlint` (if available), then it reports no errors.
- Given the server solution, when `dotnet build -c Release` runs, then it has 0 warnings; when one `.cs` line is badly indented, then the build fails with IDE0055.
- Given the 12 checks of issue #636 on a throwaway branch with draft PRs (after the developer's yes), then each result matches the I/O matrix, and billed minutes are recorded before and after.

## Implementation Notes

- `changes` job: `if` not a draft PR; checkout with `fetch-depth: 0` only on a pull request; if `git diff` fails, every output is `true` (the safe side) with a warning. The bash rules were run locally against the I/O matrix (client only, server with openapi.json, nginx into `task/**`, compose only, workflow file, into `main`, client Dockerfile, infrastructure, a root file, push): every output matched.
- `web_dev` follows the design note table exactly: a workflow change alone does not build the `dev` stage unless the base is `main`.
- Smoke test: the `.env` step also writes `MSSQL_DB` and `JWT_SIGNING_KEY` (masked) to `GITHUB_ENV`, so `bake` can interpolate the required variables of `docker-compose.yml` whether or not it reads `.env`. The bake `set:` lines (tags, `cache-from`, and `cache-to` only on push or Run workflow) come from a small step output, so no empty `cache-to` is passed.
- Web image: the `dev` stage builds with plain `docker build` before `setup-buildx-action`, so it keeps the default builder and needs no `--load`.
- `Publish images` requires `Smoke test`, `Web image` and `Bicep` to be `success`; `Deploy` requires `Publish images` to be `success`; both have `!failure() && !cancelled()`.
- Docker layer cache: kept for now as the experiment; the keep-or-drop measurement (two Run workflow runs on a throwaway branch, repo cache size) needs the developer's yes to run workflows on GitHub and is not done. If it saves under about 1 minute a run, remove `setup-buildx-action`, `bake-action` and `build-push-action` (back to `docker compose up --build` and `docker build --target web`) and the Docker actions in the GitHub Actions row of `.claude/rules/infrastructure.md`.
- Also corrected the CI descriptions that the change made wrong in `README.md` (triggers, the .NET formatting step, the `dev` stage) and `src/server/README.md`.
- actionlint is not installed, and running it from its Docker image was not permitted in this session; the workflow was parsed with PyYAML instead (jobs, needs, if, timeouts, identical `paths-ignore` lists checked).
- Step 3 verification (orchestrator): `actionlint` 1.7.12 (PyPI `actionlint-py`) on `ci-cd.yml`: no findings. The `changes` script, extracted from the YAML and run with a stub `git`, passed 10 path scenarios (every path row of the I/O matrix plus a root file) and the `git diff` failure fallback. `dotnet build ServiceProvider.slnx -c Release`: 0 warnings, 0 errors; one badly indented line in `CatalogItem.cs` failed with IDE0055 (restored). The matrix rows Docs only, Draft and Upstream failure depend on GitHub's trigger and job-status handling and can only be proven by the throwaway-branch checks, pending the developer's yes.

## Spec Change Log

- Review pass 1 (2026-12-16). **Trigger:** the image and PDF patterns in `paths-ignore` matched the app icons (intent_gap; the developer chose to drop them), plus three carried patch findings (rename paths, quoted non-ASCII paths, `.dockerignore` files) and README wording. **Amended:** the frozen ignore list and matrix (by the developer), the `ci-cd.yml` task (diff flags, `.dockerignore` patterns), a README task and a design-note task. **Known-bad state avoided:** an icon-only change runs no CI and is never deployed; a file moved out of a watched folder or with a non-ASCII name skips its job; a `.dockerignore` change skips the Docker job it can break. **KEEP** (pass-1 diff saved at `C:/Users/gorch/.claude/jobs/17079a8d/tmp/keep-636-pass1.patch`, which actionlint, a local run of the `changes` script on every path row and the Release build all passed): the `changes` script structure (`case` patterns, the run-everything fallback with a warning when `git diff` fails, the `BASE_REF = main` override, outputs written with `tee`); checkout with `fetch-depth: 0` only on a pull request; the `.env` step also writing `MSSQL_DB` and `JWT_SIGNING_KEY` (masked) to `GITHUB_ENV`; the bake `set:` lines from a step output (no empty `cache-to`); the `dev` stage built with plain `docker build` before `setup-buildx-action`; the `publish-images` and `deploy` conditions with explicit `needs.<job>.result == 'success'`; the edits to `CLAUDE.md` step 7, `.editorconfig`, both rules files and both READMEs.

## Review Triage Log

Review pass 1 (blind hunter, edge-case hunter, verification gap):

| Finding | Claim | Verdict | Evidence and route |
|---|---|---|---|
| EC1, BH1, VG-o2 | Image globs in `paths-ignore` match the app icons; an icon-only change runs nothing and never deploys | medium | Verified: the only images outside the ignored documentation folders are `src/client/public/icons/*.png` (4 files), so the image/PDF globs ignore nothing but shipped app files. The list is written in the frozen block (Always) → intent_gap. |
| EC3, BH2 | `git diff --name-only` lists only the new path of a rename, so a file moved out of a watched tree skips its job | medium | Verified: rename detection is on by default (no `diff.renames` override) and only the destination is printed. Smallest fix `--no-renames` → patch (carried into the re-derivation). |
| EC4 | Non-ASCII paths are quoted by git (`core.quotePath`), match no pattern, and skip their jobs | low | Real but rare (English-only repo); the fix `-c core.quotePath=false` is a direct correction → patch (carried). |
| EC2, VG-o1, BH3 (part) | `src/client/.dockerignore` and `src/server/.dockerignore` shape the image build context but turn on no Docker job | medium | Verified: neither file matches any `case` pattern. They are Docker build definitions like the Dockerfiles the intent lists → patch (carried): `.dockerignore` of the client to `web` and `web_dev`, of the server to `smoke`. |
| BH3 (rest) | package.json, lock file, angular.json, .nvmrc, csproj, Directory.*.props, global.json do not turn on Smoke test / Web image on task PRs | false | The intent (design note, the decided path rule for the Docker jobs) deliberately limits those jobs to Docker files on task PRs and always runs them on a PR into `main`; this is the accepted trade-off, not a defect. |
| EC5, BH9 | A stacked PR retargeted to a new base (an `edited` event) is not re-evaluated | low | Real, and true before this change as well; the rules for `task/**` and `feature/**` are identical, so only a retarget to `main` loses its extra Docker runs, which the stack flow never does (stacks target `feature/**`). Fix adds a trigger type plus a base-change condition → rejected (low, adds complexity). |
| EC6 | Run workflow on a non-main branch writes a `mode=max` cache that can evict main’s | low | Real but the intent (Always) says Run workflow writes the cache, so the measurement can run on a throwaway branch; branch caches expire after 7 days → rejected (intent). |
| EC7 | README says CI does not run on drafts, but a draft starts a run with every job skipped | low | Verified at README.md:91; direct wording correction → patch (carried). |
| EC8, BH6 | CI no longer checks the BOM, line endings and final newline, against "Never: change what any job checks" | false | The intent (issue §4, design note decision 6) removes the `dotnet format` step and accepts exactly this loss; the conditional `dev` stage is also in the intent. |
| BH4 | Rules file says `.github/workflows/**` turns on every job, but it does not set `web_dev` | low | Real doc mismatch in `.claude/rules/infrastructure.md` → defer (fix edits an agent-context file; corrected in Flow step 6). |
| BH5 | CLAUDE.md "the same checks CI runs" still lists `dotnet format`; the rules file's "Smoke test, as in CI" still shows `--build` | low | Real in CLAUDE.md and `.claude/rules/infrastructure.md` → defer (agent-context; Flow step 6). README.md:112 says "the same checks locally", which stays true → no change there. |
| BH7 | The rules file lists the Docker actions as kept before the cache is measured, and nothing tracks the follow-up | low | Real → defer (agent-context file); the deferred-work entry is the tracker of the keep-or-drop measurement. |
| BH8 | Spec Implementation Notes contradict each other on actionlint; status `in-review` with unproven acceptance rows | low | Fix edits this build's spec → rejected. |
| BH10 | CLAUDE.md step 7 does not cover tasks without failing tests or a very large PR 2; a docs-only PR 1 starts no run | low | Real gaps in the new flow text → defer (agent-context; raise in Flow step 6). |
| BH11 | `*.md` vs `**/*.md` in docs; nested parentheses in the README .NET row; no reason given for `fetch-depth: 0` | low | README items are direct corrections → patch (carried); the rules-file wording → defer; the `fetch-depth` comment exists ("The full history, so git diff finds the merge base") → that part false. |
| VG1 | The `changes` path rules have no committed test | low | Real; a regression needs a future edit of the script, and that PR itself runs every job. A committed harness adds new surface → rejected (low, adds complexity); noted for the developer. |
| VG2 | The push-to-main path (cache write, `docker save`, publish, deploy conditions) only runs after merge | maybe-false | Would be high if `Publish images`/`Deploy` skip or `docker save` misses the images. Settled by watching the first push-to-main run → defer. |
| VG3 | The IDE0055 line is itself unguarded | low | Needs someone to delete a commented line; a guard adds a test project change → rejected (low, adds complexity). |

Review pass 2:

| Finding | Claim | Verdict | Evidence and route |
|---|---|---|---|
| EC2-1 | A .NET or Angular job that hits its timeout ends "cancelled", which `!failure() && !cancelled()` does not catch, so Smoke test and Web image run and on `main` untested images publish and deploy | high | Verified: a timed-out job concludes `cancelled`; `failure()` is false for it and `cancelled()` reflects only a cancelled run. Before this change `smoke` used the implicit `success()`, which also skipped on a cancelled need. Fix: `!contains(needs.*.result, 'failure') && !contains(needs.*.result, 'cancelled')` on `smoke` and `web-image` → patch. |
| EC2-2 | GitHub checks `paths-ignore` against the first 300 changed files only, so a >300-file PR whose first 300 are documentation starts no run | low | Mechanism real (documented limit). Checked the two >300-file PRs of the last 60 (#593 into `main`, 420 files; #635, 567 files): the first non-documentation file was at index 2 and 5, so neither would have been skipped. Unlikely in everyday use, and the fix reverses the developer's "documentation-only runs no CI" decision → rejected (low, fix not a direct correction); Run workflow remains the manual fallback. |
| B2-1 | The deferred items are not recorded in `deferred-work.md` | low | True after pass 1 (its defers were moot during the loopback); this pass writes them → addressed by the process. |
| B2-2 = BH4 | Rules file says a workflow change turns on every job, but `web_dev` is not set | low | carried: the rules text still reads as BH4 describes → defer (agent-context; Flow step 6). |
| B2-3 | `.github/workflows/*` also matches `pr-assignees.yml`, so editing it runs every job | low | Real cost only; the issue and design note set `.github/workflows/**` on purpose → rejected (intent). |
| B2-4 | The design note path table lacks the `.dockerignore` patterns and the `--no-renames` / `core.quotePath=false` decisions | low | Verified in the note §2 table; a direct edit of a design document → patch. |
| B2-5, B2-6 = BH5 | CLAUDE.md "the same checks CI runs" lists `dotnet format`; the rules file's "Smoke test, as in CI" shows `--build` | low | carried: both still read as BH5 describes → defer (agent-context; Flow step 6). |
| B2-7a | README says the smoke test and the web image check both wait for .NET and Angular; Web image needs only Angular | low | Verified in the new README sentence; direct correction → patch. |
| B2-7b | README Smoke test row says it runs "the tests that need the database"; those run in the .NET job | low | Pre-existing line, unchanged by this diff → defer. |
| B2-8 | README `dev` stage rule omits `src/client/.dockerignore` | low | Verified; direct correction → patch. |
| B2-9 | CLAUDE.md step 7 does not give the stack merge order (PR 2 into PR 1's branch first, then PR 1 into `feature/<story>`) | low | Real gap in the new flow text → defer (agent-context; Flow step 6), together with BH10. |
| B2-10 | No always-running aggregate job to make a required check | false | No required checks exist on `main`; the design note (risk 10) accepts and documents the later move → not a defect of this change. |
| B2-11 = BH8 | Spec Implementation Notes contradict each other on actionlint | low | carried: fix edits this build's spec → rejected. |
| B2-12 | Converting a PR back to draft does not cancel its running run or replace its checks | low | Real but rare, and a draft cannot be merged; adding `converted_to_draft` adds trigger behaviour → rejected (low, adds complexity). |
| B2-13 = BH7 | The rules file lists the Docker actions as kept before the cache is measured | low | carried → defer (tracked by the deferred-work entry below). |
| VG2-1 = VG1 | The `changes` path rules have no committed test (now wider with the pass-1 rules) | low | carried: same claim, same code shape → rejected as in pass 1. |
| VG2-2 = VG2 | Cache write, `docker save`, publish and deploy conditions run only after merge | maybe-false | carried → defer (watch the first push-to-main run). |

## Verification

**Commands:**
- `cd src/server && dotnet build ServiceProvider.slnx -c Release` -- expected: 0 warnings, 0 errors.
- `actionlint .github/workflows/ci-cd.yml` (or `npx --yes actionlint` equivalent if installed) -- expected: no errors.

**Manual checks (if no CLI):**
- The 12 checks from issue #636 on a throwaway branch, with the cache measurement from two Run workflow runs on that branch.

## After the build (bmad-review, 2026-12-16)

The developer chose 13 of the bmad-review findings; they are fixed in a separate commit on top of the build. The frozen intent above is unchanged except where the developer decided otherwise here.

- Ignore list: `_bmad/**` added to both triggers (developer's decision).
- `changes` job: `git diff -z` (no quoting for any file name; replaces `core.quotePath=false`), a blobless checkout of `.github` only, and the decision written to the run's summary page.
- Smoke test: no secret goes to `GITHUB_ENV` any more (the values stay in `.env`; bake gets placeholders); one cache scope `server`, written by the api build only; Docker's build record artifact and build summary off in Smoke test and Web image.
- `.gitattributes` at the root: `* text=auto eol=lf`, BMAD installer files excluded (`-text`).
- The design note, `.claude/rules/infrastructure.md` and README describe the stronger guard of Smoke test and Web image, Bicep in the publish condition, who writes the cache, and the `web_dev` exception of a workflow change.
- Generated EF migrations checked against IDE0055: an `AddColumn` migration, its Designer file and the regenerated snapshot built with 0 warnings, so no `.editorconfig` exception is needed.
- Not taken: `src/server/global.json` for `Angular`, and `web_dev` for a workflow change (developer's choice).
- `review_loop_iteration: 1` counts loopbacks: pass 1 looped back (the icon decision), pass 2 only patched.

**Open verification (the status `done` covers the build and its review, not these):**
- The 12 checks of issue #636 on a throwaway branch with draft PRs, plus a forced `.NET` timeout: Docs only, Draft, Upstream failure and the timeout rows of the I/O matrix depend on GitHub and have never run.
- The Docker layer cache measurement (`deferred-work.md`).
- The first push to `main` after the merge: `Save the tested api and migrator images`, the cache write, `Publish images` and `Deploy to staging` must run, not skip (`deferred-work.md`).

**Results on GitHub (2026-12-16, throwaway PRs #645–#653 into `task/ci-check-base-#636`):**

| Check | PR | Result |
|---|---|---|
| Documentation only | #645 | No run started, as a draft or when ready |
| Draft | all | While draft: one run with `Changes` and every job skipped; Ready for review started the real run |
| Client only | #646 | Changes, Angular; the rest skipped |
| Server only | #647 | Changes, .NET; the rest skipped |
| openapi.json | #648 | Changes, .NET, Angular (.NET failed at "Check openapi.json is up to date", on purpose) |
| nginx into a task branch | #649 | Changes, Angular, Web image without the `dev` stage |
| Compose only | #650 | Changes, Smoke test although .NET and Angular were skipped |
| Workflow file | #651 | Every check job, all green; Web image without the `dev` stage; bake build and `--no-build` start worked |
| Infrastructure | #652 | Changes, Bicep |
| Failed need, IDE0055 | #653 | .NET failed in Build with IDE0055; Smoke test skipped |

Billed minutes (each job rounded up to a minute): documentation 0 (was about 19), infrastructure 2, compose 5, client 6, server 7, nginx 8, a full run 20 (19 before: `Changes` adds 1; Web image is about 1 minute shorter without the `dev` stage; Smoke test is about 20 s longer with bake and an empty cache).

Docker layer cache: Measured 2026-12-16 on the throwaway branch (seed: Run workflow 49845533700; reads: re-runs of #650 and #649): with the cache, `Smoke test` took 176 s instead of 208 s and `Web image` 57 s instead of 113 s (2 billed minutes less when both run); the Docker cache takes 1.11 GB, 4.6 GB in all with the NuGet and npm caches, which stayed. The first write cost about 4.5 extra minutes (`Smoke test` 345 s, `Web image` 247 s); a later write uploads only changed layers. Kept (developer, 2026-12-16).

Still open: a PR into `main` (needs the new workflow on `main`), a forced timeout, and the first pushes to `main` (that they publish and deploy, and what a repeat cache write costs).
