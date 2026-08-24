const { createClient } = require('@supabase/supabase-js');
const { requireEnv, withErrorHandling } = require('./_supabase');

// Public endpoint — anon key only, RLS restricts this to is_open = true jobs.
async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const supabase = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'));

  const { data, error } = await supabase
    .from('jobs')
    .select('slug,title,tags,summary,responsibilities,requirements,compensation,qualifier_prompt,sort_order')
    .eq('is_open', true)
    .order('sort_order', { ascending: true });

  if (error) {
    res.status(500).json({ error: 'Could not load jobs' });
    return;
  }

  res.status(200).json({ jobs: data });
}

module.exports = withErrorHandling(handler);
