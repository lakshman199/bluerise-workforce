# Authentication

Employers and job seekers create accounts on the website with Supabase Auth. Each email
step uses a 6-digit code, never a link, so people stay on the site.

## Flows

| Page               | What happens                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `/sign-up`         | Account type (employer or job seeker), name, company name for employers, email and password.                                             |
| `/verify-email`    | The 6-digit code from the sign-up email confirms the address and signs the person in.                                                    |
| `/log-in`          | Email and password, then the home page (or the members-only page that asked for the login). An unverified account is offered a new code. |
| `/forgot-password` | A 6-digit code by email, then a new password. Supabase answers the same way for unknown emails.                                          |
| `/account`         | Signed-in only: shows the email and account type, edits name, company and phone (with a country code dropdown), and logs out.            |

The header shows **Log in** to signed-out visitors and the person's initials with **My
account** once they are signed in. Every account page is `noIndex`.

## Where things live

- `apps/web/src/app/core/auth/`: the Supabase client token, `AuthService`, the guards
  and the error messages shown to visitors.
- `apps/web/src/app/features/auth/`: the five pages and their shared card styles.
- Name, account type, company, phone and the phone's country (`phone_country`, a
  two-letter code such as `US`) are stored in the Supabase user's metadata.
- The Supabase project URL and publishable key are in `apps/web/src/environments/`. The
  publishable key is designed to ship in browser code. The secret key never goes into
  the repository.

## Supabase settings (dashboard)

- Email provider on, sign-ups allowed, **Confirm email** on.
- Passwords: at least 8 characters with lowercase, uppercase letters and digits. The
  sign-up form checks the same rule.
- Email OTP length 6, expiry 600 seconds.
- URL configuration: the production site, `http://localhost:4310/**` and the Vercel
  preview pattern are allowed redirect URLs.
- Custom SMTP (Resend) sends the email; the **Confirm sign up** and **Reset password**
  templates print `{{ .Token }}`. Until a company domain is verified in Resend, test
  mail from `onboarding@resend.dev` reaches only the Resend account owner's address.

## Not built yet

- The NestJS API does not check Supabase tokens yet. The first private endpoint (for
  example saving a resume) adds a guard that verifies the token against Supabase's
  signing keys.
- Phone verification by SMS.

## Our API and logins

Routes that belong to one person (today: the saved resume at `/api/v1/resumes/me`) need
`Authorization: Bearer <Supabase access token>`. The website adds it from the current
session. The API checks each token by asking Supabase Auth (`GET /auth/v1/user`), using
`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and trusts a checked token for one
minute. The user ID always comes from the token, never from the request body.

## Resume photos

A saved resume's profile photo (the cropped JPEG from the photo editor, up to 2 MB) goes
through our API to the private Supabase Storage bucket `resume-photos`, one file per
person at `<user id>/photo`. Only the API can reach the bucket, with
`SUPABASE_SECRET_KEY`; the browser never talks to Storage. The API checks the file's
first bytes (JPG or PNG only). Deleting the saved resume deletes the photo too. Admins
can view photos in the Supabase dashboard under Storage.

Set up once in the Supabase dashboard: Storage, New bucket, name `resume-photos`, Public
off.

## Employer resume uploads

Accounts that signed up as an employer (`user_metadata.account_type` is `employer`) get
a **Company** link to `/employer`. There they drop a folder (or pick files) of PDF and
Word resumes. The browser reads the text of each file and sends one file at a time to
`POST /api/v1/employer/uploads` (text only, no photo or video, so it stays under
Vercel's 4.5 MB request limit). The API reads the details with Gemini and saves them in
`employer_uploads`. A second resume with the same email for the same company replaces
the first. The company row in `employers` is created on the first upload, named from
`user_metadata.company_name` or the email domain.

Each company sees and deletes only its own uploads (`SupabaseAuthGuard`, then
`EmployerGuard`; every query is limited to that company). Admins see all of them at
`/admin/uploads`, filterable by company, without photo or video. The API logs each one
an admin opens, by IDs only. Without `GEMINI_API_KEY` uploads stop with a clear message.

## Admin

BlueRise admins see every saved resume at `/admin/resumes` (an **Admin** link appears in
the header; the older `/staff/resumes` addresses forward there). Admins are accounts
whose Supabase `app_metadata.role` is `admin`. Only the project can set `app_metadata`
(dashboard SQL or the secret key); a person cannot make themselves admin, unlike
`user_metadata`, which they can edit.

**World map** on that page shows a globe with the number of saved resumes in each
country (from the resume's Country answer, kept in the `resumes.country` column). Drag
it to turn it. Clicking a country moves the globe to the corner and shows that country:
the US as a map of states (`resumes.state`), other countries as an outline with a list
of cities. Clicking a state or city lists only its resumes, for example
`/admin/resumes?map=1&country=US&state=NJ` or
`/admin/resumes?map=1&country=IN&city=Pune`.

The API checks the role on every admin request (`SupabaseAuthGuard`, then `AdminGuard`)
and logs each resume an admin opens, by IDs only. The website reads the role only to
show or hide the link and the pages.

To make an existing account admin, run this in the Supabase SQL editor with the real
email address, then log out and back in on the website:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
where email = 'person@example.com';
```

To remove admin access, run the same statement with `raw_app_meta_data - 'role'`
instead.

The role used to be called `staff`. Accounts that still have `"role": "staff"` no longer
see the admin pages; run the statement above for them once.
