---
name: pr-description
description: Write the description of a pull request for the current branch. Use when the user says "create a PR description", "write the PR description", "prepare a pull request", or asks to open a PR for a task.
---

# PR Description

Writes the pull request description for the changes on the current branch.

## Input

- The task: an issue link or number, or the task ID (for example `1.3-T3`).
- The base branch (default: the `feature/...` branch this one was created from, otherwise ask me the name).


## Template

```markdown
## Task
Closes #<Issue Number>

## Commit Rationale
Summarize the changes and their purpose (do not refer to the commits hash):
- **What:** General description of the implemented changes.
- **Why:** The problem addressed or requirement fulfilled.
- **Scope:** Affected features, modules, application layers, or infrastructure.

## How It Was Verified

Describe the verification performed and its results.

- **Automated tests:** <Test execution results, passed/failed tests, or not run>.
- **Manual checks:** <Scenarios checked and their results>.
- **Local execution:** <Application startup and runtime verification results>.
- **Other checks:** <Additional validation, if applicable>.

## Use of AI

Describe how AI tools contributed to the implementation.

**AI-assisted work:**
- <Tasks performed or code generated with AI assistance (short list of actions in the past)>.

**Manual work:**
- <Tasks implemented, reviewed, modified, or verified manually (short list of actions in the past)>.

## Impact and Risks

List potential risks, their mitigations, and any impact on other parts of the system.

1. **<Risk / Impact>:** <Description of the potential consequences>.
   - **Mitigation:** <How the risk is addressed>.
2. **<Risk / Impact>:** <Description of the potential consequences>.
   - **Mitigation:** <How the risk is addressed>.

If no significant risks or side effects were identified, state that explicitly.

## Checklist

- [ ] Linting passes.
- [ ] Dependency security scan passes.
- [ ] Automated tests pass.
- [ ] The Design Note is up to date.
- [ ] Definition of Done is met, except for testing and acceptance.
```

## Rules

If you want to include any additional information beyond the template, ask me first.
