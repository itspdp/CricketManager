import { jsonResponse, supabaseQuery } from '../_lib/supabaseEdge.js';

export async function onRequestGet({ env }) {
  try {
    const hasDb = Boolean(env.SUPABASE_URL || env.VITE_SUPABASE_URL);
    let dbStatus = 'local-demo-mode';
    if (hasDb) {
      await supabaseQuery(env, 'tournaments?select=id&limit=1');
      dbStatus = 'connected';
    }
    return jsonResponse({
      ok: true,
      service: 'cricpulse-os-edge-api',
      database: dbStatus,
      timestamp: new Date().toISOString(),
    }, 200, 0);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message }, 500, 0);
  }
}
