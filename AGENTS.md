# BlueRise Workforce

BlueRise Workforce is an npm workspace monorepo with an Angular 22 frontend, a NestJS 11
API, and TypeORM backed by PostgreSQL 16 in the reference Compose setup. The Vercel
configuration routes frontend API requests to the API's Vercel project. Confirm hosted
service and database settings in the platform dashboards.

## Workflow

- GitHub is the source of truth. Treat `main` as the production branch policy. Never
  work directly on `main`. Use a feature branch and a pull request.
- Inspect the existing routes, contracts, modules, and deployment configuration before
  changing code. Preserve existing functionality unless the task explicitly requires a
  change.
- Do not invent routes, features, business functionality, product claims, or social
  URLs. Verify public content against the repository.
- Never expose secrets or commit local `.env` files. Keep environment-variable values
  out of documentation, logs, and PRs.
- Run relevant tests and builds before proposing a PR. Record failures and skipped
  checks accurately.

## Commands

Run from the repository root with the versions in [Development](docs/DEVELOPMENT.md).

| Task                                  | Command                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------- |
| Install locked dependencies           | `npm ci`                                                                |
| Build shared packages                 | `npm run build:packages`                                                |
| Run both apps                         | `npm run dev`                                                           |
| Run Angular                           | `npm run dev:web`                                                       |
| Run NestJS                            | `npm run dev:api`                                                       |
| Apply or inspect migrations           | `npm run migration:run` / `npm run migration:show`                      |
| Validate                              | `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check` |
| Run the aggregate verification script | `npm run verify`                                                        |
| Build all workspaces used by the apps | `npm run build`                                                         |
| Build the Angular production bundle   | `npm run build --workspace @bluerise/web`                               |

## Responsive UI and accessibility

- Reuse the shared SCSS tokens, breakpoint mixins, and fluid layouts in
  `packages/ui/styles`. Check layouts and navigation across narrow and wide viewports.
- Preserve the keyboard skip link and focusable main landmark in the app shell, visible
  keyboard focus, and accessible expanded-state attributes in navigation.
- Preserve the Support Assistant's keyboard dismissal and focus restoration, field
  labels, inline errors, and live feedback. Follow the same patterns when editing forms.
- Respect `prefers-reduced-motion` in animation and retain reduced-motion behavior in
  the homepage hero.

See [Architecture](docs/ARCHITECTURE.md), [Deployment](docs/DEPLOYMENT.md),
[Project status](docs/PROJECT_STATUS.md), and
[Environment variables](docs/ENVIRONMENT_VARIABLES.md).
