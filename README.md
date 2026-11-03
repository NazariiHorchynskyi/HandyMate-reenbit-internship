# camp-2026-mmartsinko
BA/QA camp 2026 — MMartsinko

Two separate projects (see `docs/design/epic1/story1/design-note-init-project.md`):

| Project | Path | Stack |
| --- | --- | --- |
| API | `src/server` | ASP.NET Core Web API (.NET 10) |
| Client | `src/client` | Angular, TypeScript |

## Prerequisites

- .NET SDK 10.0.403 or later 10.0 (see `src/server/global.json`)
- Node.js 24 (see `src/client/.nvmrc`) and npm 12

## Run

Start each project in its own terminal.

**API:** http://localhost:5000

```sh
cd src/server
dotnet run --project ServiceProvider.Api --launch-profile http
```

**Client:** http://localhost:4200

```sh
cd src/client
npm ci
npm start
```

In Development the API allows browser requests from `http://localhost:4200`. The API's OpenAPI document is at http://localhost:5000/openapi/v1.json.

## CI

[`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs on pull requests into `main` or `feature/**` (and manually via *Run workflow*). The two jobs run in parallel:

| Job | Steps |
| --- | --- |
| .NET | restore, `dotnet format --verify-no-changes`, build (analyzers, warnings as errors), tests, `dotnet list package --vulnerable --include-transitive` |
| Angular | `npm ci`, ESLint, Prettier check, tests (headless), build, `npm audit --audit-level=high` |

Run the same checks locally before opening a PR:

```sh
cd src/server
dotnet format ServiceProvider.slnx --verify-no-changes
dotnet build ServiceProvider.slnx -c Release
dotnet test ServiceProvider.slnx -c Release

cd ../client
npm run check
npm audit --audit-level=high
```

For tests, linting and configuration, see [`src/server/README.md`](src/server/README.md) and [`src/client/README.md`](src/client/README.md).
