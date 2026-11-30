/**
 * CricPulse OS — Node.js Live Score API Consumer Example
 * Run: node examples/obs-node-consumer.mjs "https://your-site.pages.dev/api/v1/live/MATCH_ID?token=TOKEN"
 */
const apiUrl = process.argv[2];
if (!apiUrl) {
  console.error('Usage: node examples/obs-node-consumer.mjs <API_URL_WITH_TOKEN>');
  process.exit(1);
}

let lastVersion = -1;

async function tick() {
  try {
    const res = await fetch(apiUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.version !== lastVersion) {
      lastVersion = data.version;
      const bat = data.batting_team?.short_code || 'BAT';
      const s = data.score_summary || {};
      console.log(`[v${data.version}] ${bat} ${s.runs ?? 0}/${s.wickets ?? 0} (${s.overs_str ?? '0.0'}) | CRR ${s.crr ?? '0.00'} | Event: ${data.last_event?.type || 'UPDATE'}`);
    }
  } catch (err) {
    console.error('Poll error:', err.message);
  }
}

setInterval(tick, 1500);
tick();
