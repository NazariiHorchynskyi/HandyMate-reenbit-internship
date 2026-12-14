---
name: design-note
description: Create a design note for a task before implementing it. Use when the user says "create a design note", "write a design note for <task>", or gives a task or issue to design before coding.
---

# Design Note

Writes the design note for one task. The developer reviews and agrees on it before any code is written.

## Input

- The task: an issue link or number, or the task ID (for example `1.3-T3`) and its title.


## Where the note goes

- Folder: `docs/design/epic<N>/story<M>/`
- File: `design-note-<short-kebab-case-title>.md`

## Template

```markdown
# Design Note: <task ID>. <title>
**Task:** [<Task ID> <Issue Title>](<Issue Link>) (Story <N.M>: "<Story Title>")  
**Author:** <Git User Name>  
**Date:** <YYYY-MM-DD>>

## 1. What this touches
// few sentences about the target of the task, 

## 2. Data flow
Describe the main sequence of actions and data transformations.

1. <Initial action or trigger>.
2. <Processing or validation>.
3. <Data retrieval, transformation, or persistence>.
4. <Result or response>.

Focus on the sequence and data changes rather than implementation details.

## 3. Alternatives
Document the relevant design decisions and possible implementation approaches.

### <Decision / Question>

#### Option A1: <Option Name>

- **Pros:**
  - <Advantage>.
- **Cons:**
  - <Disadvantage>.

#### Option A2: <Option Name>

- **Pros:**
  - <Advantage>.
- **Cons:**
  - <Disadvantage>.

*Repeat this subsection for each significant design decision.*

## 4. Chosen approach and why
List the selected options and explain why they were chosen.

1. **Decision 1: Option A.**  
   **Reason:** <Why this approach is preferred, considering project architecture, existing infrastructure, maintainability, complexity, and requirements>.

2. **Decision 2: Option B.**  
   **Reason:** <Justification>.

## 5. Risks and impact
List potential risks, their causes, and their expected impact. Cover all areas relevant to the task.

1. **<Risk>:** <Potential impact and affected functionality>.
2. **<Risk>:** <Potential impact and affected functionality>.
3. **<Risk>:** <Potential impact and affected functionality>.

Consider where applicable:
- Existing functionality and backward compatibility.
- Data consistency and integrity.
- Security and authorization.
- Performance and scalability.
- External integrations and dependencies.
- Error handling and failure scenarios.
- Deployment, configuration, and infrastructure.

## 6. Technologies
List the technologies, frameworks, libraries, and relevant versions involved in the implementation.

- <Technology> – <Version>.
- <Technology> – <Version>.
- <Library / Framework> – <Version>.

## 7. Questions for the BA/QA intern
List unresolved questions requiring clarification before or during implementation.

- **Requirements:** <Missing or ambiguous business rules>.
- **Acceptance criteria:** <Expected behavior or edge cases that need confirmation>.
- **Testing:** <Scenarios, validation rules, or failure cases that need clarification>.
- **Future considerations:** <Potential follow-up requirements or expected changes>.

Only include questions relevant to the task. If there are no outstanding questions, state that explicitly as "None".

## 8. Estimate  
Provide a brief implementation estimate in hours.  
*Include only the breakdown necessary to explain the estimate.*

x Hours.

- part1 - estimate;
- part2 - estimate;
...
 ``

## Rules

If you want to include any additional information beyond the template, ask me first.
