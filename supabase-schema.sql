-- SignalPulse careers system — run this once in the Supabase SQL editor
-- for the project you create, before setting env vars anywhere.

create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  tags text[] not null default '{}',
  summary text not null,
  responsibilities text[] not null default '{}',
  requirements text[] not null default '{}',
  compensation text,
  qualifier_prompt text not null,
  is_open boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references jobs(id) on delete cascade,
  email text not null,
  cv_path text not null,          -- storage path in the 'cvs' bucket
  qualifier_answer text not null, -- free-text answer, or a link (e.g. reel URL)
  status text not null default 'new', -- new | reviewed | rejected | hired
  created_at timestamptz not null default now(),
  constraint applications_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

-- One application per email per role — re-submitting silently spams the
-- dashboard otherwise. /api/apply checks this and returns a friendly
-- "already applied" message rather than a raw constraint-violation error.
create unique index if not exists applications_one_per_email_per_job
  on applications (job_id, lower(email));

create index if not exists applications_job_id_idx on applications (job_id);
create index if not exists applications_created_at_idx on applications (created_at desc);

-- Storage bucket for CV uploads (private — never public).
-- file_size_limit and allowed_mime_types are enforced by Supabase Storage
-- itself, not just by the client-side checks in index.html — a bypass of
-- the browser JS still can't upload a 500MB file or an .exe.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cvs', 'cvs', false,
  8388608, -- 8MB, matches the client-side check in index.html
  array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Applicants upload their own CV directly from the browser (anon key), but
-- can never list or read back other people's files — only the service-role
-- key (used server-side in /api/admin/*) can generate signed download URLs.
create policy "anon can upload cvs" on storage.objects
  for insert to anon
  with check (bucket_id = 'cvs');

-- RLS: lock everything down. All access goes through the service-role key
-- in the serverless API routes, never directly from the browser.
alter table jobs enable row level security;
alter table applications enable row level security;

-- Public (anon key) may read only OPEN jobs — nothing else.
create policy "public can read open jobs" on jobs
  for select using (is_open = true);

-- No public insert/update/delete policies on jobs or applications:
-- writes only happen server-side via the service-role key, which bypasses RLS.

-- Seed the six roles already on the site (edit compensation before going live)
insert into jobs (slug, title, tags, summary, responsibilities, requirements, compensation, qualifier_prompt, sort_order) values
('ai-product-intern-wyberai', 'AI Product Intern — WyberAi', array['Remote','Contract','Internship · 3 months'],
 'Help make WyberAi''s AI app generation faster, more reliable, and better at understanding what people actually want to build.',
 array['Write and evaluate prompts that drive full-stack app generation','Build test suites that catch broken or ugly generated apps before users see them','Analyze failure patterns across real generations and propose fixes'],
 array['Comfortable with TypeScript/JavaScript and reading Next.js/React code','Hands-on experience with LLM APIs (OpenAI, Anthropic, or similar)','Fast and self-directed'],
 'Paid stipend — figure to be confirmed', 'Link a prompt or LLM-generated output you''re proud of', 1),

('ai-agent-intern-setu', 'AI Agent Intern — Setu', array['Remote','Contract','Internship · 3 months'],
 'Build and stress-test the AI employees that make up Setu''s roster — agents meant to work like real teammates, not chatbots.',
 array['Design and implement task-specific AI agents','Build evaluation harnesses that measure whether an agent completed its job','Debug agent failures — tool-calling errors, hallucinated actions, dropped context'],
 array['Python experience, ideally with an agent framework','Understanding of tool-use / function-calling patterns in LLMs','Curiosity about where agents break in practice'],
 'Paid stipend — figure to be confirmed', 'Describe an AI agent you''ve built, or one you''d build for Setu, in 2-3 sentences', 2),

('ai-growth-intern-recon-continuum', 'AI Growth Intern — Recon Signal & Continuum', array['Remote','Contract','Internship · 3 months'],
 'Work on the intelligence layer — turning buyer signals into pipeline, and keeping email infrastructure honest.',
 array['Build and tune scoring models for buyer-intent signals','Prototype email verification heuristics and deliverability checks','Turn messy data into usable signals'],
 array['Comfortable with Python and basic data work (pandas, SQL)','Interest in GTM/sales-tech','Able to ship a rough version fast and iterate'],
 'Paid stipend — figure to be confirmed', 'Name one signal you''d use to tell a company is about to buy something', 3),

('sdr-instastarz', 'SDR — Instastarz', array['Remote · India','Contract'],
 'Sell Instastarz to Instagram sellers who are still running their business through DMs and comments.',
 array['Outbound outreach (DM, WhatsApp, email) to Instagram-based sellers and boutiques','Book and sometimes run product demos','Feed real seller objections back into product and messaging'],
 array['Fluent in English and Hindi, plus at least one of Kannada, Tamil, Telugu, or Marathi','Comfortable with high-volume outbound','Bonus: you''ve run or helped run an Instagram shop'],
 'Base + commission — figures to be confirmed', 'Pitch Instastarz in 2 sentences, like you''re DMing an Instagram boutique owner right now', 4),

('sdr-sendkar', 'SDR — Sendkar', array['Remote · India','Contract'],
 'Sell Sendkar to D2C brands and sellers currently running WhatsApp campaigns manually or on a clunky existing tool.',
 array['Outbound to D2C brands, agencies, and sellers already spending on WhatsApp marketing','Run discovery calls, position Sendkar''s edge on attribution and pricing','Manage a clean pipeline'],
 array['Prior SDR / inside-sales experience, ideally B2B SaaS or D2C-facing','Comfortable talking to founders and marketing managers','Fluent in English and Hindi, plus at least one of Kannada, Tamil, Telugu, or Marathi'],
 'Base + commission — figures to be confirmed', 'Pitch Sendkar in 2 sentences, like you''re messaging a D2C founder''s WhatsApp right now', 5),

('content-creator-reels', 'Content Creator — Reels', array['Remote','Contract','Paid per reel'],
 'Make reels for any SignalPulse product — whichever you can make genuinely watchable — and get paid per reel that ships.',
 array['Pitch, shoot, and edit short-form video for one or more of our six products','Turn real product features into content people actually watch','Ship consistently — paid per reel, not a retainer'],
 array['A portfolio of reels you''ve actually made — finished work, not proposals','Comfortable working without a shot-by-shot brief','Your own setup is fine — phone plus CapCut counts'],
 'Paid per reel — rate confirmed on application, no retainer', 'Link your qualifier reel for any SignalPulse product', 6)
on conflict (slug) do nothing;
