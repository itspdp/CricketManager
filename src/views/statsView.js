import { store } from '../data/store.js';
import { computeTournamentStats } from '../engine/statsEngine.js';
import { esc, openModal, initials } from '../utils/dom.js';

let activeBoard = 'mvp';

export function renderStatsView(container) {
  const t = store.getActiveTournament();
  const players = store.getPlayers();
  const teams = store.getTeams();
  const matches = store.getMatches();
  const stats = computeTournamentStats(players, teams, matches, store.db.ballsByMatch, t.rules_json);

  const boards = [
    { id: 'mvp', label: 'MVP Rankings' },
    { id: 'orange', label: 'Orange Cap (Runs)' },
    { id: 'purple', label: 'Purple Cap (Wkts)' },
    { id: 'sixes', label: 'Most Sixes' },
    { id: 'econ', label: 'Best Economy' },
  ];

  const rows = activeBoard === 'orange' ? stats.orangeCap
    : activeBoard === 'purple' ? stats.purpleCap
    : activeBoard === 'sixes' ? stats.mostSixes
    : activeBoard === 'econ' ? stats.bestEconomy
    : stats.mvp;

  container.innerHTML = `
    <div class="flex-between">
      <div>
        <h2>Player, Match &amp; Career Statistics</h2>
        <p class="muted" style="margin:4px 0 0;">Computed live from the immutable ball ledger. Click any player for their full career &amp; match log card.</p>
      </div>
      <div class="m3-segmented">
        ${boards.map((b) => `<button class="m3-seg-btn ${activeBoard === b.id ? 'active' : ''}" data-board="${b.id}">${b.label}</button>`).join('')}
      </div>
    </div>

    <div class="m3-card">
      <div class="table-wrap">
        <table class="m3-table tabular">
          <thead>
            <tr>
              <th>#</th><th>Player</th><th>Team</th><th>M</th><th>Runs</th><th>HS</th><th>SR</th><th>Wkts</th><th>Econ</th><th>MVP</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((p, idx) => `
              <tr style="cursor:pointer;" data-profile-id="${esc(p.profile_id)}">
                <td><strong>${idx + 1}</strong></td>
                <td><strong>${esc(p.full_name)}</strong> <span class="muted">${esc(p.primary_role)}</span></td>
                <td><span class="badge" style="background:${esc(p.team_color)};color:#fff;">${esc(p.team_code)}</span></td>
                <td>${p.matches}</td>
                <td><strong>${p.runs}</strong></td>
                <td>${esc(p.high_score_str)}</td>
                <td>${esc(p.bat_sr)}</td>
                <td><strong>${p.wickets}</strong></td>
                <td>${esc(p.bowl_econ)}</td>
                <td><strong style="color:var(--md-primary);">${p.mvp_points}</strong></td>
              </tr>
            `).join('') || '<tr><td colspan="10" class="muted">Score a match to populate statistics.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-board]').forEach((b) => {
    b.addEventListener('click', () => { activeBoard = b.dataset.board; renderStatsView(container); });
  });

  container.querySelectorAll('[data-profile-id]').forEach((row) => {
    row.addEventListener('click', () => {
      const p = stats.byPlayerId[row.dataset.profileId];
      if (!p) return;
      openModal(`${p.full_name} — Career & Tournament Profile`, `
        <div class="flex-row">
          <div class="avatar avatar-lg">${esc(initials(p.full_name))}</div>
          <div>
            <span class="badge" style="background:${esc(p.team_color)};color:#fff;">${esc(p.team_code)} • ${esc(p.public_code)}</span>
            <h3 class="mt-8">${esc(p.full_name)}</h3>
            <div class="muted" style="font-size:0.84rem;">${esc(p.primary_role)} • ${esc(p.batting_style)} • ${esc(p.bowling_style)}</div>
          </div>
        </div>
        <div class="stat-kpi-grid mt-16">
          <div class="stat-kpi"><div class="label">Runs / Avg</div><div class="val tabular" style="font-size:1.1rem;">${p.runs} / ${p.bat_avg}</div></div>
          <div class="stat-kpi"><div class="label">HS / SR</div><div class="val tabular" style="font-size:1.1rem;">${esc(p.high_score_str)} / ${p.bat_sr}</div></div>
          <div class="stat-kpi"><div class="label">4s / 6s</div><div class="val tabular" style="font-size:1.1rem;">${p.fours} / ${p.sixes}</div></div>
          <div class="stat-kpi"><div class="label">Wkts / Econ</div><div class="val tabular" style="font-size:1.1rem;">${p.wickets} / ${p.bowl_econ}</div></div>
          <div class="stat-kpi"><div class="label">Best Bowling</div><div class="val tabular" style="font-size:1.1rem;">${esc(p.best_bowling_str)}</div></div>
          <div class="stat-kpi"><div class="label">MVP Points</div><div class="val tabular" style="font-size:1.1rem;color:var(--md-primary);">${p.mvp_points}</div></div>
        </div>
        <h3 class="mt-16">Match-by-Match Log</h3>
        <div class="table-wrap mt-8">
          <table class="m3-table tabular">
            <thead><tr><th>Match</th><th>Vs</th><th>Batting</th><th>Bowling</th><th>MVP</th></tr></thead>
            <tbody>
              ${p.match_log.map((l) => `<tr><td>#${l.match_no} ${esc(l.stage)}</td><td>${esc(l.vs)}</td><td>${esc(l.bat_str)}</td><td>${esc(l.bowl_str)}</td><td>${l.mvp}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      `);
    });
  });
}
