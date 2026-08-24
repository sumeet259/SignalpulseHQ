const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    const err = new Error(`Server misconfigured: missing ${name} environment variable`);
    err.statusCode = 500;
    throw err;
  }
  return value;
}

// Service-role client — server-side only, bypasses RLS. Never import this
// file from anything that ships to the browser.
function serviceClient() {
  return createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  });
}

// Constant-time comparison so response timing can't be used to guess the
// admin password one character at a time. Both inputs are hashed to a fixed
// length first so timingSafeEqual never throws on a length mismatch (which
// would itself leak information via a different code path/timing).
function safeEqual(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a || '')).digest();
  const hashB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function requireAdmin(req, res) {
  let expected;
  try {
    expected = requireEnv('ADMIN_PASSWORD');
  } catch (err) {
    res.status(500).json({ error: err.message });
    return false;
  }
  const provided = req.headers['x-admin-password'];
  if (!provided || !safeEqual(provided, expected)) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }
  return true;
}

// Wrap a handler so any thrown/rejected error always becomes a clean JSON
// response instead of Vercel's generic FUNCTION_INVOCATION_FAILED page —
// the frontend always calls response.json() and must never get HTML back.
function withErrorHandling(handler) {
  return async function wrapped(req, res) {
    try {
      await handler(req, res);
    } catch (err) {
      console.error(err);
      const status = err.statusCode || 500;
      if (!res.headersSent) {
        res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
      }
    }
  };
}

module.exports = { serviceClient, requireAdmin, withErrorHandling, requireEnv, safeEqual };
