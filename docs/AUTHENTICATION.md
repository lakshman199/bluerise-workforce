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

## Admin

BlueRise admins see every saved resume at `/admin/resumes` (an **Admin** link appears in
the header; the older `/staff/resumes` addresses forward there). Admins are accounts
whose Supabase `app_metadata.role` is `admin`. Only the project can set `app_metadata`
(dashboard SQL or the secret key); a person cannot make themselves admin, unlike
`user_metadata`, which they can edit.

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

## Employer companies

An employer account (chosen at sign-up) creates one company profile at `/employer`
(`PUT /api/v1/employer/company`). The API gives the company a random company code such
as `BR-7K3Q9M`, shown on that page for the employer to share with their workers. No
BlueRise approval is needed.

The company's email domain is taken from the employer's own verified login email
(`jane@acme.com` gives `acme.com`). It is never typed in. Free providers such as
gmail.com never count, and a domain belongs to one company only (the first to sign up
with it). A company without a domain still works; its workers use approval instead.

A worker joins on My account ("Your employer") with the company code, in one of two
ways:

1. **Company email check.** The worker enters an email at the company's domain (or a
   subdomain) and confirms the 6-digit code the API emails there. Codes are stored
   hashed, expire after 15 minutes, allow 5 wrong tries, and one person can ask for at
   most 5 an hour, one a minute. If their verified login email already is at that
   domain, no email is sent.
2. **Employer approval.** Workers without a company email ask to join. They are
   `pending` until the employer approves them on `/employer`.

A person belongs to at most one company, and can leave at any time. Employers can remove
people or decline requests.

**Keeping companies apart.** The employer's company is always found from the login
(`owner_user_id`), never from the request. A member ID in a request is only used
together with that company's ID, so an employer who knows another company's member ID
still gets "not found". The account type itself comes from `user_metadata`, which people
can edit; that is acceptable because anyone may sign up as an employer anyway.

The API sends the company email codes itself through Resend (`RESEND_API_KEY`,
`EMAIL_FROM`). Supabase Auth's own emails (sign-up and login codes) do not use these
settings. Without `RESEND_API_KEY`, sending a code answers 503 on staging and
production, and in local development the API prints the code in its terminal instead.
While the key is not set, the API also tells the website there is no company email check
(the company lookup has no `emailDomain`, and employers see `email_off`), so workers are
only offered "Ask to join". Adding the key and redeploying turns the email check on; no
code change.

Tables: `employers`, `employer_members`, `work_email_codes` (row level security on, no
policies, like the other tables).

### What employers can read

- **Their own approved people:** the whole saved resume and photo, from "View resume" on
  `/employer` (`GET /api/v1/employer/members/:id/resume`). Only `active` members of the
  employer's own company; pending requests and other companies' people answer 404.
- **Job seekers:** everyone with a saved resume who is not an approved worker of any
  company, at `/employer/job-seekers`. The API builds their copy from an allow list
  (`apps/api/src/employers/anonymize.ts`): no name, email, phone, city, links, video,
  pitch, photo, references, or job and school places. Free text has email addresses,
  phone numbers, links and the person's own name blanked out. Search looks only at
  title, category, position and skills, never at names.
- Pending requests still count as job seekers, because nobody has confirmed them yet.

Admins see every saved resume at `/admin/resumes`, with a Company column and a filter
for workers of any company, people of none, or one company by name.

### Candidate requests

When an employer likes a job seeker, they press **Request this candidate** (with an
optional note) on that job seeker's page
(`POST /api/v1/employer/job-seekers/:id/request`). The employer still gets no personal
details. The request is saved in `candidate_requests` (one per employer and person) with
the employer's login email, and admins handle it by hand at `/admin/requests`: they see
the real job seeker and the employer's contact details, contact both, and set the status
(New, Contacted, Placed, Closed). No emails are sent automatically. Talent pool form
entries (`job_seeker_submissions`) are not tied to a login, so they are never linked to
a company and employers never see them.
