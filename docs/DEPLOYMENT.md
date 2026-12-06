# Deployment

GitHub → Vercel frontend → Railway API target → PostgreSQL.

Treat GitHub `main` as the production branch policy. The repository's
[Vercel configuration](../vercel.json) forwards `/api/:path*` to a Railway hostname and
rewrites frontend routes to `/index.html`. The Angular production bundle uses the
relative API base `/api/v1`. Its static browser files are generated under
`apps/web/dist/bluerise-web/browser`.

The linked Vercel project, connected repository, production branch, build command,
output-directory setting, and domains: Requires platform dashboard verification.

## Backend and database

The repository supplies an [API Dockerfile](../infrastructure/docker/api.Dockerfile) for
a NestJS Node process, a
[container entrypoint](../infrastructure/docker/api-entrypoint.sh) that runs pending
TypeORM migrations by default, and a [Compose configuration](../docker-compose.yml) that
runs PostgreSQL 16 alongside the API. The
[Nginx configuration](../infrastructure/docker/nginx.conf) is the container reference
for serving the static frontend and proxying API requests. These files describe
repository-supported build and runtime behavior.

The Railway service's source, branch, runtime or Dockerfile selection, start command,
deployment health checks, and variable bindings: Requires platform dashboard
verification.

The hosted PostgreSQL provider or Railway service attachment, server version, network
path, TLS settings, backup schedule, and restore checks: Requires platform dashboard
verification.

## Runtime readiness

- Supply the database connection through the hosting platform. See
  [Environment variables](ENVIRONMENT_VARIABLES.md) for the runtime contract.
- Run pending migrations before accepting traffic. The container entrypoint supports
  handing migration execution to a separate job through `RUN_MIGRATIONS_ON_START`.
- Use `GET /api/v1/health/ready` to check database and schema readiness. Use
  `GET /api/v1/health/live` for process liveness.
- The API disables Swagger and pretty logging in staging and production and rejects
  wildcard CORS configuration there.
