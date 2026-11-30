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
    const [teams, matches] = await Promise.all([
      supabaseQuery(env, `teams?tournament_id=eq.${t.id}&select=id,name,short_code,primary_color,group_name,logo_url`),
      supabaseQuery(env, `matches?tournament_id=eq.${t.id}&status=eq.completed&select=id,team_a_id,team_b_id,winner_team_id,result_summary,stage`),
    ]);
    return jsonResponse({ tournament: t.name, slug: t.slug, teams, completed_matches: matches }, 200, 5);
  } catch (err) {
    return jsonResponse({ error: err.message }, 500, 0);
  }
}
