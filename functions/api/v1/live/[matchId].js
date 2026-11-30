import { jsonResponse, supabaseQuery } from '../../../_lib/supabaseEdge.js';

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*' } });
}

export async function onRequestGet({ params, request, env }) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || request.headers.get('X-API-Token') || '';
  const matchId = params.matchId;

  try {
    const rows = await supabaseQuery(
      env,
      `live_match_snapshot?match_id=eq.${encodeURIComponent(matchId)}&select=match_id,snapshot_json,overlay_state_json,last_event_json,version,updated_at,tournaments(slug,name,api_read_token,theme_seed_hex)`
    );
    if (!rows.length) {
      return jsonResponse({ error: 'Match snapshot not found' }, 404, 1);
    }
    const row = rows[0];
    const expectedToken = row.tournaments?.api_read_token;
    if (expectedToken && token !== expectedToken) {
      return jsonResponse({ error: 'Invalid or missing read-only API token' }, 401, 0);
    }
    return jsonResponse({
      match_id: row.match_id,
      tournament: {
        slug: row.tournaments?.slug,
        name: row.tournaments?.name,
        theme_seed_hex: row.tournaments?.theme_seed_hex,
      },
      version: row.version,
      updated_at: row.updated_at,
      ...(row.snapshot_json || {}),
      last_event: row.last_event_json || null,
      overlay_state: row.overlay_state_json || {},
    }, 200, 1);
  } catch (err) {
    return jsonResponse({ error: err.message }, 500, 0);
  }
}
