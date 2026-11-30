import { store } from '../data/store.js';
import { computePointsTable, computeTournamentStats } from '../engine/statsEngine.js';
import { esc, fmtNum } from '../utils/dom.js';

export function renderHubView(container, navigate) {
  const t = store.getActiveTournament();
  const teams = store.getTeams();
  const players = store.getPlayers();
  const matches = store.getMatches();
  const playersById = Object.fromEntries(players.map((p) => [p.id, p]));
  const teamsById = Object.fromEntries(teams.map((tm) => [tm.id, tm]));

  const pointsTable = computePointsTable(teams, matches, store.db.ballsByMatch, playersById, t.rules_json);
  const stats = computeTournamentStats(players, teams, matches, store.db.ballsByMatch, t.rules_json);
  const liveMatches = matches.filter((m) => m.status === 'live');
  const pendingRegs = players.filter((p) => p.reg_status === 'pending').length;
  const approvedCount = players.filter((p) => p.reg_status === 'approved').length;

  const orangeLeader = stats.orangeCap[0];
  const purpleLeader = stats.purpleCap[0];
  const mvpLeader = stats.mvp[0];

  container.innerHTML = `
    <div class="m3-card" style="background: linear-gradient(135deg, var(--md-primary-container), var(--md-surface-container));">
      <div class="flex-between">
        <div>
          <div class="flex-row">
            <span class="badge badge-live">${esc(t.status)}</span>
            <span class="badge">${esc(t.season)}</span>
            <span class="badge">${esc(t.rules_json.overs_per_innings)} Overs</span>
          </div>
          <h2 style="font-size: clamp(1.4rem, 3vw, 2rem); margin-top: 10px;">${esc(t.name)}</h2>
          <p class="muted" style="margin: 6px 0 0;">${esc(t.location)} • Tenant Slug: <strong class="tabular">/t/${esc(t.slug)}</strong></p>
        </div>
        <div class="flex-row">
          <button class="m3-btn m3-btn-filled" data-nav="scorer">Open Live Scorer</button>
          <button class="m3-btn m3-btn-tonal" data-nav="auction">Launch Auction</button>
          <button class="m3-btn m3-btn-outlined" data-nav="register">Player Registration (${pendingRegs} pending)</button>
        </div>
      </div>

      <div class="stat-kpi-grid mt-16">
        <div class="stat-kpi"><div class="label">Franchises</div><div class="val tabular">${teams.length}</div></div>
        <div class="stat-kpi"><div class="label">Approved Players</div><div class="val tabular">${approvedCount}</div></div>
        <div class="stat-kpi"><div class="label">Matches</div><div class="val tabular">${matches.length} (${liveMatches.length} Live)</div></div>
        <div class="stat-kpi"><div class="label">Orange Cap</div><div class="val" style="font-size:1.05rem;">${orangeLeader ? `${esc(orangeLeader.full_name)} (${orangeLeader.runs})` : 'TBD'}</div></div>
        <div class="stat-kpi"><div class="label">Purple Cap</div><div class="val" style="font-size:1.05rem;">${purpleLeader ? `${esc(purpleLeader.full_name)} (${purpleLeader.wickets}w)` : 'TBD'}</div></div>
        <div class="stat-kpi"><div class="label">MVP Leader</div><div class="val" style="font-size:1.05rem;">${mvpLeader ? `${esc(mvpLeader.full_name)} (${mvpLeader.mvp_points})` : 'TBD'}</div></div>
      </div>
    </div>

    <div class="grid-2">
      <div class="m3-card">
        <div class="section-head">
          <h3>Live & Recent Matches</h3>
          <button class="m3-btn m3-btn-outlined m3-btn-sm" data-nav="fixtures">All Fixtures</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${matches.map((m) => {
            const st = store.getMatchComputed(m.id);
            const tA = teamsById[m.team_a_id] || { name: 'Team A', short_code: 'TA', primary_color: '#0B57D0' };
            const tB = teamsById[m.team_b_id] || { name: 'Team B', short_code: 'TB', primary_color: '#D93025' };
            const i1 = st?.innings[0], i2 = st?.innings[1];
            return `
              <div class="m3-card-low">
                <div class="flex-between">
                  <span class="badge ${m.status === 'live' ? 'badge-live' : ''}">Match #${m.match_no} • ${esc(m.stage)}</span>
                  <span class="muted" style="font-size:0.78rem;">${esc(m.venue)}</span>
                </div>
                <div class="flex-between mt-8">
                  <strong style="color:${esc(tA.primary_color)}">${esc(tA.name)}</strong>
                  <span class="tabular" style="font-weight:800;">${i1 && i1.batting_team_id === tA.id ? `${i1.runs}/${i1.wickets} (${i1.overs_str})` : (i2 && i2.batting_team_id === tA.id && i2.ball_count_total ? `${i2.runs}/${i2.wickets} (${i2.overs_str})` : '-')}</span>
                </div>
                <div class="flex-between mt-8">
                  <strong style="color:${esc(tB.primary_color)}">${esc(tB.name)}</strong>
                  <span class="tabular" style="font-weight:800;">${i1 && i1.batting_team_id === tB.id ? `${i1.runs}/${i1.wickets} (${i1.overs_str})` : (i2 && i2.batting_team_id === tB.id && i2.ball_count_total ? `${i2.runs}/${i2.wickets} (${i2.overs_str})` : '-')}</span>
                </div>
                <div class="flex-between mt-12">
                  <span class="muted" style="font-size:0.82rem;">${esc(m.result_summary || st?.equation || 'Scheduled')}</span>
                  <button class="m3-btn m3-btn-tonal m3-btn-sm" data-open-match="${esc(m.id)}">${m.status === 'live' ? 'Score Live' : 'Open Match'}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="m3-card">
        <div class="section-head">
          <h3>ICC Points Table (Auto NRR)</h3>
          <button class="m3-btn m3-btn-outlined m3-btn-sm" data-nav="stats">Full Stats</button>
        </div>
        <div class="table-wrap">
          <table class="m3-table tabular">
            <thead>
              <tr><th>#</th><th>Team</th><th>Grp</th><th>P</th><th>W</th><th>L</th><th>Pts</th><th>NRR</th></tr>
            </thead>
            <tbody>
              ${pointsTable.map((r, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${esc(r.primary_color)};margin-right:6px;"></span><strong>${esc(r.short_code)}</strong> <span class="muted">${esc(r.team_name)}</span></td>
                  <td><span class="badge">${esc(r.group_name)}</span></td>
                  <td>${r.played}</td>
                  <td>${r.won}</td>
                  <td>${r.lost}</td>
                  <td><strong>${r.points}</strong></td>
                  <td style="color:${r.nrr >= 0 ? 'var(--sport-live)' : 'var(--sport-wicket)'};font-weight:700;">${esc(r.nrr_str)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="m3-card">
      <div class="section-head">
        <h3>Franchise Rosters & Auction Purse Summary</h3>
      </div>
      <div class="grid-3">
        ${teams.map((tm) => {
          const rem = tm.purse_total - tm.purse_spent;
          const pct = Math.min(100, Math.round((tm.purse_spent / Math.max(1, tm.purse_total)) * 100));
          return `
            <div class="m3-card-low">
              <div class="flex-between">
                <div>
                  <strong style="font-size:1rem;">${esc(tm.name)}</strong>
                  <div class="muted" style="font-size:0.78rem;">Owner: ${esc(tm.owner_name || 'TBA')}</div>
                </div>
                <span class="badge" style="background:${esc(tm.primary_color)};color:#fff;">${esc(tm.short_code)}</span>
              </div>
              <div class="flex-between mt-12" style="font-size:0.82rem;">
                <span>Squad: <strong class="tabular">${tm.squad_count}/${t.rules_json.max_squad_size}</strong></span>
                <span>Left: <strong class="tabular">${fmtNum(rem)} pts</strong></span>
              </div>
              <div class="purse-bar-track mt-8">
                <div class="purse-bar-fill" style="width:${pct}%;background:${esc(tm.primary_color)};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });
  container.querySelectorAll('[data-open-match]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.db.ui.active_match_id = btn.dataset.openMatch;
      store.commit();
      navigate('scorer');
    });
  });
}
