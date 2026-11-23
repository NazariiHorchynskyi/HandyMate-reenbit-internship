---
title: 'QA templates: stakeholders, purpose and agreement'
status: proposed (awaiting agreement)
created: '2026-10-19'
---

# QA templates: solo service provider app

There are three templates, each kept small on purpose:
- [test-plan-template.md](test-plan-template.md)
- [bug-report-template.md](bug-report-template.md)
- [test-case-template.md](test-case-template.md)

Every field in them has a named reader. If nobody reads a field, it comes out.

## Why they must stay small for this project

- **The project is small.** It is an MVP for one-person businesses, built by a small team. The heavy standard templates (IEEE 829 style) would cost more time to fill in than the testing itself.
- **The client won't read long documents.** They are a busy business owner who wants things "as easy as texting". The parts they read (scope, risks, readiness for launch) must fit on one screen.
- **The risks are specific.** Money and "what we agreed" are the product's core promises. The fields focus on them: which side of the app (operator or customer), which device and network, and whether money or the agreement is affected. Generic fields like "module" or "component" don't help here.
- **Pilot operators will report problems.** They are the client's former technicians, and they won't fill in a bug form. They get a three-question feedback form instead, and QA turns their answers into bug reports.

## Stakeholders and purpose

| Artifact | What it is for | Who writes it | Who reads it, and what they need from it |
|---|---|---|---|
| **Test plan** | To agree, *before* testing, what will be tested, on which devices, how risks are covered, and when the product is ready for launch | QA (with the BA) | **Client:** scope, top risks, launch criteria, sign-off. **Developers:** environments, entry criteria, schedule. **BA:** that every feature and business rule is covered. |
| **Bug report** | To get one defect understood, fixed and re-tested without back-and-forth | QA; pilot operators through the feedback form | **Developers:** steps to reproduce, environment, evidence. **BA / product owner:** severity, to decide fix order. **Client:** only Critical bugs, and the open-bug summary before launch. |
| **Test case** | To check one business rule or scenario in a repeatable way, and to show coverage | QA | **QA:** steps and expected result. **Developers:** to reproduce, or as a source for automated tests. **BA:** the link to the feature or rule. **Client:** only the coverage summary in the test plan, never individual cases. |

## Agreement: to confirm with the people who use them

| Who | What to agree | Status |
|---|---|---|
| **Developers** (bug reports, test cases) | Is the bug report enough to reproduce without asking? Are the three severity levels clear? Which tool do we use: Jira, GitHub Issues or a shared sheet? | ☐ Not yet agreed |
| **Client** (test plan) | Are the launch (exit) criteria right? Who signs off? Are 3–5 pilot operators available for acceptance testing? | ☐ Not yet agreed |
| **BA / product owner** (all three) | Do the feature IDs (#1–#8) and question IDs (D6, E1…) work for tracing? Who sets fix priority? | ☐ Not yet agreed |
| **Pilot operators** (feedback form) | Can they answer the 3 questions from their phone in under a minute? | ☐ Not yet agreed |

After each agreement, record any change below and mark the row ✅.

### Change log

| Date | Template | Change | Agreed with |
|---|---|---|---|
| 2026-10-19 | All | First proposal | — |
| 2026-11-02 | Test plan, bug report | v4: Epic 1 plan from the backlog, set up for the GitHub board (2 QA, 3 devs). Bug reports are now filed through `.github/ISSUE_TEMPLATE/bug_report.yml`; `bug-report-template.md` stays as the field reference. | ☐ To agree |
| 2026-11-02 | Test case, bug report | v2 of both. **Test case:** one file per user story in `qa/test-cases/`, with coverage, priority ⭐ Must/Should/Could, level, devices, automation and a filled example. Run results moved to the test-run comment on the Feature. **Bug report:** a field guide to the GitHub Bug form, severity with fix targets, board steps after filing, and the lifecycle (PRs use `Refs #bug`; only QA closes bugs), with an example. | ☐ To agree |
| 2026-11-06 | All | Simple versions after the mentor review, copied from `qa/templates/` (where the PDFs are): [test-plan-simple.md](test-plan-simple.md), [test-case-simple.md](test-case-simple.md), [bug-report-simple.md](bug-report-simple.md). **Test case:** no Type, Actual result or Post-conditions. **Bug report:** no Type of bug or Post-conditions. **Test plan:** no test scenarios section; new entry criteria; a change request added to the suspension criteria; one exit list for the release (100% of test cases executed, at least 95% of executed passed, no Critical/Major or High priority bugs); defect life cycle New → Active → PR review → QA testing → Closed. | ☐ To agree |
