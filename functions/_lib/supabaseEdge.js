export function corsHeaders(cacheSeconds = 2) {
  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-API-Token',
    'Cache-Control': cacheSeconds > 0
      ? `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 2}`
      : 'no-store',
  };
}

export function jsonResponse(data, status = 200, cacheSeconds = 2) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders(cacheSeconds),
  });
}

export async function supabaseQuery(env, path) {
  const baseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const apiKey = env.SUPABASE_SERVICE_ROLE_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!baseUrl || !apiKey) {
    throw new Error('Missing SUPABASE_URL or API key in Cloudflare Pages environment.');
  }
  const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase REST ${res.status}: ${errText}`);
  }
  return res.json();
}
