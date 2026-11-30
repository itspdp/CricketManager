import { store } from '../data/store.js';
import { generateGroupFixtures, generateRoundRobin } from '../engine/fixtureEngine.js';
import { esc, openModal, showToast } from '../utils/dom.js';

export function renderFixturesView(container, navigate) {
  const t = store.getActiveTournament();
  const teams = store.getTeams();
  const matches = store.getMatches();
  const teamsById = Object.fromEntries(teams.map((tm) => [tm.id, tm]));

  container.innerHTML = `
    <div class="flex-between">
      <div>
        <h2>Fixtures &amp; Pre-Match Operations</h2>
        <p class="muted" style="margin:4px 0 0;">Automated Berger Round-Robin / Group scheduler, Toss setup, Playing XI &amp; Scoped Match Scorer PINs.</p>
      </div>
      <div class="flex-row">
        <button class="m3-btn m3-btn-tonal" id="gen-group-fixtures">Generate Group Stage</button>
        <button class="m3-btn m3-btn-outlined" id="gen-rr-fixtures">Generate Full Round-Robin</button>
      </div>
    </div>

    <div class="grid-2">
      ${matches.map((m) => {
        const tA = teamsById[m.team_a_id] || { name: 'Team A', short_code: 'TA', primary_color: '#0B57D0' };
        const tB = teamsById[m.team_b_id] || { name: 'Team B', short_code: 'TB', primary_color: '#D93025' };
        const tossWinner = teamsById[m.toss_json?.winner_team_id];
        return `
          <div class="m3-card">
            <div class="flex-between">
              <span class="badge ${m.status === 'live' ? 'badge-live' : ''}">Match #${m.match_no} • ${esc(m.stage)} (${esc(m.group_name)})</span>
              <span class="badge tabular">Scorer PIN: ${esc(m.scorer_pin || '1234')}</span>
            </div>
            <div class="flex-between mt-12" style="font-size:1.1rem; font-weight:800;">
              <span style="color:${esc(tA.primary_color)}">${esc(tA.name)}</span>
              <span class="muted">vs</span>
              <span style="color:${esc(tB.primary_color)}">${esc(tB.name)}</span>
            </div>
            <div class="muted mt-8" style="font-size:0.82rem;">
              Venue: ${esc(m.venue)} • ${tossWinner ? `Toss: ${esc(tossWinner.short_code)} chose to ${esc(m.toss_json.decision)}` : 'Toss not yet recorded'}
            </div>
            ${m.result_summary ? `<div class="mt-8" style="font-weight:700; color:var(--sport-live);">${esc(m.result_summary)}</div>` : ''}
            <div class="flex-row mt-12">
              <button class="m3-btn m3-btn-outlined m3-btn-sm" data-setup-match="${esc(m.id)}">Toss &amp; Setup</button>
              <button class="m3-btn m3-btn-filled m3-btn-sm" data-score-match="${esc(m.id)}">Open Scorer</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  container.querySelector('#gen-group-fixtures').addEventListener('click', () => {
    const startNo = matches.length ? Math.max(...matches.map((m) => m.match_no)) + 1 : 1;
    const created = generateGroupFixtures(teams, { startMatchNo: startNo, venue: t.location || 'Main Ground' });
    store.addMatches(created);
    showToast(`Generated ${created.length} Group Stage fixtures with unique Scorer PINs!`);
  });

  container.querySelector('#gen-rr-fixtures').addEventListener('click', () => {
    const startNo = matches.length ? Math.max(...matches.map((m) => m.match_no)) + 1 : 1;
    const created = generateRoundRobin(teams, { startMatchNo: startNo, venue: t.location || 'Main Ground' });
    store.addMatches(created);
    showToast(`Generated ${created.length} Round-Robin fixtures!`);
  });

  container.querySelectorAll('[data-score-match]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.db.ui.active_match_id = btn.dataset.scoreMatch;
      store.commit();
      navigate('scorer');
    });
  });

  container.querySelectorAll('[data-setup-match]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = matches.find((x) => x.id === btn.dataset.setupMatch);
      if (!m) return;
      const tA = teamsById[m.team_a_id], tB = teamsById[m.team_b_id];
      openModal(`Pre-Match Setup — Match #${m.match_no}`, `
        <form id="toss-form" style="display:flex; flex-direction:column; gap:12px;">
          <div class="m3-field">
            <label>Toss Winner</label>
            <select class="m3-select" name="winner">
              <option value="${esc(tA.id)}" ${m.toss_json?.winner_team_id === tA.id ? 'selected' : ''}>${esc(tA.name)}</option>
              <option value="${esc(tB.id)}" ${m.toss_json?.winner_team_id === tB.id ? 'selected' : ''}>${esc(tB.name)}</option>
            </select>
          </div>
          <div class="m3-field">
            <label>Decision</label>
            <select class="m3-select" name="decision">
              <option value="bat" ${m.toss_json?.decision === 'bat' ? 'selected' : ''}>Bat First</option>
              <option value="bowl" ${m.toss_json?.decision === 'bowl' ? 'selected' : ''}>Bowl First</option>
            </select>
          </div>
          <div class="m3-field">
            <label>Overs Per Innings Override</label>
            <input class="m3-input tabular" type="number" name="overs" min="1" max="50" value="${esc(m.rules_override_json?.overs_per_innings || t.rules_json.overs_per_innings)}" />
          </div>
          <button class="m3-btn m3-btn-filled" type="submit">Save Toss &amp; Start Match</button>
        </form>
      `, (body, close) => {
        body.querySelector('#toss-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          store.updateMatch(m.id, {
            toss_json: { winner_team_id: fd.get('winner'), decision: fd.get('decision') },
            rules_override_json: { ...m.rules_override_json, overs_per_innings: Number(fd.get('overs')) || t.rules_json.overs_per_innings },
            status: 'live',
          });
          showToast('Toss saved — Match is now LIVE!');
          close();
        });
      });
    });
  });
}
