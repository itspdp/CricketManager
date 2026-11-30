/**
 * Zero-Dependency Lightweight Supabase REST + Realtime Helper
 * Activates automatically when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.
 */
const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};

export const SUPABASE_CONFIG = {
  url: env.VITE_SUPABASE_URL || '',
  anonKey: env.VITE_SUPABASE_ANON_KEY || '',
  enabled: Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY),
};

export async function supaRest(table, options = {}) {
  if (!SUPABASE_CONFIG.enabled) return null;
  const { method = 'GET', query = '', body = null, prefer = 'return=representation' } = options;
  const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/${table}${query ? '?' + query : ''}`, {
    method,
    headers: {
      apikey: SUPABASE_CONFIG.anonKey,
      Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
      'Content-Type': 'application/json',
      Prefer: prefer,
    },
    body: body ? JSON.stringify(body) : null,
  });
  if (!res.ok) throw new Error(`Supabase ${table} ${res.status}: ${await res.text()}`);
  return method === 'DELETE' ? true : res.json();
}
