import { store } from '../data/store.js';
import { esc, openModal, showToast } from '../utils/dom.js';
import { soundFx } from '../utils/soundFx.js';

let selectedStrikerId = null;
let selectedNonStrikerId = null;
let selectedBowlerId = null;
let activeExtraMode = null; // null | WD | NB | B | LB
let keyListenerBound = false;

export function renderScorerView(container) {
  const t = store.getActiveTournament();
  const matches = store.getMatches();
  const teams = store.getTeams();
  const players = store.getPlayers();
  const teamsById = Object.fromEntries(teams.map((tm) => [tm.id, tm]));
  const playersById = Object.fromEntries(players.map((p) => [p.id, p]));

  const matchId = store.db.ui.active_match_id || matches[0]?.id;
  const match = matches.find((m) => m.id === matchId) || matches[0];
  if (!match) { container.innerHTML = '<div class="m3-card"><p>No matches found. Create fixtures first.</p></div>'; return; }

  const state = store.getMatchComputed(match.id);
  const curr = state.current;
  const batTeam = teamsById[curr.batting_team_id] || { name: 'Batting', short_code: 'BAT', primary_color: '#0B57D0' };
  const bowlTeam = teamsById[curr.bowling_team_id] || { name: 'Bowling', short_code: 'BWL', primary_color: '#D93025' };

  const batSquad = players.filter((p) => p.team_id === curr.batting_team_id);
  const bowlSquad = players.filter((p) => p.team_id === curr.bowling_team_id);

  // Sync active players from engine state if present
  if (curr.striker_id && batSquad.some((p) => p.id === curr.striker_id)) selectedStrikerId = curr.striker_id;
  if (curr.non_striker_id && batSquad.some((p) => p.id === curr.non_striker_id)) selectedNonStrikerId = curr.non_striker_id;
  if (curr.current_bowler_id && bowlSquad.some((p) => p.id === curr.current_bowler_id)) selectedBowlerId = curr.current_bowler_id;

  const availableBatters = batSquad.filter((p) => !curr.batters[p.id]?.out);
  if (!selectedStrikerId || curr.batters[selectedStrikerId]?.out) selectedStrikerId = availableBatters[0]?.id || batSquad[0]?.id;
  if (!selectedNonStrikerId || selectedNonStrikerId === selectedStrikerId || curr.batters[selectedNonStrikerId]?.out) {
    selectedNonStrikerId = availableBatters.find((p) => p.id !== selectedStrikerId)?.id || batSquad[1]?.id;
  }
  if (!selectedBowlerId) selectedBowlerId = bowlSquad[bowlSquad.length - 1]?.id || bowlSquad[0]?.id;

  const overlay = store.getOverlay(match.id);
  const strikerStat = curr.batters[selectedStrikerId];
  const nonStrikerStat = curr.batters[selectedNonStrikerId];
  const bowlerStat = curr.bowlers[selectedBowlerId];

  const deliver = async (runsVal, wicketObj = null) => {
    let runsBat = runsVal, extrasType = activeExtraMode, extrasRuns = 0;
    if (activeExtraMode === 'WD') { runsBat = 0; extrasRuns = 1 + runsVal; }
    else if (activeExtraMode === 'NB') { runsBat = runsVal; extrasRuns = 1; }
    else if (activeExtraMode === 'B' || activeExtraMode === 'LB') { runsBat = 0; extrasRuns = runsVal; }

    await store.recordBall(match.id, {
      innings_no: state.active_innings_no,
      striker_id: selectedStrikerId,
      non_striker_id: selectedNonStrikerId,
      bowler_id: selectedBowlerId,
      runs_bat: runsBat,
      extras_type: extrasType,
      extras_runs: extrasRuns,
      wicket_json: wicketObj,
    });
    activeExtraMode = null;
    if (store.db.ui.sound_enabled) {
      if (wicketObj) soundFx.wicket();
      else if (runsBat === 4 || runsBat === 6) soundFx.boundary();
    }
  };

  container.innerHTML = `
    <div class="flex-between">
      <div class="flex-row">
        <select class="m3-select" id="scorer-match-select" style="width:auto; font-weight:700;">
          ${matches.map((m) => `<option value="${esc(m.id)}" ${m.id === match.id ? 'selected' : ''}>Match #${m.match_no}: ${esc(teamsById[m.team_a_id]?.short_code)} vs ${esc(teamsById[m.team_b_id]?.short_code)} (${esc(m.status)})</option>`).join('')}
        </select>
        ${curr.is_free_hit_next ? '<span class="badge" style="background:var(--sport-extra);color:#111;">FREE HIT ACTIVE</span>' : ''}
        ${store.offlineCount > 0 ? `<span class="badge" style="background:var(--sport-extra);color:#111;">${store.offlineCount} Queued Offline</span>` : ''}
      </div>
      <div class="flex-row">
        <button class="m3-btn m3-btn-outlined m3-btn-sm" id="daylight-toggle-btn">${store.db.ui.theme_mode === 'daylight' ? 'Exit Daylight Mode' : 'Daylight High-Contrast'}</button>
        ${state.active_innings_no === 1 ? '<button class="m3-btn m3-btn-tonal m3-btn-sm" id="start-inn2-btn">Start 2nd Innings</button>' : ''}
        <a class="m3-btn m3-btn-outlined m3-btn-sm" target="_blank" href="./obs.html?mode=ticker&match=${esc(match.id)}">Open OBS Ticker</a>
      </div>
    </div>

    <div class="command-center-grid">
      <!-- LEFT COLUMN: Thumb-Zone Expressive Keypad & Player Selectors -->
      <div class="m3-card" style="display:flex; flex-direction:column; gap:12px;">
        <div class="flex-between">
          <div>
            <span class="badge" style="background:${esc(batTeam.primary_color)};color:#fff;">${esc(batTeam.short_code)} INN ${state.active_innings_no}</span>
            <div class="score-hero-digits tabular mt-8">${curr.runs}/${curr.wickets} <span style="font-size:1.1rem;font-weight:700;" class="muted">(${curr.overs_str}/${curr.max_overs})</span></div>
          </div>
          <div style="text-align:right; font-size:0.82rem;" class="tabular">
            <div>CRR: <strong>${curr.crr}</strong></div>
            <div>${curr.rrr ? `RRR: <strong>${curr.rrr}</strong>` : `Proj: <strong>${curr.projected_score}</strong>`}</div>
          </div>
        </div>
        <div class="muted" style="font-size:0.84rem; font-weight:700;">${esc(state.equation)}</div>

        <div class="ball-strip">
          <span class="muted" style="font-size:0.75rem; font-weight:700;">THIS OVER:</span>
          ${curr.this_over.map((b) => `<span class="ball-pill ${b.is_wicket ? 'wicket' : b.is_six ? 'six' : b.is_four ? 'four' : b.extras_type ? 'extra' : ''}">${esc(b.badge)}</span>`).join('') || '<span class="muted" style="font-size:0.78rem;">New over</span>'}
        </div>

        <div class="field-grid" style="grid-template-columns:1fr 1fr;">
          <div class="m3-field">
            <label>Striker *</label>
            <select class="m3-select" id="sel-striker">${availableBatters.map((p) => `<option value="${esc(p.id)}" ${p.id === selectedStrikerId ? 'selected' : ''}>${esc(p.full_name)}</option>`).join('')}</select>
          </div>
          <div class="m3-field">
            <label>Non-Striker</label>
            <select class="m3-select" id="sel-nonstriker">${availableBatters.map((p) => `<option value="${esc(p.id)}" ${p.id === selectedNonStrikerId ? 'selected' : ''}>${esc(p.full_name)}</option>`).join('')}</select>
          </div>
        </div>
        <div class="m3-field">
          <label>Current Bowler (${esc(bowlTeam.short_code)})</label>
          <select class="m3-select" id="sel-bowler">${bowlSquad.map((p) => `<option value="${esc(p.id)}" ${p.id === selectedBowlerId ? 'selected' : ''}>${esc(p.full_name)}</option>`).join('')}</select>
        </div>

        <!-- Extras Connected Segmented Bar -->
        <div class="flex-between">
          <div class="m3-segmented">
            ${['WD','NB','B','LB'].map((ex) => `<button class="m3-seg-btn ${activeExtraMode === ex ? 'active' : ''}" data-extra-mode="${ex}">${ex}</button>`).join('')}
          </div>
          <button class="m3-btn m3-btn-outlined m3-btn-sm" id="swap-strike-btn">Swap Strike</button>
        </div>

        <!-- Tactile Thumb-Zone Run Keys -->
        <div class="scorer-keypad">
          <button class="run-btn" data-run="0">0<small>Dot</small></button>
          <button class="run-btn" data-run="1">1<small>Single</small></button>
          <button class="run-btn" data-run="2">2<small>Double</small></button>
          <button class="run-btn" data-run="3">3<small>Three</small></button>
          <button class="run-btn four" data-run="4">4<small>Four</small></button>
          <button class="run-btn six" data-run="6">6<small>Six</small></button>
        </div>
        <div class="grid-2" style="gap:10px;">
          <button class="run-btn wicket" style="min-height:54px;font-size:1.1rem;" id="wicket-modal-btn">WICKET (W)</button>
          <button class="run-btn" style="min-height:54px;font-size:1.1rem;" id="undo-ball-btn">UNDO BALL (U)</button>
        </div>
        <div class="muted" style="font-size:0.74rem; text-align:center;">Desktop Keys: <strong>0-6</strong> Runs • <strong>W</strong> Wicket • <strong>U</strong> Undo</div>
      </div>

      <!-- CENTER COLUMN: Live Scorecard, Phase Splits & Manhattan/Worm SVG Charts -->
      <div style="display:flex; flex-direction:column; gap:14px;">
        <div class="m3-card">
          <div class="section-head">
            <h3>Live Crease &amp; Scorecard</h3>
            <span class="badge tabular">P'ship: ${curr.current_partnership.runs} (${curr.current_partnership.balls})</span>
          </div>
          <div class="table-wrap">
            <table class="m3-table tabular">
              <thead><tr><th>Batter</th><th>Status</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
              <tbody>
                ${curr.batting_order.map((pid) => {
                  const b = curr.batters[pid];
                  const isStr = pid === selectedStrikerId && !b.out;
                  return `<tr><td><strong>${esc(playersById[pid]?.full_name || pid)}${isStr ? ' *' : ''}</strong></td><td class="muted">${esc(b.dismissal_text)}</td><td><strong>${b.runs}</strong></td><td>${b.balls}</td><td>${b.fours}</td><td>${b.sixes}</td><td>${b.strike_rate}</td></tr>`;
                }).join('') || '<tr><td colspan="7" class="muted">No balls recorded yet.</td></tr>'}
              </tbody>
            </table>
          </div>
          <div class="table-wrap mt-12">
            <table class="m3-table tabular">
              <thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
              <tbody>
                ${curr.bowling_order.map((pid) => {
                  const bw = curr.bowlers[pid];
                  return `<tr><td><strong>${esc(playersById[pid]?.full_name || pid)}</strong></td><td>${bw.overs_str}</td><td>${bw.maidens}</td><td>${bw.runs}</td><td><strong>${bw.wickets}</strong></td><td>${bw.economy}</td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="m3-card">
          <h3>Manhattan Chart &amp; Phase Splits</h3>
          <div class="stat-kpi-grid mt-8">
            <div class="stat-kpi"><div class="label">Powerplay</div><div class="val tabular" style="font-size:1.05rem;">${curr.phases.powerplay.runs}/${curr.phases.powerplay.wickets}</div></div>
            <div class="stat-kpi"><div class="label">Middle Overs</div><div class="val tabular" style="font-size:1.05rem;">${curr.phases.middle.runs}/${curr.phases.middle.wickets}</div></div>
            <div class="stat-kpi"><div class="label">Death Overs</div><div class="val tabular" style="font-size:1.05rem;">${curr.phases.death.runs}/${curr.phases.death.wickets}</div></div>
          </div>
          <div class="mt-12">${renderManhattanSvg(curr.manhattan, batTeam.primary_color)}</div>
        </div>
      </div>

      <!-- RIGHT COLUMN: OBS Director Bar & Ball-by-Ball Commentary -->
      <div style="display:flex; flex-direction:column; gap:14px;">
        <div class="m3-card">
          <h3>OBS Broadcaster Director Bar</h3>
          <p class="muted" style="font-size:0.78rem; margin:4px 0 10px;">Remotely animate transparent 1080p OBS Browser Sources without touching OBS scenes.</p>
          <div class="flex-row">
            <button class="m3-btn m3-btn-sm ${overlay.show_ticker ? 'm3-btn-filled' : 'm3-btn-outlined'}" id="obs-toggle-ticker">${overlay.show_ticker ? 'Ticker: ON' : 'Ticker: HIDDEN'}</button>
            <button class="m3-btn m3-btn-sm ${overlay.active_card === 'none' ? 'm3-btn-tonal' : 'm3-btn-outlined'}" data-obs-card="none">Clear Card</button>
            <button class="m3-btn m3-btn-sm ${overlay.active_card === 'vs' ? 'm3-btn-filled' : 'm3-btn-outlined'}" data-obs-card="vs">Match VS</button>
            <button class="m3-btn m3-btn-sm ${overlay.active_card === 'scorecard' ? 'm3-btn-filled' : 'm3-btn-outlined'}" data-obs-card="scorecard">Scorecard</button>
            <button class="m3-btn m3-btn-sm ${overlay.active_card === 'points' ? 'm3-btn-filled' : 'm3-btn-outlined'}" data-obs-card="points">Points Table</button>
          </div>
          <div class="m3-field mt-12">
            <label>Live Custom Lower-Third Ticker Note</label>
            <div class="flex-row">
              <input class="m3-input" id="obs-banner-input" value="${esc(overlay.custom_banner || '')}" placeholder="e.g. Drinks Break • Final at 4 PM" />
              <button class="m3-btn m3-btn-tonal m3-btn-sm" id="obs-banner-save">Push</button>
            </div>
          </div>
        </div>

        <div class="m3-card">
          <h3>Ball-by-Ball Commentary</h3>
          <div style="display:flex; flex-direction:column; gap:8px; max-height:360px; overflow-y:auto; margin-top:10px;">
            ${state.commentary.map((c) => `
              <div class="m3-card-low" style="padding:10px 12px;">
                <div class="flex-between">
                  <span class="badge tabular">Inn ${c.innings_no} • ${esc(c.over_label)}</span>
                  <span class="ball-pill ${c.is_wicket ? 'wicket' : c.is_six ? 'six' : c.is_four ? 'four' : c.extras_type ? 'extra' : ''}" style="height:26px;min-width:26px;font-size:0.72rem;">${esc(c.badge)}</span>
                </div>
                <div style="font-size:0.84rem; margin-top:6px;">${esc(c.text)}</div>
              </div>
            `).join('') || '<p class="muted">Deliveries will appear here live.</p>'}
          </div>
        </div>
      </div>
    </div>
  `;

  // Wire listeners
  container.querySelector('#scorer-match-select').addEventListener('change', (e) => {
    store.db.ui.active_match_id = e.target.value;
    selectedStrikerId = null; selectedNonStrikerId = null; selectedBowlerId = null;
    store.commit();
  });
  container.querySelector('#sel-striker').addEventListener('change', (e) => { selectedStrikerId = e.target.value; });
  container.querySelector('#sel-nonstriker').addEventListener('change', (e) => { selectedNonStrikerId = e.target.value; });
  container.querySelector('#sel-bowler').addEventListener('change', (e) => { selectedBowlerId = e.target.value; });
  container.querySelector('#swap-strike-btn').addEventListener('click', () => {
    [selectedStrikerId, selectedNonStrikerId] = [selectedNonStrikerId, selectedStrikerId];
    renderScorerView(container);
  });
  container.querySelector('#daylight-toggle-btn').addEventListener('click', () => {
    store.setThemeMode(store.db.ui.theme_mode === 'daylight' ? 'dark' : 'daylight');
  });
  const inn2Btn = container.querySelector('#start-inn2-btn');
  if (inn2Btn) inn2Btn.addEventListener('click', () => {
    selectedStrikerId = null; selectedNonStrikerId = null; selectedBowlerId = null;
    store.startSecondInnings(match.id);
    showToast('2nd Innings started!');
  });

  container.querySelectorAll('[data-extra-mode]').forEach((b) => {
    b.addEventListener('click', () => {
      activeExtraMode = activeExtraMode === b.dataset.extraMode ? null : b.dataset.extraMode;
      renderScorerView(container);
    });
  });
  container.querySelectorAll('[data-run]').forEach((b) => {
    b.addEventListener('click', () => deliver(Number(b.dataset.run)));
  });
  container.querySelector('#undo-ball-btn').addEventListener('click', () => {
    if (store.undoLastBall(match.id)) showToast('Last delivery undone — scorecard recomputed.');
  });

  const openWicketModal = () => {
    const incomingOptions = availableBatters.filter((p) => p.id !== selectedStrikerId && p.id !== selectedNonStrikerId);
    openModal('Record Dismissal', `
      <form id="wicket-form" style="display:flex; flex-direction:column; gap:12px;">
        <div class="m3-field">
          <label>Dismissal Type</label>
          <select class="m3-select" name="kind">
            <option value="caught">Caught</option><option value="bowled">Bowled</option><option value="lbw">LBW</option>
            <option value="run_out">Run Out</option><option value="stumped">Stumped</option><option value="hit_wicket">Hit Wicket</option><option value="retired_hurt">Retired Hurt</option>
          </select>
        </div>
        <div class="m3-field">
          <label>Who is Out?</label>
          <select class="m3-select" name="out_player_id">
            <option value="${esc(selectedStrikerId)}">Striker: ${esc(playersById[selectedStrikerId]?.full_name)}</option>
            <option value="${esc(selectedNonStrikerId)}">Non-Striker: ${esc(playersById[selectedNonStrikerId]?.full_name)}</option>
          </select>
        </div>
        <div class="m3-field">
          <label>Fielder (for Caught / Stumped / Run Out)</label>
          <select class="m3-select" name="fielder_id">
            <option value="">None / Bowler</option>
            ${bowlSquad.map((p) => `<option value="${esc(p.id)}">${esc(p.full_name)}</option>`).join('')}
          </select>
        </div>
        <div class="m3-field">
          <label>Runs Completed on Delivery</label>
          <input class="m3-input tabular" type="number" name="runs" min="0" max="4" value="0" />
        </div>
        <div class="m3-field">
          <label>Incoming Batter</label>
          <select class="m3-select" name="new_batter_id">
            ${incomingOptions.map((p) => `<option value="${esc(p.id)}">${esc(p.full_name)}</option>`).join('') || '<option value="">None (All Out)</option>'}
          </select>
        </div>
        <button class="m3-btn m3-btn-danger" type="submit">Confirm Wicket</button>
      </form>
    `, (body, close) => {
      body.querySelector('#wicket-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await deliver(Number(fd.get('runs')) || 0, {
          kind: fd.get('kind'),
          out_player_id: fd.get('out_player_id'),
          fielder_id: fd.get('fielder_id') || null,
          new_batter_id: fd.get('new_batter_id') || null,
        });
        close();
      });
    });
  };
  container.querySelector('#wicket-modal-btn').addEventListener('click', openWicketModal);

  // OBS Director Bar controls
  container.querySelector('#obs-toggle-ticker').addEventListener('click', () => {
    store.updateOverlay(match.id, { show_ticker: !overlay.show_ticker });
  });
  container.querySelectorAll('[data-obs-card]').forEach((b) => {
    b.addEventListener('click', () => {
      store.updateOverlay(match.id, { active_card: b.dataset.obsCard });
      showToast(`OBS Card -> ${b.dataset.obsCard.toUpperCase()}`);
    });
  });
  container.querySelector('#obs-banner-save').addEventListener('click', () => {
    store.updateOverlay(match.id, { custom_banner: container.querySelector('#obs-banner-input').value.trim() });
    showToast('OBS Custom Banner pushed live!');
  });

  // Desktop keyboard shortcuts (0-6, W, U)
  if (!keyListenerBound) {
    keyListenerBound = true;
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (!document.querySelector('#scorer-match-select')) return;
      if (['0', '1', '2', '3', '4', '6'].includes(e.key)) {
        document.querySelector(`[data-run="${e.key}"]`)?.click();
      } else if (e.key.toLowerCase() === 'u') {
        document.querySelector('#undo-ball-btn')?.click();
      } else if (e.key.toLowerCase() === 'w') {
        document.querySelector('#wicket-modal-btn')?.click();
      }
    });
  }
}

function renderManhattanSvg(manhattan = [], accent = '#0B57D0') {
  if (!manhattan.length) return '<p class="muted" style="font-size:0.82rem;">Chart populates as overs are bowled.</p>';
  const maxRuns = Math.max(12, ...manhattan.map((m) => m.runs));
  const barW = Math.min(44, Math.floor(340 / Math.max(1, manhattan.length)) - 6);
  const svgW = Math.max(320, manhattan.length * (barW + 10) + 30);
  return `
    <svg viewBox="0 0 ${svgW} 140" style="width:100%; height:140px; display:block;">
      ${manhattan.map((m, i) => {
        const h = Math.max(6, Math.round((m.runs / maxRuns) * 95));
        const x = 16 + i * (barW + 10);
        const y = 112 - h;
        return `
          <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="${esc(accent)}" opacity="${m.in_progress ? 0.65 : 0.95}" />
          <text x="${x + barW / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${m.runs}</text>
          ${m.wickets > 0 ? `<circle cx="${x + barW / 2}" cy="${y + 10}" r="5" fill="#EF4444" />` : ''}
          <text x="${x + barW / 2}" y="130" text-anchor="middle" font-size="11" fill="var(--md-on-surface-variant)">Ov ${m.over}</text>
        `;
      }).join('')}
    </svg>
  `;
}
