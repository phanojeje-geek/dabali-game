const SUPABASE_URL = process.env.SUPABASE_URL || 'https://kreuuysqpbihdshlwafx.supabase.co';

export function getSupabaseConfig(preferServiceRole = true) {
  const key = preferServiceRole
    ? (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '')
    : (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  return {
    url: SUPABASE_URL.replace(/\/+$/, ''),
    key,
    configured: Boolean(key)
  };
}

export async function supabaseFetch(path, options = {}) {
  const { preferServiceRole = true, method = 'GET', body = undefined, prefer = '' } = options;
  const { url, key, configured } = getSupabaseConfig(preferServiceRole);
  if (!configured) {
    return { ok: false, status: 0, skipped: true, data: null, error: 'Supabase key non configurée' };
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (prefer) {
    headers.Prefer = prefer;
  }

  try {
    const response = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { ok: response.ok, status: response.status, data, error: response.ok ? null : (data?.message || text || `HTTP ${response.status}`) };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: err.message };
  }
}
