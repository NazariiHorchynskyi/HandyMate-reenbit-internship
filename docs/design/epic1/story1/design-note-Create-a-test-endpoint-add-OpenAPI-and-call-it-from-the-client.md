# Design Note: 1.1-T3. Test endpoint, OpenAPI and call from the client

Story: [Create a test endpoint, add OpenAPI and call itfrom the client](https://github.com/Reenbit/camp-2026-mmartsinko/issues/4)
Author: Andriy Kravchenko Date: 03/11/2026

## 1. What this touches

Backend: `GET /api/status`, `/health/live`, `/health/ready`, ProblemDetails handler with stable code (`ErrorCodes` static class), HTTPS redirection + HSTS, `openapi.json` generated at build, Swagger UI in Development.
Layers: Application (`StatusService` and its ports), Infrastructure (database status, ready health check), Api (controller, DTOs in `Dto/`, error handler).
Frontend: committed NSwag client, API base URL per environment, error-code-to-text mapping. No screen uses the client yet.

## 2. Data flow

1. The generated client exposes `StatusClient.getStatus()` for `GET /api/status`. Nothing in the app calls it yet; a test calls it through the real client.
2. API returns `200 { version, environment, lastMigration }` (`lastMigration` is the creation time of the newest applied migration, `null` for an empty DB). The endpoint is on in every environment.
3. On any exception the handler returns ProblemDetails with a stable code and no stack trace (the exception is logged to the console); the client maps code to text.
4. `/health/live` returns `200`; `/health/ready` checks that the database is reachable and has no pending migrations, returns `200` or `503`, no details in the body.

## 3. Alternatives

### Option A: Code-first OpenAPI + NSwag client
- Pros: types always match the API; matches the task; Angular build needs no running API.
- Cons: tool outside the original stack; client must be kept current.

### Option B: Hand-written HttpClient + manual types
- Pros: no extra tool.
- Cons: types drift from the API; does not meet "generated from OpenAPI".

## 4. Chosen approach and why

Option A with ProblemDetails (RFC 9457) plus a code extension, endpoints as controllers. Codes are `const string` in one `ErrorCodes` class: the string is the public contract, so a constant fixes it explicitly. The codes are published in `openapi.json` as an enum, so the client gets a generated type (`ApiProblemDetailsCode`) and its error texts do not compile until every code has one. The spec is a build-time file (OpenAPI 3.0, because NSwag does not fully support 3.1) and the client is committed, so frontend work does not depend on .NET. All three endpoints stay: the task requires them and they share one DB check.

Layers follow the dependency rule, and a test enforces it:
- Application: `StatusService` builds the result from two ports, `IDatabaseStatus` (last migration time) and `IApplicationInfo` (version, environment).
- Infrastructure: `DatabaseStatus` implements the port through EF Core and parses the migration id (a persistence detail); `DatabaseReadyHealthCheck` is registered here and picked by the `ready` tag.
- Api: the controller, `ApplicationInfo`, the error handler and the DTOs (`Dto/`). The Api does not use `AppDbContext`.

Swagger UI (`Swashbuckle.AspNetCore.SwaggerUI`, `/swagger`) shows the same document. It is mapped in Development only, next to `/openapi/v1.json`.

The client reads the API base URL from `src/environments/` (development build replaces the production default).

## 5. Risks and impact

- NSwag may not expose code or parse `application/problem+json`. Resolved: `ApiProblemDetails` has a typed `Code`, and the client throws the problem body for responses that have one. For anything else, including an unreachable server (status 0), it throws `SwaggerException`; the mapping handles both and a test covers them through the real client.
- Error bodies must contain only `status`, `title`, `code`, `type`; `lastMigration` is the timestamp only; health bodies are empty.
- `/api/status` shows the environment name and the last migration time in every environment. Accepted for now: no secrets, and the note limits it to the timestamp. Later it is better to restrict it in production (require authorization, or expose it only on an internal network), once there is authentication or a deployment target to do it with.
- Wrong HSTS values get cached by browsers: short `max-age` outside production.
- HTTPS redirection and HSTS work only if the app sees the original scheme. Behind a proxy that terminates TLS they need forwarded headers: `UseForwardedHeaders` with known proxies, or `ASPNETCORE_FORWARDEDHEADERS_ENABLED` where the host sets it. Hosting is not decided yet, so this is configured when it is. In Docker Compose the API serves HTTP only, so neither is active there.
- Committed client can go stale: add a regenerate-and-diff check when CI exists.
- With the database down, the first request waits for the connection timeout (15 s by default) before it fails.
- Blast radius: all later stories use the client and error format.
- Verification: unit tests (status service, migration id parsing, handler, error codes), integration tests for the endpoints with the database down, header check for HSTS, layering tests, Vitest for the error mapping. Two integration tests need a migrated database and run only when `TEST_CONNECTION_STRING` is set (see `src/server/README.md`). `auth.invalid_credentials` has no producer until Story 1.3, so it is covered by handler and mapping tests.

## 6. Technologies

Approved stack, plus built-in ProblemDetails and health checks (`Microsoft.Extensions.Diagnostics.HealthChecks`). NSwag for Typed client from OpenAPI Alternatives: OpenAPI Generator, ng-openapi-gen. `Microsoft.Extensions.ApiDescription.Server` writes `openapi.json` at build. `Swashbuckle.AspNetCore.SwaggerUI` for Swagger UI. `Microsoft.AspNetCore.Mvc.Testing` for the integration tests.

## 7. Questions for the BA/QA intern

None

## 8. Estimate

5 hours: endpoints, error handler and codes, OpenAPI + NSwag spike, Angular call and mapping.
