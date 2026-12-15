# Deployment

GitHub → Vercel frontend → Vercel API project (NestJS) → Supabase PostgreSQL.

Treat GitHub `main` as the production branch policy. The repository's
[Vercel configuration](../vercel.json) forwards `/api/:path*` to the API's Vercel
project and rewrites frontend routes to `/index.html`. The Angular production bundle
uses the relative API base `/api/v1`. Its static browser files are generated under
`apps/web/dist/bluerise-web/browser`.

The linked Vercel project, connected repository, production branch, build command,
output-directory setting, and domains: Requires platform dashboard verification.

## Backend and database

The API deploys as its own Vercel project with the Root Directory set to `apps/api` and
the NestJS framework preset. [apps/api/vercel.json](../apps/api/vercel.json) installs
the workspace from the repository root and builds the shared packages before the API,
because the API imports them. Vercel runs the whole NestJS app as a single function.

The database is PostgreSQL on Supabase. The API connects through Supabase's transaction
pooler (port 6543), which suits short-lived serverless connections, with
`DATABASE_SSL=true` and a small `DATABASE_POOL_MAX`. Migrations run as a separate step
from a developer machine over the session pooler (port 5432) with
`npm run migration:run`; the API never migrates on boot. Row level security is enabled
on every table so Supabase's public Data API cannot read them; the API connects as the
database owner and is not affected.

The repository also keeps an [API Dockerfile](../infrastructure/docker/api.Dockerfile),
a [container entrypoint](../infrastructure/docker/api-entrypoint.sh), a
[Compose configuration](../docker-compose.yml) and an
[Nginx configuration](../infrastructure/docker/nginx.conf) for running the stack in
containers.

Backup schedule, restore checks and the Supabase plan: Requires platform dashboard
verification.

## Authentication

Accounts use Supabase Auth with 6-digit email codes. See
[Authentication](AUTHENTICATION.md) for the flows and the dashboard settings they need.

## Runtime readiness

- Supply the database connection through the hosting platform. See
  [Environment variables](ENVIRONMENT_VARIABLES.md) for the runtime contract.
- Run pending migrations before accepting traffic. The container entrypoint supports
  handing migration execution to a separate job through `RUN_MIGRATIONS_ON_START`.
- Use `GET /api/v1/health/ready` to check database and schema readiness. Use
  `GET /api/v1/health/live` for process liveness.
- The API disables Swagger and pretty logging in staging and production and rejects
  wildcard CORS configuration there.
