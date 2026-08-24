const { serviceClient, withErrorHandling } = require('./_supabase');

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const SLUG_RE = /^[a-z0-9-]+$/;
const MAX_ANSWER_LENGTH = 4000;

async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = req.body || {};
  const email = String(body.email || '').trim().toLowerCase();
  const jobSlug = String(body.job_slug || '').trim();
  const answer = String(body.qualifier_answer || '').trim();
  const cvPath = String(body.cv_path || '').trim();

  if (!email || !jobSlug || !answer || !cvPath) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }
  if (!EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'That doesn\'t look like a valid email address' });
    return;
  }
  if (!SLUG_RE.test(jobSlug)) {
    res.status(400).json({ error: 'Invalid role' });
    return;
  }
  if (answer.length > MAX_ANSWER_LENGTH) {
    res.status(400).json({ error: `Answer is too long (max ${MAX_ANSWER_LENGTH} characters)` });
    return;
  }
  // cv_path must be the exact path this endpoint's own upload flow produces
  // (job slug prefix + this bucket's own layout) — rejects anyone who skips
  // the real upload and just POSTs a fabricated path to this endpoint.
  if (!cvPath.startsWith(jobSlug + '/')) {
    res.status(400).json({ error: 'Invalid CV reference' });
    return;
  }

  const supabase = serviceClient();

  const { data: job, error: jobError } = await supabase
    .from('jobs')
    .select('id, is_open')
    .eq('slug', jobSlug)
    .maybeSingle();

  if (jobError) { res.status(500).json({ error: 'Could not look up role' }); return; }
  if (!job) { res.status(404).json({ error: 'Unknown role' }); return; }
  if (!job.is_open) { res.status(409).json({ error: 'This role is no longer accepting applications' }); return; }

  // Confirm the uploaded file actually exists before recording an application
  // that points at nothing (e.g. the browser upload silently failed).
  const [cvDir, cvFile] = [cvPath.substring(0, cvPath.lastIndexOf('/')), cvPath.substring(cvPath.lastIndexOf('/') + 1)];
  const { data: listing } = await supabase.storage.from('cvs').list(cvDir, { search: cvFile });
  if (!listing || !listing.some((f) => f.name === cvFile)) {
    res.status(400).json({ error: 'CV upload did not complete — please try again' });
    return;
  }

  const { error: insertError } = await supabase.from('applications').insert({
    job_id: job.id,
    email,
    cv_path: cvPath,
    qualifier_answer: answer,
  });

  if (insertError) {
    // Unique violation on (job_id, email) — Postgres error code 23505
    if (insertError.code === '23505') {
      res.status(409).json({ error: 'You\'ve already applied to this role — we have your application on file' });
      return;
    }
    res.status(500).json({ error: 'Could not save application' });
    return;
  }

  res.status(200).json({ ok: true });
}

module.exports = withErrorHandling(handler);
