import { jsonResponse, supabaseQuery } from '../../../../_lib/supabaseEdge.js';

export async function onRequestGet({ params, request, env }) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || request.headers.get('X-API-Token') || '';
  try {
    const tRows = await supabaseQuery(env, `tournaments?slug=eq.${encodeURIComponent(params.slug)}&select=id,slug,name,api_read_token`);
    if (!tRows.length) return jsonResponse({ error: 'Tournament not found' }, 404, 2);
    const t = tRows[0];
    if (t.api_read_token && token !== t.api_read_token) {
      return jsonResponse({ error: 'Unauthorized API token' }, 401, 0);
    }
    const [batting, bowling, mvp] = await Promise.all([
      supabaseQuery(env, `tournament_batting_leaderboard?tournament_id=eq.${t.id}&order=runs.desc&limit=15`),
      supabaseQuery(env, `tournament_bowling_leaderboard?tournament_id=eq.${t.id}&order=wickets.desc,economy.asc&limit=15`),
      supabaseQuery(env, `tournament_mvp_leaderboard?tournament_id=eq.${t.id}&order=total_mvp_points.desc&limit=15`),
    ]);
    return jsonResponse({ tournament: t.name, slug: t.slug, orange_cap: batting, purple_cap: bowling, mvp }, 200, 5);
  } catch (err) {
    return jsonResponse({ error: err.message }, 500, 0);
  }
}
