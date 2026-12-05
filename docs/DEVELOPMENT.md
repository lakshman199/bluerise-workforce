# Development

Use Node.js **22.22.3 or newer** and npm **12.0.0 or newer**, as required by the root
[manifest](../package.json). Use PostgreSQL 16. The existing checkout in a Codex task is
sufficient for setup.

## Install and start

From the repository root:

```sh
npm ci
npm run build:packages
```

Set up an ignored local `.env` using `.env.example` as the template. Preserve an
existing local file. Supply database connection details through the approved local or
Codex configuration described in [Environment variables](ENVIRONMENT_VARIABLES.md).

Use a running local PostgreSQL instance or start the repository's Compose database
service with `docker compose up -d --wait postgres`. Apply migrations before starting
the API.

```sh
npm run migration:run
npm run dev
```

Use `npm run dev:web` for Angular alone or `npm run dev:api` for NestJS alone. The
documented local web port is 4310 and the API port is 4300. Request the web homepage and
`GET /api/v1/health/ready` to check startup. Expect HTTP 200 and zero pending migrations
from readiness.

## Check and build

Run tests against a migrated local test database, separate from development and hosted
databases. The API Jest suites include real PostgreSQL persistence tests. The Angular
workspace runs Vitest through Angular CLI.

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

The aggregate `npm run verify` runs shared-package builds, formatting, lint, type
checking, and tests in order. `npm run build` builds the shared packages, API, and web
application. To build the production frontend after building the shared packages:

```sh
npm run build --workspace @bluerise/web
```

The production web build passed in the published Codex environment at the commit
recorded in [Project status](PROJECT_STATUS.md). The build inlines Google Fonts CSS from
`fonts.googleapis.com`. The browser fetches font assets from `fonts.gstatic.com`. Both
domains were reachable through the published environment's restricted network policy
during verification.
