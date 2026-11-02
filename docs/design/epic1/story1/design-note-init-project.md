# Design Note: Initialize the ASP.NET Core and Angular projects
Story: [init-project](https://github.com/Reenbit/camp-2026-mmartsinko/issues/2)
Author: Nazarii Horchynskyi Date: 02/11/2026
## 1. What this touches
Project structure, configuration, key technologies.
## 2. Data flow
The data flow between projects will be covered in the next tasks, now projects are separated.
## 3. Alternatives
### Option A: ASP.NET Core Web API + Angular, two separate projects
- Pros:
  - Independent build, test, and deploy.
  - Matches the backlog: separate api and web services in Docker Compose.
  - Clean OpenAPI → NSwag flow.
  - Each side can scale and be CI-checked on its own.
- Cons:
  - Two toolchains to maintain.
  - CORS or a dev proxy is needed locally.
  - Two deployment units to keep in sync on version changes.
### Option B: ASP.NET Core hosting the Angular build (single deployable)
- Pros:
  - One deployment unit.
  - No CORS in production.
  - Simpler hosting.
- Cons:
  - The API and the front end are coupled (any front-end change redeploys the API).
  - It conflicts with the separate web service planned.
  - It makes independent CI jobs and caching harder.
## 4. Chosen approach and why
Option A. Generated typed client works best against a clearly separated API. Separate projects also let CI run .NET and Angular checks in parallel.
## 5. Risks and impact
No code exists yet, so this won't break or affect anything.
## 6. Technologies
ASP.NET Core Web API, Angular, TypeScript, npm, ESLint.
## 7. Questions for the BA/QA intern
None
## 8. Estimate
1 hour. That covers creating the solution and projects, Angular scaffolding, the config files, linting and formatting rules, a README with run instructions, and a clean-clone verification
