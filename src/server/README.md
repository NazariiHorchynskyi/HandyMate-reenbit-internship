# ServiceProvider API

ASP.NET Core Web API (.NET 11) for the Service Provider app. It is a separate project from the Angular client in `src/client`. See `docs/design/epic1/story1/design-note-init-project.md`.

## Structure (Clean Architecture)

```
src/server
├── ServiceProvider.slnx            solution
├── global.json                     pins the .NET SDK
├── Directory.Build.props           shared build settings (net11.0, nullable, analyzers, warnings as errors)
├── Directory.Packages.props        central NuGet versions
├── .editorconfig                   code style, enforced on build and by `dotnet format`
├── ServiceProvider.Domain          entities, value objects, domain rules; no dependencies
├── ServiceProvider.Application     use cases and ports (interfaces); → Domain
├── ServiceProvider.Infrastructure  persistence, email, external services; → Application
├── ServiceProvider.Api             HTTP endpoints, middleware, composition root; → Application, Infrastructure
└── tests
    ├── Directory.Build.props               shared test settings (xUnit, coverlet, test analyzer rules)
    ├── ServiceProvider.Domain.Tests        mirrors ServiceProvider.Domain
    ├── ServiceProvider.Application.Tests   mirrors ServiceProvider.Application
    ├── ServiceProvider.Infrastructure.Tests mirrors ServiceProvider.Infrastructure
    ├── ServiceProvider.Api.Tests           mirrors ServiceProvider.Api
    └── ServiceProvider.ArchitectureTests   cross-layer rules (dependency direction)
```

Dependencies only point inwards: **Api → Infrastructure → Application → Domain**. `ServiceProvider.ArchitectureTests` is the place for tests that enforce this rule.

## Prerequisites

- .NET SDK **11.0.100-rc.3** or a later 11.0 feature band (see `global.json`). Check with `dotnet --version`.

## Run

From `src/server`:

```sh
dotnet restore
dotnet build
dotnet run --project ServiceProvider.Api --launch-profile http   # http://localhost:5000
# or: --launch-profile https                                        # https://localhost:5001
```

| Endpoint | Description |
| --- | --- |
| `GET /openapi/v1.json` | OpenAPI document (Development only) |

## Test and lint

```sh
dotnet test                          # unit and architecture tests
dotnet format --verify-no-changes    # code style check (CI)
dotnet format                        # fix code style
```

The build treats analyzer and code-style warnings as errors.

## Configuration

| File | In git | Purpose |
| --- | --- | --- |
| `ServiceProvider.Api/appsettings.Development.json` | yes | Public, complete settings for local development; works on a fresh clone |
| `ServiceProvider.Api/appsettings.json` | no (ignored) | Base settings, loaded before the environment file (so Development values win). Outside Development, supply it at deploy time or use environment variables |

| Key | Development value | Description |
| --- | --- | --- |
| `Cors:AllowedOrigins` | `http://localhost:4200` | Browser origins allowed to call the API (the Angular dev server) |

