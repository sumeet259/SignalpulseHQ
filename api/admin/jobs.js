const { serviceClient, requireAdmin } = require('../_supabase');

module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  const supabase = serviceClient();

  if (req.method === 'GET') {
    const { data, error } = await supabase.from('jobs').select('*').order('sort_order', { ascending: true });
    if (error) { res.status(500).json({ error: error.message }); return; }
    res.status(200).json({ jobs: data });
    return;
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const required = ['slug', 'title', 'summary', 'qualifier_prompt'];
    for (const field of required) {
      if (!body[field]) { res.status(400).json({ error: `Missing ${field}` }); return; }
    }
    const { data, error } = await supabase.from('jobs').insert({
      slug: body.slug,
      title: body.title,
      tags: body.tags || [],
      summary: body.summary,
      responsibilities: body.responsibilities || [],
      requirements: body.requirements || [],
      compensation: body.compensation || null,
      qualifier_prompt: body.qualifier_prompt,
      is_open: body.is_open !== false,
      sort_order: body.sort_order || 99,
    }).select().single();
    if (error) { res.status(500).json({ error: error.message }); return; }
    res.status(201).json({ job: data });
    return;
  }

  if (req.method === 'PATCH') {
    const { id, ...updates } = req.body || {};
    if (!id) { res.status(400).json({ error: 'Missing id' }); return; }
    const { data, error } = await supabase.from('jobs').update(updates).eq('id', id).select().single();
    if (error) { res.status(500).json({ error: error.message }); return; }
    res.status(200).json({ job: data });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
};
