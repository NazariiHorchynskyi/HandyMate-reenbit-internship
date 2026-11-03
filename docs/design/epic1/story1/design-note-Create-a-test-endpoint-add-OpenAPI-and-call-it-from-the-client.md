# Design Note: 1.1-T3. Test endpoint, OpenAPI and call from the client

Story: [Story 1.1](<link>)
Author: Andriy Kravchenko Date: 03/11/2026

## 1. What this touches

Backend: `GET /api/status`, `/health/live`, `/health/ready`, ProblemDetails handler with stable code (`ErrorCodes` static class), HTTPS redirection + HSTS, `openapi.json` generated at build.
Frontend: committed NSwag client, call to `/api/status`, error-code-to-text mapping.

## 2. Data flow

1. Angular calls `GET /api/status` through the generated client.
2. API returns `200 { version, environment, lastMigration }` (`lastMigration` is the migration timestamp, `null` for an empty DB).
3. On any exception the handler returns ProblemDetails with a stable code and no stack trace; the client maps code to text.
4. `/health/live` returns `200`; `/health/ready` runs `SELECT 1` + migration check, returns `200` or `503`, no details in the body.

## 3. Alternatives

### Option A: Code-first OpenAPI + NSwag client
- Pros: types always match the API; matches the task; Angular build needs no running API.
- Cons: tool outside the original stack; client must be kept current.

### Option B: Hand-written HttpClient + manual types
- Pros: no extra tool.
- Cons: types drift from the API; does not meet "generated from OpenAPI".

## 4. Chosen approach and why

Option A (agreed with the team) with ProblemDetails (RFC 9457) plus a code extension. Codes are `const string` in one `ErrorCodes` class: the string is the public contract, so a constant fixes it explicitly. The spec is a build-time file and the client is committed, so frontend work does not depend on .NET. All three endpoints stay: the task requires them and they share one DB check.

## 5. Risks and impact

- NSwag may not expose code or parse `application/problem+json`. Mitigation: `ApiProblemDetails` with typed `Code`, `ProducesProblem`, early spike.
- Error bodies must contain only `status`, `title`, `code`, `type`; `lastMigration` is the timestamp only; health bodies are minimal.
- Wrong HSTS values get cached by browsers: short `max-age` outside production.
- Committed client can go stale: add a regenerate-and-diff check when CI exists.
- Blast radius: all later stories use the client and error format.
- Verification: unit tests (handler, every code has a client text), integration tests for the endpoints with DB up and down, header check for HSTS. `auth.invalid_credentials` has no producer until Story 1.3, so it is covered by handler and mapping tests.

## 6. Technologies

Approved stack only, plus built-in ProblemDetails and health checks.

NSwag
- Need: Typed client from OpenAPI (task)
- Alternatives: OpenAPI Generator, ng-openapi-gen
- Trade-offs: One tool for spec and client
- Decision: Agreed with the team, date: ___

## 7. Questions for the BA/QA intern

None

## 8. Estimate

5 hours: endpoints, error handler and codes, OpenAPI + NSwag spike, Angular call and mapping. 