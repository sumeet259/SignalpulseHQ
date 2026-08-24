const { serviceClient, requireAdmin, withErrorHandling } = require('../_supabase');

const SLUG_RE = /^[a-z0-9-]+$/;

async function handler(req, res) {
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
      if (!body[field] || !String(body[field]).trim()) { res.status(400).json({ error: `Missing ${field}` }); return; }
    }
    const slug = String(body.slug).trim().toLowerCase();
    if (!SLUG_RE.test(slug)) {
      res.status(400).json({ error: 'Slug must be lowercase letters, numbers, and hyphens only' });
      return;
    }
    const { data, error } = await supabase.from('jobs').insert({
      slug,
      title: String(body.title).trim(),
      tags: Array.isArray(body.tags) ? body.tags : [],
      summary: String(body.summary).trim(),
      responsibilities: Array.isArray(body.responsibilities) ? body.responsibilities : [],
      requirements: Array.isArray(body.requirements) ? body.requirements : [],
      compensation: body.compensation ? String(body.compensation).trim() : null,
      qualifier_prompt: String(body.qualifier_prompt).trim(),
      is_open: body.is_open !== false,
      sort_order: Number.isFinite(body.sort_order) ? body.sort_order : 99,
    }).select().single();
    if (error) {
      if (error.code === '23505') { res.status(409).json({ error: 'A job with that slug already exists' }); return; }
      res.status(500).json({ error: error.message });
      return;
    }
    res.status(201).json({ job: data });
    return;
  }

  if (req.method === 'PATCH') {
    const { id, ...updates } = req.body || {};
    if (!id) { res.status(400).json({ error: 'Missing id' }); return; }
    delete updates.slug; // slug is immutable once applications may reference it by value elsewhere
    const { data, error } = await supabase.from('jobs').update(updates).eq('id', id).select().single();
    if (error) { res.status(500).json({ error: error.message }); return; }
    if (!data) { res.status(404).json({ error: 'Job not found' }); return; }
    res.status(200).json({ job: data });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}

module.exports = withErrorHandling(handler);
