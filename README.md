# SignalPulse Technologies — site + careers system

Plain static HTML/CSS/JS marketing site (`index.html`) plus a small serverless
backend (`/api`) for job applications, and an internal dashboard (`/admin`).
No framework — deploys on Vercel with zero build config.

## One-time setup

1. **Create a Supabase project** at supabase.com.
2. Open the SQL editor and run `supabase-schema.sql` once. This creates the
   `jobs` and `applications` tables, the private `cvs` storage bucket, RLS
   policies, and seeds the six roles already on the site.
3. Copy `.env.example` to `.env` for local dev, or set the same four values
   as **Environment Variables** in the Vercel project dashboard for production:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY` — Project Settings → API in Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` — same page, the *service_role* secret (server-only, never exposed to the browser)
   - `ADMIN_PASSWORD` — pick a real password for `/admin`
4. In `index.html`, replace `YOUR_SUPABASE_URL` and `YOUR_SUPABASE_ANON_KEY`
   with the real values (these two are safe to be public — Supabase anon keys
   are designed to be exposed client-side; RLS is what actually protects data).
5. Deploy: connect this GitHub repo to a new Vercel project (Framework preset: **Other**).

## How applications work

Careers page → visitor fills email + attaches CV + answers the role's
qualifier question → CV uploads directly from the browser to the private
`cvs` Supabase Storage bucket (anon key, upload-only policy — visitors can
never list or read other people's files) → the app then POSTs
`{ email, job_slug, qualifier_answer, cv_path }` to `/api/apply`, which uses
the service-role key to record the row in `applications`.

## Admin dashboard (`/admin`)

Password-gated (checks `x-admin-password` header against `ADMIN_PASSWORD`
on every request — simple, no session/cookie infra, fine for a single
internal user). Two tabs:

- **Applications** — every submission, with the qualifier answer inline and
  a signed (10-minute) CV download link generated on load.
- **Jobs** — open/close existing roles, or add a new one. New jobs appear in
  the `jobs` table immediately, but the public `index.html` copy for the six
  existing roles is still hand-authored — if you add a genuinely new role
  here, ask for the matching section to be added to the live page too, since
  the marketing copy per role is deliberately specific, not generic.

## Local dev

```
npm install
npx vercel dev
```

## Vercel note

If Vercel shows "No production deployments found" after connecting the repo,
it means the GitHub connection was made after the last push and missed the
webhook — check **Settings → Git → Production Branch is set to `master`**
(this repo's default branch), then either push a new commit or use the
"Create Deployment" button in the Deployments tab to trigger the first build.
