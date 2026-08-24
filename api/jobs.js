const { createClient } = require('@supabase/supabase-js');

// Public endpoint — anon key only, RLS restricts this to is_open = true jobs.
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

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
};
