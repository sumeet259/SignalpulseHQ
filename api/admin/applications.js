const { serviceClient, requireAdmin } = require('../_supabase');

module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  const supabase = serviceClient();

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('applications')
      .select('id,email,qualifier_answer,cv_path,status,created_at,job_id,jobs(title,slug)')
      .order('created_at', { ascending: false });
    if (error) { res.status(500).json({ error: error.message }); return; }

    // Generate a short-lived signed URL per CV so the admin page can offer a download
    const withUrls = await Promise.all((data || []).map(async (app) => {
      const { data: signed } = await supabase.storage.from('cvs').createSignedUrl(app.cv_path, 60 * 10);
      return { ...app, cv_url: signed ? signed.signedUrl : null };
    }));

    res.status(200).json({ applications: withUrls });
    return;
  }

  if (req.method === 'PATCH') {
    const { id, status } = req.body || {};
    if (!id || !status) { res.status(400).json({ error: 'Missing id or status' }); return; }
    const { data, error } = await supabase.from('applications').update({ status }).eq('id', id).select().single();
    if (error) { res.status(500).json({ error: error.message }); return; }
    res.status(200).json({ application: data });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
};
