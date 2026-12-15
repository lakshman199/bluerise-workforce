# Job Seeker Resume Builder – build spec

Source of truth for the look and behaviour: the approved mockup `ResumeBuilder.dc.html`
(a Claude design-canvas file: plain HTML with `{{ }}` template holes and a small JS
class at the bottom). Use it as a visual and behavioural reference only. Rebuild it in
our Angular app with our own components and styles; do not copy the template syntax.

## Where it lives

- New page for job seekers, e.g. `/job-seekers/resume-builder` (Angular, `apps/web`).
- Linked from the Job Seekers page next to the existing talent-pool form
  (`/job-seekers/apply`).

## Layout (desktop)

- Top bar: breadcrumb "My Resumes › Create New Resume", title "Resume Builder", buttons:
  Quick start, Fill sample (dev/demo only), Clear all, Preview Mode, Save Draft, Export
  PDF.
- Two columns, each scrolls on its own:
  - Left: the form, as numbered sections that open and close (accordion; several can be
    open).
  - Right: "Live preview" of the BlueRise resume, updating on every keystroke.
- Below ~1100px wide: columns stack, page scrolls normally.
- Bug fixed in the mockup, keep it fixed: sections must not shrink when several are open
  (`flex: none` on each section; the column itself scrolls).

## Form sections (in this order)

1. Personal Information (required): first name*, last name*, professional title, years
   of experience, email*, phone*, location* (City, State), LinkedIn, GitHub, portfolio
   website. Show "! Please complete all required fields (…)" listing what is missing.
2. Job Preferences: job category (grouped dropdown – Hospitality, Hands-on work,
   Services, Office & tech; see mockup for the full list), desired position type (free
   text), desired work mode (multi-select: Part Time, Full Time, Weekends, Weekdays),
   target salary (Annual / Hourly toggle, from – to), willing to relocate (checkbox).
3. Digital Profile:
   - 90-second video: upload a video file (MP4/MOV, max 100 MB, warn if longer than ~95
     s) OR paste a link (YouTube, Vimeo, Loom).
   - Profile photo upload (JPG/PNG, max 5 MB) with preview and Remove.
   - Display preferences: show photo, show video intro, show BlueRise logo.
4. Professional Summary: textarea.
5. Work Experience: repeatable (job title, company, location, dates, what you did); +
   Add / Remove.
6. Education: repeatable (school, degree/program, location, year finished); + Add /
   Remove.
7. Skills: suggestion categories (Food Service, Warehouse, Trades, Office & Tech, Soft
   skills) with tap-to-add chips; custom skill input (Enter adds); each skill has a
   level (Beginner / Intermediate / Advanced / Expert); toggle "show skill level on
   resume".
8. Achievements & Awards: repeatable (title, year, details).
9. References: repeatable (name, relationship, company, phone or email).

## Live preview (right column)

- Header: round photo on the left (initials if no photo), name, "title · N years
  experience", contact line (location · phone · email), links line (LinkedIn · GitHub ·
  Portfolio).
- Right side of the header: the video intro
  - uploaded file → small video player ("Watch: 90-sec intro")
  - link → QR code of the link ("Scan: 90-sec intro"); both show if both exist.
- Then sections in order: Job Preferences, Professional Summary, Work Experience,
  Education, Skills (chips, with level if enabled), Achievements & Awards, References.
- Empty sections show a grey hint ("Add your education on the left").
- Footer: "Built with BlueRise" when the logo option is on.

## Quick start dialog (opens from the Quick start button)

- Step 1: first name*, last name*, professional title*, phone*, years of experience.
- Step 2: job category, position type, work mode, location*.
- Step 3: photo, video link, LinkedIn, GitHub.
- Back / Continue / Finish, "Skip for now". Continue is disabled until step 1's required
  fields are filled.

## QR code

- Use a maintained library (e.g. the `qrcode` npm package) rather than the hand-written
  encoder in the mockup. Error correction level M.

## Data to save (one record per job seeker resume)

- All fields above, as structured data (lists for jobs, education, skills, achievements,
  references).
- Photo and video files must NOT go into the database as base64. Store them in file
  storage and save only the file URL. (Needs a decision: Supabase Storage is the current
  plan.)
- When saving, the exported/PDF resume shows the QR code; for an uploaded video the QR
  points to the stored video's URL.

## Open decisions (ask Kishore / manager before building these parts)

- Does saving require the job seeker to be logged in (login/sign-up is planned, not
  built yet)?
- Where photos and videos are stored, and size limits.
- PDF export: build now or later.
- Should this replace or sit next to the existing `/job-seekers/apply` talent-pool form?

## Suggested build order

1. Frontend page with the form, live preview and QR code, no saving (static, fully
   working locally).
2. Quick start dialog.
3. Save Draft / Save to the database (after the storage + login decisions).
4. PDF export.
