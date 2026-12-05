# Architecture

Browser → Angular frontend → NestJS API → PostgreSQL through TypeORM.

| Workspace                | Responsibilities                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`               | Angular 22 standalone components, lazy route loading, public site shell, route SEO metadata, and HTTP clients for API operations.           |
| `apps/api`               | NestJS 11 HTTP API with validated configuration and request DTOs, throttling, response envelopes, exception handling, and database modules. |
| `packages/shared-types`  | Shared API request, response, error, and health contracts.                                                                                  |
| `packages/shared-config` | API conventions, environment helpers, and logging redaction configuration.                                                                  |
| `packages/ui`            | Shared SCSS tokens, layouts, and component styles.                                                                                          |

The local Angular configuration uses the API on its own port. The production
configuration requests a relative `/api/v1` path. The Vercel rewrite and reference Nginx
configuration forward those requests to the API. See [Deployment](DEPLOYMENT.md).

## Browser routes

The [route table](../apps/web/src/app/app.routes.ts) registers these paths:

| Page                              | Path              |
| --------------------------------- | ----------------- |
| Home                              | `/`               |
| About                             | `/about`          |
| Inclusion                         | `/inclusion`      |
| Employers                         | `/employers`      |
| Job Seekers                       | `/job-seekers`    |
| Solutions                         | `/our-solutions`  |
| Benefits                          | `/benefits`       |
| Industries                        | `/industries`     |
| Resources                         | `/resources`      |
| Contact                           | `/contact`        |
| Developer design system reference | `/design-system`  |
| Not found                         | Wildcard fallback |

The shell mounts the header, footer, and Support Assistant across routes. The Support
Assistant is a panel in the shell.

## HTTP endpoints

| Method and path                       | Behavior                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /api/v1/health`                  | Reports overall health, PostgreSQL connectivity, and migration status.                   |
| `GET /api/v1/health/live`             | Checks process liveness without a database query.                                        |
| `GET /api/v1/health/ready`            | Returns HTTP 503 when database or migration readiness fails.                             |
| `POST /api/v1/contact`                | Validates and stores a contact submission.                                               |
| `POST /api/v1/support/tickets`        | Validates and stores a support ticket.                                                   |
| `GET /api/docs`, `GET /api/docs-json` | Swagger UI and specification when OpenAPI is enabled. Staging and production disable it. |

## Contact flow

The [Contact page](../apps/web/src/app/features/contact/contact-page.ts) validates input
and requires consent before posting. The
[API service](../apps/api/src/contact/contact.service.ts) normalizes input and persists
a record in `contact_submissions` with status `received`. The UI shows the outcome based
on the API response. The receipt reports that the submission was stored and that email
was not sent.

## Support Assistant and ticket persistence

The
[Support Assistant](../apps/web/src/app/features/support-assistant/support-assistant.ts)
matches questions in the browser against
[repository-maintained answers](../apps/web/src/app/features/support-assistant/support-knowledge.ts).
Unmatched questions receive a fallback and an option to raise a ticket. The ticket form
requires consent and includes the last question only if the user opts in.

The [Support service](../apps/api/src/support/support.service.ts) uses its TypeORM
repository to store tickets in `support_tickets`. It records the consent timestamp,
initial status `open`, and source `support_assistant`. The receipt includes the ticket
ID and reports that email was not sent. Both submission services hash the source IP when
available and truncate the user agent.

## Database and migrations

The NestJS database module uses TypeORM repositories and PostgreSQL. Schema
synchronization is disabled. The
[migration data source](../apps/api/src/database/data-source.ts) uses a separate CLI
entry point and tracks applied migrations in `bluerise_migrations`. The three
[checked-in migrations](../apps/api/src/database/migrations) enable an extension and
create the contact and support ticket tables.
