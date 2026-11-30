import { store } from '../data/store.js';
import { calculateMaxSafeBid, getNextBidAmount, getTeamRoleBreakdown } from '../engine/auctionEngine.js';
import { esc, fmtNum, initials, showToast } from '../utils/dom.js';
import { soundFx } from '../utils/soundFx.js';
import { downloadSoldPoster } from '../utils/canvasPosters.js';

let auctionSubView = 'desk'; // desk | hall | owner | board
let selectedOwnerTeamId = null;

function getBaseUrl() {
  return window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
}

export function renderAuctionView(container, navigate, routeState = null) {
  const t = store.getActiveTournament();
  const teams = store.getTeams();
  const players = store.getPlayers().filter((p) => p.reg_status === 'approved');
  const pool = players.filter((p) => p.auction_status === 'pool' || p.auction_status === 'unsold');
  const auc = store.getAuction();
  const activePlayer = players.find((p) => p.id === auc.active_player_id) || pool[0] || null;
  const leadingTeam = teams.find((tm) => tm.id === auc.leading_team_id) || null;

  // Sync sub-view & team selection from URL hash query (#auction?view=hall&team=tm_1)
  const qView = routeState?.params?.get('view');
  if (qView && ['desk', 'hall', 'owner', 'board'].includes(qView)) {
    auctionSubView = qView;
  }
  const qTeam = routeState?.params?.get('team');
  if (qTeam && teams.some((tm) => tm.id === qTeam)) {
    selectedOwnerTeamId = qTeam;
  }
  if (!selectedOwnerTeamId && teams.length) selectedOwnerTeamId = teams[0].id;

  const isStandalone = Boolean(routeState?.standalone);
  const nextBid = activePlayer ? getNextBidAmount(auc.current_bid, activePlayer.base_price, Boolean(auc.leading_team_id), t.rules_json.bid_slabs) : 0;

  const origin = getBaseUrl();
  const obsStripUrl = `${origin}obs.html?mode=auction&view=strip&tournament=${encodeURIComponent(t.slug)}&token=${encodeURIComponent(t.api_read_token)}`;
  const obsHallUrl = `${origin}obs.html?mode=auction&view=hall&tournament=${encodeURIComponent(t.slug)}&token=${encodeURIComponent(t.api_read_token)}`;
  const obsOwnerUrl = `${origin}obs.html?mode=auction&view=owner&team=${encodeURIComponent(selectedOwnerTeamId || '')}&tournament=${encodeURIComponent(t.slug)}&token=${encodeURIComponent(t.api_read_token)}`;
  const obsBoardUrl = `${origin}obs.html?mode=auction&view=board&tournament=${encodeURIComponent(t.slug)}&token=${encodeURIComponent(t.api_read_token)}`;

  const popHallUrl = `${origin}index.html#auction?view=hall&standalone=1`;
  const popOwnerUrl = `${origin}index.html#auction?view=owner&team=${encodeURIComponent(selectedOwnerTeamId || '')}&standalone=1`;
  const popBoardUrl = `${origin}index.html#auction?view=board&standalone=1`;

  const undoBtnLabel = auc.status === 'unsold'
    ? 'Undo Unsold'
    : auc.status === 'sold'
      ? 'Undo Sold'
      : 'Undo Bid';
  const canUndo = auc.status === 'unsold' || auc.status === 'sold' || (auc.bid_history?.length || 0) > 0;

  container.innerHTML = `
    ${!isStandalone ? `
      <div class="flex-between">
        <div>
          <h2>Live Virtual-Point Auction Suite</h2>
          <p class="muted" style="margin:4px 0 0;">Virtual points only • Enforced Max Safe Bid guardrail • Synced live across Hall TV, Owner &amp; OBS.</p>
        </div>
        <div class="m3-segmented">
          <button type="button" class="m3-seg-btn ${auctionSubView === 'desk' ? 'active' : ''}" data-auc-view="desk">Control Desk</button>
          <button type="button" class="m3-seg-btn ${auctionSubView === 'hall' ? 'active' : ''}" data-auc-view="hall">Hall TV</button>
          <button type="button" class="m3-seg-btn ${auctionSubView === 'owner' ? 'active' : ''}" data-auc-view="owner">Team Owner</button>
          <button type="button" class="m3-seg-btn ${auctionSubView === 'board' ? 'active' : ''}" data-auc-view="board">Public Board</button>
        </div>
      </div>
    ` : ''}

    ${auctionSubView === 'hall' ? renderHallTv(activePlayer, auc, leadingTeam, teams, t, popHallUrl, obsHallUrl, isStandalone) : ''}
    ${auctionSubView === 'owner' ? renderOwnerCompanion(activePlayer, auc, leadingTeam, teams, players, t, popOwnerUrl, obsOwnerUrl, isStandalone) : ''}
    ${auctionSubView === 'board' ? renderPublicBoard(teams, players, t, popBoardUrl, obsBoardUrl, isStandalone) : ''}

    ${auctionSubView === 'desk' ? `
      <div class="command-center-grid">
        <!-- Col 1: Auctioneer Pool & Controls -->
        <div class="m3-card">
          <div class="section-head">
            <h3>Auction Pool (${pool.length} Left)</h3>
            <button type="button" class="m3-btn m3-btn-tonal m3-btn-sm" id="auc-random-btn">Random Draw</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px; max-height:480px; overflow-y:auto;">
            ${pool.map((p) => `
              <div class="m3-card-low flex-between" style="padding:10px 12px; border-color:${p.id === activePlayer?.id ? 'var(--md-primary)' : 'var(--md-outline-variant)'};">
                <div>
                  <div class="flex-row" style="gap:6px;">
                    <strong>${esc(p.full_name)}</strong>
                    ${p.auction_status === 'unsold' ? '<span class="badge" style="background:var(--md-error-container);color:var(--md-on-error-container);">UNSOLD</span>' : ''}
                  </div>
                  <div class="muted" style="font-size:0.75rem;">${esc(p.primary_role)} • ${esc(p.auction_set)} • Base ${fmtNum(p.base_price)}</div>
                </div>
                <div class="flex-row" style="gap:6px;">
                  ${p.auction_status === 'unsold' ? `<button type="button" class="m3-btn m3-btn-tonal m3-btn-sm" data-restore-player="${esc(p.id)}">Restore</button>` : ''}
                  <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-pick-player="${esc(p.id)}">Put On Block</button>
                </div>
              </div>
            `).join('') || '<p class="muted">All players auctioned!</p>'}
          </div>
        </div>

        <!-- Col 2: Live Player Stage & Franchise Bid Buttons -->
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="auction-hero">
            ${auc.status === 'sold' ? '<div class="sold-stamp">SOLD!</div>' : ''}
            ${auc.status === 'unsold' ? '<div class="sold-stamp" style="border-color:var(--sport-wicket);color:var(--sport-wicket);">UNSOLD</div>' : ''}
            ${activePlayer ? `
              <div class="flex-row">
                <div class="avatar avatar-lg">${activePlayer.avatar_url ? `<img src="${esc(activePlayer.avatar_url)}" class="avatar avatar-lg"/>` : esc(initials(activePlayer.full_name))}</div>
                <div>
                  <div class="flex-row">
                    <span class="badge">${esc(activePlayer.auction_set)}</span>
                    <span class="badge">${esc(activePlayer.primary_role)}</span>
                    ${activePlayer.is_u21 ? '<span class="badge" style="background:var(--sport-four);color:#fff;">U21</span>' : ''}
                  </div>
                  <h2 style="font-size:1.75rem; margin-top:6px;">${esc(activePlayer.full_name)}</h2>
                  <div class="muted" style="font-size:0.86rem;">${esc(activePlayer.batting_style)} • ${esc(activePlayer.bowling_style)} • ${esc(activePlayer.city)}</div>
                </div>
              </div>
              <div class="flex-between mt-16">
                <div>
                  <div class="muted" style="font-size:0.78rem; text-transform:uppercase; font-weight:700;">${leadingTeam ? 'Current Highest Bid' : 'Base Opening Price'}</div>
                  <div class="auction-bid-amount tabular">${fmtNum(auc.current_bid || activePlayer.base_price)} <span style="font-size:1.1rem;">PTS</span></div>
                </div>
                <div style="text-align:right;">
                  <div class="muted" style="font-size:0.78rem;">Leading Franchise</div>
                  <div style="font-size:1.25rem; font-weight:900; color:${leadingTeam ? esc(leadingTeam.primary_color) : 'var(--md-on-surface-variant)'};">
                    ${leadingTeam ? `${esc(leadingTeam.name)} (${esc(leadingTeam.short_code)})` : 'Awaiting Opening Bid'}
                  </div>
                </div>
              </div>
            ` : '<p>Select a player from the pool to start bidding.</p>'}
          </div>

          <div class="m3-card">
            <div class="section-head">
              <h3>Tap Franchise to Bid <span class="tabular" style="color:var(--md-primary);">${fmtNum(nextBid)} PTS</span></h3>
              <div class="flex-row">
                <button type="button" class="m3-btn ${auc.status !== 'live' ? 'm3-btn-tonal' : 'm3-btn-outlined'} m3-btn-sm" id="auc-undo-btn" ${!canUndo ? 'disabled style="opacity:0.45;"' : ''}>${undoBtnLabel}</button>
                <button type="button" class="m3-btn m3-btn-filled m3-btn-sm" id="auc-sold-btn" ${auc.status !== 'live' ? 'disabled style="opacity:0.45;"' : ''}>Mark SOLD</button>
                <button type="button" class="m3-btn m3-btn-danger m3-btn-sm" id="auc-unsold-btn" ${auc.status !== 'live' ? 'disabled style="opacity:0.45;"' : ''}>Unsold</button>
                ${auc.status === 'sold' && activePlayer && leadingTeam ? '<button type="button" class="m3-btn m3-btn-tonal m3-btn-sm" id="auc-poster-btn">PNG SOLD Poster</button>' : ''}
              </div>
            </div>
            <div class="grid-2" style="gap:10px;">
              ${teams.map((tm) => {
                const g = calculateMaxSafeBid(tm, t.rules_json);
                const disabled = !g.allowed || nextBid > g.maxBid || tm.id === auc.leading_team_id || auc.status !== 'live';
                return `
                  <button type="button" class="m3-card-low" data-bid-team="${esc(tm.id)}" ${disabled ? 'disabled style="opacity:0.45;cursor:not-allowed;text-align:left;"' : 'style="cursor:pointer;text-align:left;border-left:5px solid ' + esc(tm.primary_color) + ';"'}>
                    <div class="flex-between">
                      <strong>${esc(tm.short_code)} — ${esc(tm.name)}</strong>
                      <span class="badge tabular">${tm.squad_count}/${t.rules_json.max_squad_size}</span>
                    </div>
                    <div class="flex-between mt-8" style="font-size:0.78rem;">
                      <span class="muted">Rem: <strong class="tabular">${fmtNum(g.remainingPurse)}</strong></span>
                      <span>Max Safe Bid: <strong class="tabular" style="color:var(--md-primary);">${fmtNum(g.maxBid)}</strong></span>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- Col 3: Bid History & Multi-Screen / OBS View Launcher -->
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="m3-card">
            <h3>Live Bid Log</h3>
            <div style="display:flex; flex-direction:column; gap:6px; margin-top:10px; max-height:220px; overflow-y:auto;">
              ${[...(auc.bid_history || [])].reverse().map((b) => {
                const tm = teams.find((x) => x.id === b.team_id);
                return `<div class="flex-between m3-card-low" style="padding:8px 12px;"><strong>${esc(tm?.short_code || 'TEAM')}</strong><span class="tabular">${fmtNum(b.amount)} pts</span></div>`;
              }).join('') || '<p class="muted" style="font-size:0.84rem;">No bids placed yet for this player.</p>'}
            </div>
          </div>

          <div class="m3-card">
            <h3>Multi-Screen &amp; OBS Views</h3>
            <p class="muted" style="font-size:0.78rem; margin:4px 0 12px;">Open any screen in a new window or copy its 1080p OBS Browser Source URL.</p>
            <div style="display:flex; flex-direction:column; gap:8px;">
              <div class="m3-card-low flex-between" style="padding:10px 12px;">
                <strong>OBS Lower-Third Strip</strong>
                <div class="flex-row" style="gap:6px;">
                  <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-copy-link="${esc(obsStripUrl)}">Copy OBS</button>
                  <a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" href="${esc(obsStripUrl)}">Open</a>
                </div>
              </div>
              <div class="m3-card-low flex-between" style="padding:10px 12px;">
                <strong>Hall Projector TV</strong>
                <div class="flex-row" style="gap:6px;">
                  <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-copy-link="${esc(obsHallUrl)}">Copy OBS</button>
                  <a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" href="${esc(popHallUrl)}">Pop-out</a>
                </div>
              </div>
              <div class="m3-card-low flex-between" style="padding:10px 12px;">
                <strong>Team Owner View</strong>
                <div class="flex-row" style="gap:6px;">
                  <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-copy-link="${esc(obsOwnerUrl)}">Copy OBS</button>
                  <a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" href="${esc(popOwnerUrl)}">Pop-out</a>
                </div>
              </div>
              <div class="m3-card-low flex-between" style="padding:10px 12px;">
                <strong>Public Squads Board</strong>
                <div class="flex-row" style="gap:6px;">
                  <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-copy-link="${esc(obsBoardUrl)}">Copy OBS</button>
                  <a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" href="${esc(popBoardUrl)}">Pop-out</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ` : ''}
  `;

  // Sub-view switcher (updates hash so refreshing or sharing keeps the exact view)
  container.querySelectorAll('[data-auc-view]').forEach((b) => {
    b.addEventListener('click', () => {
      auctionSubView = b.dataset.aucView;
      const q = auctionSubView === 'owner'
        ? `view=owner&team=${encodeURIComponent(selectedOwnerTeamId || '')}`
        : `view=${auctionSubView}`;
      if (typeof navigate === 'function') {
        navigate('auction', q);
      } else {
        renderAuctionView(container, navigate, routeState);
      }
    });
  });

  container.querySelectorAll('[data-copy-link]').forEach((b) => {
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copyLink); showToast('Copied OBS URL to clipboard!'); }
      catch (_) { showToast('Copy failed — use Open to grab the URL.'); }
    });
  });

  container.querySelectorAll('[data-pick-player]').forEach((b) => {
    b.addEventListener('click', () => {
      store.selectAuctionPlayer(b.dataset.pickPlayer);
      showToast('Player placed on the live auction block.');
    });
  });

  container.querySelectorAll('[data-restore-player]').forEach((b) => {
    b.addEventListener('click', () => {
      if (store.restoreUnsoldPlayer(b.dataset.restorePlayer)) {
        showToast('Unsold player restored to active pool!');
      }
    });
  });

  const randBtn = container.querySelector('#auc-random-btn');
  if (randBtn) {
    randBtn.addEventListener('click', () => {
      if (!pool.length) return showToast('Auction pool is empty');
      const pick = pool[Math.floor(Math.random() * pool.length)];
      store.selectAuctionPlayer(pick.id);
      showToast(`On the block: ${pick.full_name}`);
    });
  }

  container.querySelectorAll('[data-bid-team]').forEach((b) => {
    b.addEventListener('click', () => {
      try {
        const res = store.placeAuctionBid(b.dataset.bidTeam);
        if (store.db.ui.sound_enabled) soundFx.bid();
        showToast(`${res.team.short_code} bids ${fmtNum(res.amount)} pts`);
      } catch (err) { showToast(err.message); }
    });
  });

  const undoBtn = container.querySelector('#auc-undo-btn');
  if (undoBtn) {
    undoBtn.addEventListener('click', () => {
      const res = store.undoAuctionBid();
      if (!res) return showToast('Nothing to undo.');
      if (res.type === 'unsold') showToast(`UNSOLD undone — ${res.player.full_name} is live on block again!`);
      else if (res.type === 'sold') showToast(`SOLD undone — ${res.player.full_name} returned & purse refunded!`);
      else showToast('Last bid undone.');
    });
  }

  const soldBtn = container.querySelector('#auc-sold-btn');
  if (soldBtn) soldBtn.addEventListener('click', () => {
    try { store.finalizeAuctionPlayer('sold'); if (store.db.ui.sound_enabled) soundFx.gavelSold(); showToast('SOLD! Purse & squad updated.'); }
    catch (err) { showToast(err.message); }
  });

  const unsoldBtn = container.querySelector('#auc-unsold-btn');
  if (unsoldBtn) unsoldBtn.addEventListener('click', () => {
    try { store.finalizeAuctionPlayer('unsold'); showToast('Marked UNSOLD. Click "Undo Unsold" anytime to revert.'); }
    catch (err) { showToast(err.message); }
  });

  const posterBtn = container.querySelector('#auc-poster-btn');
  if (posterBtn && activePlayer && leadingTeam) {
    posterBtn.addEventListener('click', () => downloadSoldPoster(activePlayer, leadingTeam, auc.current_bid, t));
  }

  const ownerSel = container.querySelector('#owner-team-select');
  if (ownerSel) {
    ownerSel.addEventListener('change', (e) => {
      selectedOwnerTeamId = e.target.value;
      const q = `view=owner&team=${encodeURIComponent(selectedOwnerTeamId)}${isStandalone ? '&standalone=1' : ''}`;
      if (typeof navigate === 'function') navigate('auction', q);
      else renderAuctionView(container, navigate, routeState);
    });
  }
}

function renderHallTv(activePlayer, auc, leadingTeam, teams, t, popUrl, obsUrl, isStandalone) {
  return `
    ${!isStandalone ? `
      <div class="flex-row">
        <a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" href="${esc(popUrl)}">Open Fullscreen Hall TV Tab</a>
        <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-copy-link="${esc(obsUrl)}">Copy OBS 1080p Hall TV URL</button>
      </div>
    ` : ''}
    <div class="auction-hero" style="padding:36px;">
      ${auc.status === 'sold' ? '<div class="sold-stamp" style="font-size:2.4rem;">SOLD!</div>' : ''}
      ${auc.status === 'unsold' ? '<div class="sold-stamp" style="font-size:2.4rem;border-color:var(--sport-wicket);color:var(--sport-wicket);">UNSOLD</div>' : ''}
      <div class="flex-between">
        <span class="badge badge-live" style="font-size:0.9rem;">HALL PROJECTOR LIVE VIEW • ${esc(t.name)}</span>
        <span class="badge" style="font-size:0.9rem;">VIRTUAL POINTS AUCTION</span>
      </div>
      ${activePlayer ? `
        <div class="flex-between mt-16" style="gap:24px;">
          <div class="flex-row" style="gap:24px;">
            <div class="avatar" style="width:130px;height:130px;font-size:3rem;border-radius:28px;">${activePlayer.avatar_url ? `<img src="${esc(activePlayer.avatar_url)}" class="avatar" style="width:130px;height:130px;border-radius:28px;"/>` : esc(initials(activePlayer.full_name))}</div>
            <div>
              <span class="badge">${esc(activePlayer.auction_set)} • ${esc(activePlayer.primary_role)}</span>
              <h1 style="font-size:clamp(2rem,4vw,3.4rem); margin-top:8px;">${esc(activePlayer.full_name)}</h1>
              <div style="font-size:1.1rem; opacity:0.88;">${esc(activePlayer.batting_style)} • ${esc(activePlayer.bowling_style)} • ${esc(activePlayer.city)}</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:1rem; font-weight:700; opacity:0.8;">${leadingTeam ? `LEADING: ${esc(leadingTeam.name)}` : 'BASE PRICE'}</div>
            <div class="auction-bid-amount tabular" style="font-size:clamp(2.8rem,6vw,4.5rem);">${fmtNum(auc.current_bid || activePlayer.base_price)} PTS</div>
          </div>
        </div>
      ` : '<h2>Waiting for next player on the block...</h2>'}
    </div>
    <div class="grid-3 mt-16">
      ${teams.map((tm) => {
        const g = calculateMaxSafeBid(tm, t.rules_json);
        return `
          <div class="m3-card-low" style="border-top:4px solid ${esc(tm.primary_color)};">
            <div class="flex-between"><strong>${esc(tm.name)}</strong><span class="badge">${tm.squad_count}/${t.rules_json.max_squad_size}</span></div>
            <div class="flex-between mt-8 tabular"><span>Purse: <strong>${fmtNum(g.remainingPurse)}</strong></span><span>Max Bid: <strong>${fmtNum(g.maxBid)}</strong></span></div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderOwnerCompanion(activePlayer, auc, leadingTeam, teams, players, t, popUrl, obsUrl, isStandalone) {
  const tm = teams.find((x) => x.id === selectedOwnerTeamId) || teams[0];
  if (!tm) return '<div class="m3-card"><p class="muted">No franchises configured yet.</p></div>';
  const g = calculateMaxSafeBid(tm, t.rules_json);
  const roles = getTeamRoleBreakdown(tm.id, players);
  const squad = players.filter((p) => p.team_id === tm.id);
  return `
    <div class="m3-card">
      <div class="section-head">
        <h3>Franchise Owner Companion — <span style="color:${esc(tm.primary_color)};">${esc(tm.name)}</span></h3>
        <div class="flex-row">
          <select class="m3-select" id="owner-team-select" style="width:auto;">
            ${teams.map((x) => `<option value="${esc(x.id)}" ${x.id === tm.id ? 'selected' : ''}>${esc(x.name)} (${esc(x.short_code)})</option>`).join('')}
          </select>
          ${!isStandalone ? `
            <a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" href="${esc(popUrl)}">Pop-out</a>
            <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-copy-link="${esc(obsUrl)}">Copy OBS URL</button>
          ` : ''}
        </div>
      </div>
      <div class="stat-kpi-grid">
        <div class="stat-kpi"><div class="label">Remaining Purse</div><div class="val tabular">${fmtNum(g.remainingPurse)}</div></div>
        <div class="stat-kpi"><div class="label">Max Safe Bid</div><div class="val tabular" style="color:var(--md-primary);">${fmtNum(g.maxBid)}</div></div>
        <div class="stat-kpi"><div class="label">Batters / WK</div><div class="val tabular">${roles.Batter} / ${roles['Wicket-Keeper']}</div></div>
        <div class="stat-kpi"><div class="label">All-Rounders / Bowl</div><div class="val tabular">${roles['All-Rounder']} / ${roles.Bowler}</div></div>
        <div class="stat-kpi"><div class="label">U21 Quota</div><div class="val tabular">${roles.u21}/${t.rules_json.u21_min_quota}</div></div>
      </div>
      <div class="m3-card-low mt-16">
        <strong>Live On Block (${esc(auc.status.toUpperCase())}):</strong>
        ${activePlayer ? `${esc(activePlayer.full_name)} (${esc(activePlayer.primary_role)}) — Current Bid: <strong class="tabular">${fmtNum(auc.current_bid)} pts</strong> by <strong>${esc(leadingTeam?.short_code || 'None')}</strong>` : 'Idle'}
      </div>
      <div class="table-wrap mt-16">
        <table class="m3-table">
          <thead><tr><th>Current Squad (${squad.length})</th><th>Role</th><th>Price</th></tr></thead>
          <tbody>
            ${squad.map((p) => `<tr><td>${esc(p.full_name)}</td><td>${esc(p.primary_role)}</td><td class="tabular">${fmtNum(p.sold_price)} pts</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderPublicBoard(teams, players, t, popUrl, obsUrl, isStandalone) {
  return `
    ${!isStandalone ? `
      <div class="flex-row">
        <a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" href="${esc(popUrl)}">Open Fullscreen Public Board</a>
        <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" data-copy-link="${esc(obsUrl)}">Copy OBS 1080p Board URL</button>
      </div>
    ` : ''}
    <div class="grid-2">
      ${teams.map((tm) => {
        const squad = players.filter((p) => p.team_id === tm.id);
        return `
          <div class="m3-card">
            <div class="flex-between">
              <h3 style="color:${esc(tm.primary_color)};">${esc(tm.name)} (${esc(tm.short_code)})</h3>
              <span class="badge tabular">Spent ${fmtNum(tm.purse_spent)} / ${fmtNum(tm.purse_total)}</span>
            </div>
            <div class="table-wrap mt-8">
              <table class="m3-table">
                <thead><tr><th>Player</th><th>Role</th><th>Price</th></tr></thead>
                <tbody>
                  ${squad.map((p) => `<tr><td>${esc(p.full_name)}</td><td>${esc(p.primary_role)}</td><td class="tabular">${fmtNum(p.sold_price)} pts</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}
