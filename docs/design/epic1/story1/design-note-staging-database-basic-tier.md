# Design Note: Move the staging database from the free tier to Basic (5 DTU)
**Task:** [Move the staging database from the free tier to Basic (5 DTU)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/509) (Story 1.1: "Project skeleton with the visual system, deployed")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-10

## 1. What this touches

The staging Azure SQL database. The free serverless database used about 69% of its monthly 100,000 vCore seconds by 8 December, mostly through wake-ups for deploys, and at the limit it pauses until the 1st of the next month. The database moves to **Basic (5 DTU)**: about $5 a month, always online, no pause and no cold start.

Changed files: `infrastructure/modules/sql.bicep`, `infrastructure/main.bicep`, `infrastructure/staging.bicepparam`, `infrastructure/README.md`, `.claude/rules/infrastructure.md` and the pricing and risk sections of the staging design note (`design-note-azure-staging-environment.md`). No application code changes. The production database size is not part of this task.

## 2. Data flow

Nothing in the application changes; what moves is the database resource and the way it is deployed.

1. **Check before touching anything.** The database holds about 10–27 MB (Basic allows 2 GB). It already has automatic backups: point-in-time restore for the last 7 days. `az deployment group what-if` runs with the new template and shows only the SKU, the removed alert and the budget amount.
2. **Turn off the free offer** as its own update: `az sql db update ... --use-free-limit false`. The database stays `GP_S_Gen5_2` serverless; only the billing mode changes.
3. **Deploy the new Bicep** as in the README ("Check and deploy"). The existing database receives the new SKU (`Basic`, 5 DTU, `maxSizeBytes` 2 GB) and is scaled in place; Bicep never deletes a database. Connections drop for a short moment during the scale, and the data and the database users stay.
4. **Delete what Bicep leaves behind.** The old alert `alert-service-provider-free-amount-low` stays in Azure after it is removed from the template, so it is deleted by hand (`az monitor metrics alert delete`).
5. **Verify** with the checks from the issue: `az sql db show` reports `Basic` and `Online` (also 15 minutes after the last connection), the migrator job finishes `Succeeded`, `GET /health/ready` returns 200, sign-in works, the database users of the API and migrator identities still work, and a SQL login still fails. A few days later Cost Management shows about $5 for SQL Database.

## 3. Alternatives

### How to leave the free offer and change the SKU

#### Option A: One deployment that does both

- **Pros:**
  - One step, nothing to run outside Bicep.
- **Cons:**
  - Microsoft's guidance for leaving the free offer is to turn it off in a separate update before changing the service tier (written for Hyperscale and Business Critical; for Basic only community answers confirm it). A single combined request may be refused.
  - A refused deployment leaves the half-changed state to be understood under time pressure.

#### Option B: Two steps: turn off the free offer with the CLI, then deploy the new Bicep

- **Pros:**
  - Follows Microsoft's order, so each step is small and checkable.
  - The final template stays the real one: no temporary Bicep parameter for an intermediate state.
  - If step 2 is refused, the database is still the same serverless database, only paid.
- **Cons:**
  - One manual CLI command, outside Bicep.

### The "free amount remaining" action group

#### Option A: Remove the action group `ag-service-provider` with the alert

- **Pros:**
  - Nothing unused stays in the template.
- **Cons:**
  - The budget does not use it (it emails through its own `contactEmails`), so removing it is more than the issue asks for.
  - More changes in `sql.bicep`, `main.bicep` and the README, and another manual delete in Azure.

#### Option B: Keep the action group

- **Pros:**
  - The smaller change; the issue only names the alert, the parameter and the README step.
  - Ready for the next database or app alert.
- **Cons:**
  - An action group with no alert using it for now.

### The old alert in Azure

#### Option A: Delete it by hand after the deployment

- **Pros:**
  - One command, no risk for other resources.
- **Cons:**
  - A manual step, so it goes into the README and the checks.

#### Option B: Deploy in Complete mode

- **Pros:**
  - Removes everything that is not in the template.
- **Cons:**
  - Deletes anything in the resource group that is not in the template (for example resources made by hand or by CI). Too risky for this task.

## 4. Chosen approach and why

1. **Leaving the free offer: Option B, two steps.**  
   **Reason:** it follows Microsoft's order and keeps every step reversible to a known state. The data is only 10–27 MB, so the extra step costs almost nothing.

2. **Action group: Option B, keep it.**  
   **Reason:** the simplest change that meets the issue. `actionGroupName` and `alertEmails` stay in `sql.bicep`; only the alert resource, `freeAmountAlertName` and `createFreeAmountAlert` go. The README states that the action group has no alert for now.

3. **Old alert: Option A, delete by hand.**  
   **Reason:** Incremental mode ignores resources removed from the template. The deployment test "what-if shows the removed alert" is replaced by "the alert is gone after the manual delete".

4. **Basic settings.** In `sql.bicep` the SKU is `{ name: 'Basic', tier: 'Basic', capacity: 5 }` (no `family`); `useFreeLimit`, `freeLimitExhaustionBehavior` and `minCapacity` are removed; `maxSizeBytes` is `2147483648`. `budgetAmount` goes from 5 to 10 in `main.bicep` and `staging.bicepparam`, so the 80% and 100% budget emails do not fire in the first month.

5. **Documents.** The README, the Azure SQL row of `.claude/rules/infrastructure.md` and the staging design note stop saying that the database is free or pauses: resource table, "Free-tier rules" (renamed and shortened), "Verify", the second one-time step, which keeps its number and becomes the one-time move of the existing database to Basic (so the step references in `main.bicep` and `staging.bicepparam` stay valid), and the `--parameters createFreeAmountAlert=false` line in the deploy command, which would otherwise fail on an unknown parameter.

## 5. Risks and impact

1. **The SKU change is refused or not in place (unverified).** Nobody has run this exact free-to-Basic move here. Bicep never deletes a database, so the worst case is an error with the database unchanged. If the database had to be recreated, the data is restored from the 7-day backup, and the database users of the API and migrator identities are created again (README, "One-time steps after the first deployment"). The two-step order and `what-if` before the deployment lower this risk.
2. **Data loss.** Very unlikely: a scale operation keeps the data, the database holds about 10–27 MB, and point-in-time restore covers 7 days. An extra `az sql db copy` is possible on request but is not planned.
3. **2 GB limit.** A bigger database cannot stay on Basic. Staging holds test data only; if it grows, the SKU moves up to Standard.
4. **5 DTU is slow.** Migrations during a deploy may take longer, and the migrator job timeout may need a look if one fails.
5. **Short connection drop** while the SKU is scaled. Run the deployment when no one is testing and start the migrator job again if it fails.
6. **Cost.** About $5 a month instead of $0; the budget of $10 emails the team at $8 and $10 for the whole resource group. The change cannot be turned back to the free offer once the database is paid.
7. **The subscription must allow a paid database.** The policies seen on `sub-intern-team3` restrict only locations, VM sizes and storage account SKUs, but only the deployment proves it.
8. **Leftovers in Azure.** The old alert (enabled, with a metric that no longer exists on Basic) must be deleted by hand, or it stays as a broken alert.
9. **Deployment is manual.** CI only lints and builds the Bicep, so the developer runs `what-if` and the deployment; the images are read from Azure first, as in the README.

## 6. Technologies

- Azure SQL Database – Basic (5 DTU), `Microsoft.Sql/servers/databases@2023-08-01`.
- Bicep and Azure CLI (`az deployment group what-if`/`create`, `az sql db update/show`, `az monitor metrics alert delete`).
- Azure Monitor action group (kept) and Cost Management budget (`Microsoft.Consumption/budgets@2023-11-01`).

## 7. Questions for the BA/QA intern

- **Requirements:** Is about $5 a month for the staging database approved for the company subscription?
- **Acceptance criteria:** None.
- **Testing:** Is a short connection drop during the deployment acceptable, or should it wait for a moment when QA is not testing?
- **Future considerations:** Production gets its own database size and tier decision (a separate task).

## 8. Estimate

3 hours.

- Bicep, budget and parameter changes, lint and build: 0.5 h;
- README, rules file and the staging design note: 1 h;
- `what-if`, the two-step deployment, deleting the old alert: 1 h;
- the checks from the issue and the cost check a few days later: 0.5 h.
