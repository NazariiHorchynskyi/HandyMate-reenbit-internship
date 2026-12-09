---
title: '4.12-T1 The Estimate follows its Job: cancel, back to Active, delete'
type: 'refactor'
created: '2026-12-07'
status: 'done'
route: 'oneshot'
review_loop_iteration: 1
context:
  - '{project-root}/docs/design/epic4/story12/design-note-estimate-follows-its-job.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Estimate already follows its Job (Cancel → Canceled, Move to Active → Draft with the answer cleared, Complete → unchanged, Delete job → a Draft goes with its Line items and events), but the status cascade is two inline calls in `Job.Cancel` and `Job.MoveToActive`, and the card (issue #417) asks for one method on the Job side that Epic 5 extends with the Invoice. The gap tests are committed (`6601b684`) and pass.

**Approach:** Follow the approved design note (sections 3–4): one private `Job.CarryStatusToDocuments()` with a `switch` on the new `Status` (Canceled → `Estimate?.Cancel()`, Active → `Estimate?.Reactivate()`, Completed → nothing), called last by `Cancel`, `MoveToActive` and `Complete`. `JobRepository.Remove` keeps the delete side; its comment says the Invoice joins it in Epic 5. No behaviour, contract, migration or client change; every existing test passes unchanged.

</frozen-after-approval>

## Implementation Notes

- `Job.cs`: private `CarryStatusToDocuments()` (a `switch` on the new `Status`; the `default` arm throws for a status it doesn't know, which no method can set today), called last by `Cancel`, `MoveToActive` and `Complete`; the two inline Estimate calls are gone; the summaries of the three methods say what happens to the Estimate.
- `JobRepository.Remove`: the comment names the events' `ON DELETE CASCADE` and says Epic 5 adds the Draft Invoice there.
- From the review: a Domain test that a refused Move to Active and a refused Complete leave the Estimate alone; the test helper throws on a status it doesn't set up; the Api theory also checks the `/version` poll (410) after Cancel and `customerComment` null on the Customer's page after Generate link.
- No contract change: `openapi.json` differs only in line endings and is not committed. No migration, no client change.
- Checks after both reviews: `dotnet format --verify-no-changes` clean; Release build with no warnings; server 2,757 passed, 11 skipped (one full run had three timing failures under load — two password-reset log tests and a Cancel/Move to Active version test — which passed on their own and in a second full run of the Api project); no vulnerable packages. Client unchanged in this step (3,031 passed at commit A).
- The rules lines (`Job.cs`, `JobRepository.cs` in `.claude/rules/server.md`) and the note's progress section are updated in the task's last step.

## Review Triage Log

Blind Hunter, one pass (floor 7, 10 findings):

1. `default` arm throws after the Job changed — **false**: `Status` is set by the three callers to Canceled, Active or Completed, so the arm can't be reached; failing loudly there is right. A switch expression gives no compile-time check over C# enums either.
2. The `Active` arm looks at the end status, not the change — **low, patched** (comment): `Estimate.Reactivate` itself changes only a Canceled Estimate; the comment now says so and that only MoveToActive gets there today.
3. Only a refused Cancel is tested to leave the Estimate alone — **low, patched**: `A_refused_Move_to_Active_or_Complete_leaves_the_Estimate_alone`.
4. `.claude/rules/server.md` not updated — **low, done at the end of the task** (the task's last step, by exact path).
5. Design note sections 1 and 4 name other test files than the commit — **low, done at the end of the task** in the note's progress section.
6. The Api theory checks less than the note — **low, patched**: the `/version` poll after Cancel and `customerComment` added; the unchanged token is shown by the same link after Generate link (the Provider's read has no link while it is stopped).
7. The spec unfinished — **low, patched** (this section and `status: done`).
8. Doc comments of `Complete` and `Cancel` — **low, rejected**: `Complete`'s summary says the Estimate is not touched, which is the rule; the cascade is named in the method's own comment; an already Canceled Job is refused before the cascade.
9. The test helper ignores an unsupported status — **low, patched**: it throws `ArgumentOutOfRangeException`.
10. The Infrastructure delete test doesn't check the Visits; the Api tests use `DateTimeOffset.UtcNow` — **false**: the Visits are checked by `JobRepositoryTests.Remove_and_save_delete_the_Job_and_its_Visits_in_one_save_and_keep_the_Customer`; every Api test of the project starts the fixed clock at the real time because the access token is checked against it.

bmad-review (adversarial, edge-case-hunter, verification-gap; 19 findings, verification-gap none):

1. Adversarial and edge case: the `default` arm throws after the Job changed — **false**, as Blind Hunter 1.
2. Adversarial: the switch keys on the end status, not the change — **low, rejected**: already answered by the comment (Blind Hunter 2); a reopen route does not exist, and Epic 5 will add its own rule with its transition.
3. Adversarial: no test that a refused Cancel of a Completed Job leaves an answered Estimate — **low, rejected**: `A_refused_Cancel_leaves_the_Estimate_alone` and the new refused Move to Active and Complete test pin "a refused change never reaches the cascade"; the answer adds no new path.
4. Adversarial: the note says Cancel keeps the answer, `Estimate.Cancel` says "not kept" — **low, patched**: the remark now says the answer fields stay while Canceled and `Reactivate` clears them (the code and `Cancel_keeps_the_answer…` agree).
5. Adversarial: the Cancel theory doesn't check the link — **low, rejected**: `EstimateTests.Link.Cancel_clears_the_link_time…` pins it, and the Api theory checks it through HTTP.
6. Adversarial: the Complete theory checks only status and version — **low, patched**: a snapshot of status, version, token, link time and the answer fields, with a link generated before the answer.
7. Adversarial: the variable `draft` holds an Approved Estimate — **low, patched**: renamed `approved`.
8. Adversarial: the Api delete test doesn't check that events existed — **medium, patched**: one event asserted before the delete.
9. Adversarial: `/version` after the delete checks only 404, the Job's own 404 is not checked — **low, patched**: the code `estimate.link_expired` on `/version` and the Job's 404.
10. Adversarial: no `/version` check after Move to Active, no event count across Reactivate or after the second answer — **low, patched**: `/version` 404 `estimate.link_expired`, one event after Move to Active, the second answer's status and two events.
11. Adversarial: hard-coded versions in the Api theory — **low, rejected**: the same style as the existing status and link tests (`new { version = 0 }`, `version = 1`); a changed version rule fails them visibly.
12. Adversarial: the helpers of one partial file, raw SQL table name — **low, rejected**: the partial class already shares helpers this way, and the other count helpers use raw SQL too.
13. Adversarial: the client test proves only rendering, the note names another spec file — **low, rejected** for the test (the version flow is pinned by "after a cancel, Move to Active sends the version the cancel returned"); the note is brought up to date at the end of the task.
14. Adversarial: the spec says done while the rules line and note are pending — **low, rejected**: those are steps of the task, not of this spec; `review_loop_iteration` set to 1.
15. Adversarial: `openapi.json` line-ending churn — **low, deferred** (pre-existing, `.gitattributes`).
16. Adversarial: unsent outbox events deleted with the Job after the merge with 4.10-T1 — **maybe-false, deferred**: a test after the merge.
17. Edge case: a Completed Job's Draft with a working link can still be answered — **medium, already deferred** by 4.8-T1 (`deferred-work.md`, "The answer does not look at the Job's status…"); the card keeps Complete as "status doesn't change".
18. Edge case: `openapi.json` might be committed by a broad add — **false**: the commit stages exact paths.
19. Edge case: (same as 1) — see 1.
