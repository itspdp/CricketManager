import { jsonResponse, supabaseQuery } from '../../../../_lib/supabaseEdge.js';

export async function onRequestGet({ params, request, env }) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || request.headers.get('X-API-Token') || '';
  try {
    const tRows = await supabaseQuery(env, `tournaments?slug=eq.${encodeURIComponent(params.slug)}&select=id,slug,name,api_read_token,rules_json`);
    if (!tRows.length) return jsonResponse({ error: 'Tournament not found' }, 404, 2);
    const t = tRows[0];
    if (t.api_read_token && token !== t.api_read_token) {
      return jsonResponse({ error: 'Unauthorized API token' }, 401, 0);
    }
    const [live, teams] = await Promise.all([
      supabaseQuery(env, `auction_live?tournament_id=eq.${t.id}&select=*`),
      supabaseQuery(env, `teams?tournament_id=eq.${t.id}&select=id,name,short_code,primary_color,purse_total,purse_spent,squad_count`),
    ]);
    return jsonResponse({
      tournament: t.name,
      slug: t.slug,
      auction: live[0] || { status: 'idle' },
      teams,
    }, 200, 1);
  } catch (err) {
    return jsonResponse({ error: err.message }, 500, 0);
  }
}
