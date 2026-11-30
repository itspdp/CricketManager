import { store } from './data/store.js';
import { computePointsTable } from './engine/statsEngine.js';
import { calculateMaxSafeBid, getTeamRoleBreakdown } from './engine/auctionEngine.js';
import { esc, fmtNum, initials } from './utils/dom.js';

const params = new URLSearchParams(window.location.search);
const mode = params.get('mode') || 'ticker'; // ticker | card | auction
const auctionView = params.get('view') || 'strip'; // strip | hall | owner | board
const teamParam = params.get('team') || '';
const matchId = params.get('match') || store.db.ui.active_match_id || 'm_live_01';
const token = params.get('token') || '';
const accentOverride = params.get('accent');
const safeMargin = Number(params.get('safeMargin')) || 36;
const scale = Number(params.get('scale')) || 1;

let hasHydrated = false;
let lastEventNonce = null;
let stingerTimeout = null;
let activeStinger = null;
let remoteEdgeSnapshot = null;

function applyCanvasScale() {
  const root = document.getElementById('obs-root');
  if (!root) return;
  const vw = window.innerWidth, vh = window.innerHeight;
  const fitScale = Math.min(vw / 1920, vh / 1080) * scale;
  root.style.transform = `scale(${fitScale})`;
  document.documentElement.style.setProperty('--obs-margin', `${safeMargin}px`);
}

function triggerStinger(type, label) {
  activeStinger = { type, label };
  clearTimeout(stingerTimeout);
  stingerTimeout = setTimeout(() => { activeStinger = null; renderObs(); }, 3200);
}

function handleEventAnimation(ev, allowedTypes) {
  const nonce = ev?.nonce || null;
  if (!hasHydrated) {
    lastEventNonce = nonce;
    hasHydrated = true;
    return;
  }
  if (ev && allowedTypes.includes(ev.type) && nonce && nonce !== lastEventNonce) {
    lastEventNonce = nonce;
    triggerStinger(ev.type, ev.label);
  } else if (nonce) {
    lastEventNonce = nonce;
  }
}

function renderAuctionObs(root, t) {
  const auc = store.getAuction();
  const players = store.getPlayers().filter((p) => p.reg_status === 'approved');
  const teams = store.getTeams();
  const p = players.find((x) => x.id === auc.active_player_id);
  const tm = teams.find((x) => x.id === auc.leading_team_id);

  handleEventAnimation(auc.last_event, ['SOLD', 'UNSOLD']);

  const stingerClass = activeStinger?.type === 'UNSOLD' ? 'WICKET' : (activeStinger?.type || '');

  // VIEW 1: Full 1920x1080 Hall Projector TV Broadcast Screen
  if (auctionView === 'hall' || auctionView === 'tv') {
    root.innerHTML = `
      <div style="position:absolute;inset:36px;display:flex;flex-direction:column;gap:28px;background:rgba(10,15,24,0.96);border:2px solid rgba(255,255,255,0.14);border-radius:36px;padding:42px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div style="font-size:26px;font-weight:900;color:#38BDF8;letter-spacing:0.06em;">${esc(t.name)} • LIVE AUCTION HALL TV</div>
          <div style="font-size:22px;font-weight:800;padding:8px 20px;border-radius:999px;background:rgba(255,255,255,0.1);">STATUS: ${esc(auc.status.toUpperCase())}</div>
        </div>

        <div style="position:relative;flex:1;display:flex;align-items:center;justify-content:space-between;gap:40px;padding:36px 46px;border-radius:32px;background:linear-gradient(135deg, ${esc(tm?.primary_color || t.theme_seed_hex)}, #0F172A);border:2px solid rgba(255,255,255,0.18);">
          ${auc.status === 'sold' ? '<div style="position:absolute;top:24px;right:32px;padding:12px 32px;border:5px solid #22C55E;color:#22C55E;font-size:42px;font-weight:900;border-radius:18px;transform:rotate(-8deg);background:rgba(0,0,0,0.65);">SOLD!</div>' : ''}
          ${auc.status === 'unsold' ? '<div style="position:absolute;top:24px;right:32px;padding:12px 32px;border:5px solid #EF4444;color:#EF4444;font-size:42px;font-weight:900;border-radius:18px;transform:rotate(-8deg);background:rgba(0,0,0,0.65);">UNSOLD</div>' : ''}
          <div style="display:flex;align-items:center;gap:36px;">
            <div style="width:190px;height:190px;border-radius:36px;background:rgba(0,0,0,0.4);border:4px solid rgba(255,255,255,0.3);display:flex;align-items:center;justify-content:center;font-size:64px;font-weight:900;overflow:hidden;">
              ${p?.avatar_url ? `<img src="${esc(p.avatar_url)}" style="width:100%;height:100%;object-fit:cover;"/>` : esc(initials(p?.full_name || 'P'))}
            </div>
            <div>
              <div style="font-size:26px;font-weight:800;color:#7DD3FC;">${esc(p?.auction_set || '')} • ${esc(p?.primary_role || '')}</div>
              <div style="font-size:70px;font-weight:900;line-height:1.05;margin-top:8px;">${esc(p?.full_name || 'Waiting for next player')}</div>
              <div style="font-size:26px;color:#E2E8F0;margin-top:10px;">${esc(p?.batting_style || '')} • ${esc(p?.bowling_style || '')} • ${esc(p?.city || '')}</div>
            </div>
          </div>
          <div style="text-align:right;min-width:440px;">
            <div style="font-size:26px;font-weight:800;color:#E2E8F0;">${tm ? `LEADING: ${esc(tm.name)}` : 'BASE OPENING PRICE'}</div>
            <div style="font-size:92px;font-weight:900;color:#FBBF24;line-height:1;font-variant-numeric:tabular-nums;margin-top:8px;">${fmtNum(auc.current_bid || p?.base_price || 0)}</div>
            <div style="font-size:24px;font-weight:800;color:#CBD5E1;letter-spacing:0.12em;">VIRTUAL POINTS</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:18px;">
          ${teams.slice(0, 8).map((team) => {
            const g = calculateMaxSafeBid(team, t.rules_json);
            const isLead = team.id === auc.leading_team_id;
            return `
              <div style="padding:18px 22px;border-radius:20px;background:${isLead ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.06)'};border:2px solid ${isLead ? '#38BDF8' : 'rgba(255,255,255,0.1)'};border-top:6px solid ${esc(team.primary_color)};">
                <div style="display:flex;justify-content:space-between;font-size:24px;font-weight:900;">
                  <span>${esc(team.short_code)}</span>
                  <span style="color:#94A3B8;">${team.squad_count}/${t.rules_json.max_squad_size}</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:20px;margin-top:8px;font-variant-numeric:tabular-nums;">
                  <span style="color:#CBD5E1;">Purse: <strong>${fmtNum(g.remainingPurse)}</strong></span>
                  <span style="color:#FBBF24;">Max: <strong>${fmtNum(g.maxBid)}</strong></span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      ${activeStinger ? `<div class="obs-stinger ${esc(stingerClass)}">${esc(activeStinger.label)}</div>` : ''}
    `;
    return;
  }

  // VIEW 2: Team Owner Broadcast Card
  if (auctionView === 'owner') {
    const ownerTm = teams.find((x) => x.id === teamParam) || teams[0];
    if (!ownerTm) { root.innerHTML = ''; return; }
    const g = calculateMaxSafeBid(ownerTm, t.rules_json);
    const roles = getTeamRoleBreakdown(ownerTm.id, players);
    root.innerHTML = `
      <div class="obs-card-overlay" style="width:1400px;border-top:10px solid ${esc(ownerTm.primary_color)};">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:24px;color:#94A3B8;font-weight:800;">FRANCHISE OWNER DASHBOARD</div>
            <div style="font-size:52px;font-weight:900;">${esc(ownerTm.name)} (${esc(ownerTm.short_code)})</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:22px;color:#94A3B8;font-weight:700;">MAX SAFE BID</div>
            <div style="font-size:64px;font-weight:900;color:#FBBF24;font-variant-numeric:tabular-nums;">${fmtNum(g.maxBid)} PTS</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:20px;margin-top:28px;">
          <div style="padding:20px;border-radius:20px;background:rgba(255,255,255,0.07);"><div style="font-size:18px;color:#94A3B8;">REMAINING PURSE</div><div style="font-size:36px;font-weight:900;">${fmtNum(g.remainingPurse)}</div></div>
          <div style="padding:20px;border-radius:20px;background:rgba(255,255,255,0.07);"><div style="font-size:18px;color:#94A3B8;">SQUAD FILLED</div><div style="font-size:36px;font-weight:900;">${ownerTm.squad_count}/${t.rules_json.max_squad_size}</div></div>
          <div style="padding:20px;border-radius:20px;background:rgba(255,255,255,0.07);"><div style="font-size:18px;color:#94A3B8;">BAT / WK / AR / BWL</div><div style="font-size:32px;font-weight:900;">${roles.Batter}/${roles['Wicket-Keeper']}/${roles['All-Rounder']}/${roles.Bowler}</div></div>
          <div style="padding:20px;border-radius:20px;background:rgba(255,255,255,0.07);"><div style="font-size:18px;color:#94A3B8;">U21 QUOTA</div><div style="font-size:36px;font-weight:900;">${roles.u21}/${t.rules_json.u21_min_quota}</div></div>
        </div>
        <div style="margin-top:28px;padding:22px 28px;border-radius:22px;background:rgba(56,189,248,0.14);font-size:28px;font-weight:800;display:flex;justify-content:space-between;">
          <span>ON BLOCK: ${esc(p?.full_name || 'Idle')} (${esc(p?.primary_role || '-')})</span>
          <span style="color:#FBBF24;">${fmtNum(auc.current_bid || 0)} PTS (${esc(tm?.short_code || 'BASE')})</span>
        </div>
      </div>
    `;
    return;
  }

  // VIEW 3: Full Public Squads & Purse Matrix Board
  if (auctionView === 'board') {
    root.innerHTML = `
      <div style="position:absolute;inset:36px;background:rgba(10,15,24,0.96);border:2px solid rgba(255,255,255,0.14);border-radius:36px;padding:36px;display:flex;flex-direction:column;gap:22px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div style="font-size:38px;font-weight:900;">${esc(t.name)} — FRANCHISE PURSE &amp; SQUAD BOARD</div>
          <div style="font-size:24px;color:#38BDF8;font-weight:800;">LIVE: ${esc(p?.full_name || 'Idle')} • ${fmtNum(auc.current_bid || 0)} PTS</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:20px;flex:1;">
          ${teams.slice(0, 8).map((team) => {
            const sq = players.filter((x) => x.team_id === team.id);
            const rem = team.purse_total - team.purse_spent;
            return `
              <div style="background:rgba(255,255,255,0.05);border-radius:24px;padding:20px;border-top:8px solid ${esc(team.primary_color)};display:flex;flex-direction:column;gap:8px;overflow:hidden;">
                <div style="display:flex;justify-content:space-between;font-size:24px;font-weight:900;">
                  <span>${esc(team.short_code)}</span>
                  <span style="color:#FBBF24;">${fmtNum(rem)}</span>
                </div>
                <div style="font-size:18px;color:#94A3B8;margin-bottom:4px;">${esc(team.name)} (${sq.length} players)</div>
                ${sq.slice(-7).map((pl) => `<div style="display:flex;justify-content:space-between;font-size:17px;border-bottom:1px solid rgba(255,255,255,0.08);padding:4px 0;"><span>${esc(pl.full_name)}</span><span style="color:#CBD5E1;">${fmtNum(pl.sold_price)}</span></div>`).join('')}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    return;
  }

  // VIEW 4 (Default): Transparent Lower-Third Auction Strip
  root.innerHTML = `
    <div class="obs-safe">
      <div class="obs-auction-strip" style="border-left:10px solid ${esc(tm?.primary_color || t.theme_seed_hex)};">
        <div>
          <div style="font-size:20px;font-weight:800;color:#94A3B8;">${esc(t.name)} • LIVE AUCTION (${esc(auc.status.toUpperCase())})</div>
          <div style="font-size:44px;font-weight:900;">${esc(p?.full_name || 'Waiting for next player')}</div>
          <div style="font-size:22px;color:#38BDF8;font-weight:700;">${esc(p?.primary_role || '')} • ${esc(p?.auction_set || '')}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:22px;font-weight:800;color:#94A3B8;">${tm ? `LEADING: ${esc(tm.name)}` : 'BASE PRICE'}</div>
          <div style="font-size:58px;font-weight:900;color:#FBBF24;font-variant-numeric:tabular-nums;">${fmtNum(auc.current_bid || p?.base_price || 0)} PTS</div>
        </div>
      </div>
    </div>
    ${activeStinger ? `<div class="obs-stinger ${esc(stingerClass)}">${esc(activeStinger.label)}</div>` : ''}
  `;
}

function renderObs() {
  const root = document.getElementById('obs-root');
  if (!root) return;
  const t = store.getActiveTournament();

  if (mode === 'auction') {
    renderAuctionObs(root, t);
    return;
  }

  const snap = remoteEdgeSnapshot || store.getLiveSnapshot(matchId);
  if (!snap) { root.innerHTML = ''; return; }
  const accent = accentOverride ? `#${accentOverride.replace('#', '')}` : (snap.batting_team?.primary_color || t.theme_seed_hex);
  document.documentElement.style.setProperty('--obs-accent', accent);

  handleEventAnimation(snap.last_event, ['FOUR', 'SIX', 'WICKET']);

  const ov = snap.overlay_state || {};

  if (mode === 'card') {
    root.innerHTML = renderBroadcastCard(ov.active_card, snap, t);
    return;
  }

  const ballClass = (b) => b.includes('W') && !b.includes('Wd') ? 'wicket' : b === '6' ? 'six' : b === '4' ? 'four' : (b.includes('Wd') || b.includes('Nb')) ? 'extra' : '';

  root.innerHTML = `
    <div class="obs-safe">
      <div class="obs-ticker ${ov.show_ticker === false ? 'hidden' : ''}">
        <div class="obs-team-block">
          <div class="obs-team-code">${esc(snap.batting_team.short_code)} vs ${esc(snap.bowling_team.short_code)} ${snap.match_meta.is_free_hit ? '• FREE HIT' : ''}</div>
          <div class="obs-score-main">${snap.score_summary.runs}/${snap.score_summary.wickets}<span class="obs-overs-pill">(${esc(snap.score_summary.overs_str)})</span></div>
        </div>
        <div class="obs-mid-block">
          <div class="obs-batters-row">
            <div class="obs-batter-line striker">
              <span>${esc(snap.striker?.name || '-')} *</span>
              <span>${snap.striker ? `${snap.striker.runs} (${snap.striker.balls})` : ''}</span>
            </div>
            <div class="obs-batter-line">
              <span>${esc(snap.non_striker?.name || '-')}</span>
              <span>${snap.non_striker ? `${snap.non_striker.runs} (${snap.non_striker.balls})` : ''}</span>
            </div>
          </div>
          <div class="obs-equation-bar">
            <span>${esc(ov.custom_banner || snap.equation)}</span>
            <span>CRR ${esc(snap.score_summary.crr)}${snap.score_summary.rrr ? ` • RRR ${esc(snap.score_summary.rrr)}` : ''}</span>
          </div>
        </div>
        <div class="obs-bowler-block">
          <div style="display:flex;justify-content:space-between;font-size:22px;font-weight:800;">
            <span>${esc(snap.bowler?.name || 'Bowler')}</span>
            <span>${snap.bowler ? `${snap.bowler.wickets}-${snap.bowler.runs} (${snap.bowler.overs})` : ''}</span>
          </div>
          <div class="obs-balls-row">
            ${(snap.this_over || []).map((b) => `<div class="obs-ball ${ballClass(b)}">${esc(b)}</div>`).join('')}
          </div>
        </div>
      </div>
    </div>
    ${activeStinger ? `<div class="obs-stinger ${esc(activeStinger.type)}">${esc(activeStinger.label)}</div>` : ''}
  `;
}

function renderBroadcastCard(cardType, snap, t) {
  if (!cardType || cardType === 'none') return '';
  if (cardType === 'vs') {
    return `
      <div class="obs-card-overlay" style="text-align:center;">
        <div style="font-size:24px;color:#38BDF8;font-weight:800;">${esc(t.name)} • MATCH #${snap.match_meta.match_no}</div>
        <div style="display:flex;align-items:center;justify-content:space-around;margin:40px 0;">
          <div style="font-size:56px;font-weight:900;">${esc(snap.batting_team.name)}</div>
          <div style="font-size:38px;color:#FBBF24;font-weight:900;">VS</div>
          <div style="font-size:56px;font-weight:900;">${esc(snap.bowling_team.name)}</div>
        </div>
        <div style="font-size:26px;color:#CBD5E1;">${esc(snap.match_meta.venue)} • ${esc(snap.equation)}</div>
      </div>
    `;
  }
  if (cardType === 'points') {
    const teams = store.getTeams(), matches = store.getMatches();
    const playersById = Object.fromEntries(store.getPlayers().map((p) => [p.id, p]));
    const rows = computePointsTable(teams, matches, store.db.ballsByMatch, playersById, t.rules_json).slice(0, 8);
    return `
      <div class="obs-card-overlay">
        <div style="font-size:34px;font-weight:900;">${esc(t.name)} — POINTS TABLE</div>
        <table class="obs-card-table">
          <thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>L</th><th>Pts</th><th>NRR</th></tr></thead>
          <tbody>
            ${rows.map((r, i) => `<tr><td>${i + 1}</td><td><strong>${esc(r.team_name)}</strong></td><td>${r.played}</td><td>${r.won}</td><td>${r.lost}</td><td><strong>${r.points}</strong></td><td>${esc(r.nrr_str)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  if (cardType === 'scorecard') {
    const st = store.getMatchComputed(matchId);
    const curr = st?.current;
    const playersById = Object.fromEntries(store.getPlayers().map((p) => [p.id, p]));
    return `
      <div class="obs-card-overlay">
        <div style="display:flex;justify-content:space-between;align-items:baseline;">
          <div style="font-size:34px;font-weight:900;">${esc(snap.batting_team.name)} SCORECARD</div>
          <div style="font-size:40px;font-weight:900;color:#38BDF8;">${curr.runs}/${curr.wickets} (${curr.overs_str})</div>
        </div>
        <table class="obs-card-table">
          <thead><tr><th>Batter</th><th>Dismissal</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
          <tbody>
            ${curr.batting_order.slice(0, 8).map((pid) => {
              const b = curr.batters[pid];
              return `<tr><td><strong>${esc(playersById[pid]?.full_name || pid)}</strong></td><td style="color:#94A3B8;">${esc(b.dismissal_text)}</td><td><strong>${b.runs}</strong></td><td>${b.balls}</td><td>${b.fours}</td><td>${b.sixes}</td><td>${b.strike_rate}</td></tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  return '';
}

async function pollFallback() {
  if (!window.location.protocol.startsWith('http')) return;
  try {
    const localRes = await fetch('/__live_sync', { cache: 'no-store' });
    if (localRes.ok) {
      const data = await localRes.json();
      if (data && data.db && (data.db._updatedAt || 0) > (store.db._updatedAt || 0)) {
        store.applyRemoteDb(data.db);
      }
      return;
    }
  } catch (_) {}

  if (mode !== 'auction' && token) {
    try {
      const apiRes = await fetch(`/api/v1/live/${encodeURIComponent(matchId)}?token=${encodeURIComponent(token)}`, { cache: 'no-store' });
      if (apiRes.ok) {
        remoteEdgeSnapshot = await apiRes.json();
        renderObs();
      }
    } catch (_) {}
  }
}

store.subscribe(renderObs);
window.addEventListener('resize', applyCanvasScale);
applyCanvasScale();

(async () => {
  await pollFallback();
  renderObs();
  setInterval(pollFallback, 1500);
})();
