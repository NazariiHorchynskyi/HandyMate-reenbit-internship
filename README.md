# camp-2026-mmartsinko
BA/QA camp 2026 — MMartsinko

Two separate projects (see `docs/design/epic1/story1/design-note-init-project.md`):

| Project | Path | Stack |
| --- | --- | --- |
| API | `src/server` | ASP.NET Core Web API (.NET 11) |
| Client | `src/client` | Angular, TypeScript |

## Prerequisites

- .NET SDK 11.0.100-rc.3 or later 11.0 (see `src/server/global.json`)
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

For tests, linting and configuration, see [`src/server/README.md`](src/server/README.md) and [`src/client/README.md`](src/client/README.md).
