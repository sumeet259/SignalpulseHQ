const { serviceClient, requireAdmin, withErrorHandling } = require('../_supabase');

const VALID_STATUSES = ['new', 'reviewed', 'rejected', 'hired'];

async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  const supabase = serviceClient();

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('applications')
      .select('id,email,qualifier_answer,cv_path,status,created_at,job_id,jobs(title,slug)')
      .order('created_at', { ascending: false });
    if (error) { res.status(500).json({ error: error.message }); return; }

    // Generate a short-lived signed URL per CV. If one fails (e.g. the file
    // was deleted), surface that row instead of failing the whole list.
    const withUrls = await Promise.all((data || []).map(async (app) => {
      try {
        const { data: signed, error: signError } = await supabase.storage.from('cvs').createSignedUrl(app.cv_path, 60 * 10);
        if (signError) throw signError;
        return { ...app, cv_url: signed.signedUrl };
      } catch (e) {
        return { ...app, cv_url: null };
      }
    }));

    res.status(200).json({ applications: withUrls });
    return;
  }

  if (req.method === 'PATCH') {
    const { id, status } = req.body || {};
    if (!id || !status) { res.status(400).json({ error: 'Missing id or status' }); return; }
    if (!VALID_STATUSES.includes(status)) { res.status(400).json({ error: 'Invalid status' }); return; }
    const { data, error } = await supabase.from('applications').update({ status }).eq('id', id).select().single();
    if (error) { res.status(500).json({ error: error.message }); return; }
    if (!data) { res.status(404).json({ error: 'Application not found' }); return; }
    res.status(200).json({ application: data });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}

module.exports = withErrorHandling(handler);
