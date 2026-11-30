import { store } from '../data/store.js';
import { esc, showToast } from '../utils/dom.js';

export function renderObsStudioView(container) {
  const t = store.getActiveTournament();
  const matches = store.getMatches();
  const teams = store.getTeams();
  const matchId = store.db.ui.active_match_id || matches[0]?.id || 'm_live_01';
  const defaultTeamId = teams[0]?.id || 'tm_1';
  const snapshot = store.getLiveSnapshot(matchId);
  const origin = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
  const token = t.api_read_token;

  const matchUrls = [
    { label: 'Match Lower-Third Live Score Ticker (1920x1080)', url: `${origin}obs.html?mode=ticker&match=${matchId}&token=${token}` },
    { label: 'Match On-Demand Cards (VS / Scorecard / Points Table)', url: `${origin}obs.html?mode=card&match=${matchId}&token=${token}` },
    { label: 'Edge-Cached Live Score REST API (Cloudflare Pages)', url: `${window.location.origin}/api/v1/live/${matchId}?token=${token}`, apiOnly: true },
  ];

  const auctionUrls = [
    { label: 'Auction Lower-Third Strip (Overlay over Camera)', url: `${origin}obs.html?mode=auction&view=strip&tournament=${t.slug}&token=${token}` },
    { label: 'Auction Hall Projector TV (Full 1920x1080 Screen)', url: `${origin}obs.html?mode=auction&view=hall&tournament=${t.slug}&token=${token}` },
    { label: 'Auction Team Owner Dashboard (Change &team=tm_1..tm_8)', url: `${origin}obs.html?mode=auction&view=owner&team=${defaultTeamId}&tournament=${t.slug}&token=${token}` },
    { label: 'Auction Public Squads & Purse Matrix Board (1920x1080)', url: `${origin}obs.html?mode=auction&view=board&tournament=${t.slug}&token=${token}` },
  ];

  const renderUrlRows = (list) => list.map((u) => `
    <div class="m3-card-low flex-between">
      <div style="min-width:0; flex:1;">
        <strong>${esc(u.label)}</strong>
        <div class="muted" style="font-family:var(--font-mono); font-size:0.78rem; overflow:hidden; text-overflow:ellipsis;">${esc(u.url)}</div>
      </div>
      <div class="flex-row">
        <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-copy-url="${esc(u.url)}">Copy URL</button>
        ${!u.apiOnly ? `<a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" href="${esc(u.url)}">Preview</a>` : ''}
      </div>
    </div>
  `).join('');

  container.innerHTML = `
    <div class="flex-between">
      <div>
        <h2>OBS Studio Overlays &amp; Live Score API</h2>
        <p class="muted" style="margin:4px 0 0;">Drop these 1920x1080 transparent Browser Source URLs into OBS Studio, vMix, or Prism Live.</p>
      </div>
      <span class="badge">Read-Only Token: ${esc(token)}</span>
    </div>

    <div class="m3-card">
      <h3>Match Broadcast Overlays</h3>
      <div style="display:flex; flex-direction:column; gap:10px; margin-top:12px;">
        ${renderUrlRows(matchUrls)}
      </div>
    </div>

    <div class="m3-card">
      <h3>Auction Broadcast Overlays (Strip, Hall TV, Owner &amp; Public Board)</h3>
      <div style="display:flex; flex-direction:column; gap:10px; margin-top:12px;">
        ${renderUrlRows(auctionUrls)}
      </div>
    </div>

    <div class="m3-card">
      <div class="section-head">
        <h3>Live JSON Snapshot Preview (~${(JSON.stringify(snapshot || {}).length / 1024).toFixed(2)} KB)</h3>
        <span class="badge">GET /api/v1/live/${esc(matchId)}</span>
      </div>
      <div class="code-box">${esc(JSON.stringify(snapshot, null, 2))}</div>
    </div>
  `;

  container.querySelectorAll('[data-copy-url]').forEach((b) => {
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copyUrl); showToast('Copied OBS URL to clipboard!'); }
      catch (_) { showToast('Copy failed — select URL manually.'); }
    });
  });
}
