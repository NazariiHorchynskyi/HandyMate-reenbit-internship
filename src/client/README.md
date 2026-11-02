# Client

Angular front end for the camp-2026 project. The ASP.NET Core Web API is a separate project
(see `docs/design/epic1/story1/design-note-init-project.md`).

## Prerequisites

- Node.js 24 (see `.nvmrc`; with nvm run `nvm use`)
- npm 12

## Getting started

```bash
npm ci
npm start
```

Open http://localhost:4200/. The app reloads when you change a source file.

## Scripts

| Command                | What it does                                         |
| ---------------------- | ---------------------------------------------------- |
| `npm start`            | Dev server on port 4200                              |
| `npm run build`        | Production build to `dist/`                          |
| `npm test`             | Unit tests (Vitest), single run                      |
| `npm run test:watch`   | Unit tests in watch mode                             |
| `npm run lint`         | ESLint for TypeScript and templates                  |
| `npm run lint:fix`     | ESLint with auto-fix                                 |
| `npm run format`       | Format every file with Prettier                      |
| `npm run format:check` | Fail if any file is not formatted                    |
| `npm run check`        | Format check, lint, tests and build: run before a PR |

## Code conventions

- **TypeScript:** `strict` mode, strict templates, Angular extended diagnostics treated as errors.
- **Components:** standalone, `OnPush` change detection (enforced by ESLint and set as the
  `ng generate` default), SCSS styles, `app-` selector prefix.
- **Linting:** angular-eslint recommended + template accessibility rules;
  `eslint-config-prettier` turns off rules that clash with Prettier.
- **Formatting:** Prettier (100 columns, single quotes, trailing commas, LF line endings).
  VS Code formats on save when the recommended extensions are installed.
