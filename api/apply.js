const { serviceClient } = require('./_supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { email, job_slug, qualifier_answer, cv_path } = req.body || {};

  if (!email || !job_slug || !qualifier_answer || !cv_path) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  const supabase = serviceClient();

  const { data: job, error: jobError } = await supabase
    .from('jobs')
    .select('id')
    .eq('slug', job_slug)
    .single();

  if (jobError || !job) {
    res.status(404).json({ error: 'Unknown role' });
    return;
  }

  const { error: insertError } = await supabase.from('applications').insert({
    job_id: job.id,
    email,
    cv_path,
    qualifier_answer,
  });

  if (insertError) {
    res.status(500).json({ error: 'Could not save application' });
    return;
  }

  res.status(200).json({ ok: true });
};
