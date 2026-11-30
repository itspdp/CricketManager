import { computeMatchState, formatOvers, oversToDecimal } from './cricketEngine.js';

export const DEFAULT_MVP_WEIGHTS = {
  run: 1, four: 1, six: 2, thirty_bonus: 5, fifty_bonus: 12, hundred_bonus: 25,
  wicket: 20, maiden: 8, three_wkt_bonus: 10, five_wkt_bonus: 20,
  catch_dismissal: 8, stumping: 10, run_out: 10, dot_ball_bowled: 0.5,
};

export function calculateMvpPoints(bat = {}, bowl = {}, field = {}, weights = DEFAULT_MVP_WEIGHTS) {
  let pts = 0;
  const r = bat.runs || 0;
  pts += r * weights.run + (bat.fours || 0) * weights.four + (bat.sixes || 0) * weights.six;
  if (r >= 100) pts += weights.hundred_bonus;
  else if (r >= 50) pts += weights.fifty_bonus;
  else if (r >= 30) pts += weights.thirty_bonus;

  const w = bowl.wickets || 0;
  pts += w * weights.wicket + (bowl.maidens || 0) * weights.maiden + (bowl.dots || 0) * weights.dot_ball_bowled;
  if (w >= 5) pts += weights.five_wkt_bonus;
  else if (w >= 3) pts += weights.three_wkt_bonus;

  pts += (field.catches || 0) * weights.catch_dismissal + (field.stumpings || 0) * weights.stumping + (field.run_outs || 0) * weights.run_out;
  return Number(pts.toFixed(2));
}

export function computePointsTable(teams = [], matches = [], ballsByMatch = {}, playersById = {}, rules = {}) {
  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]));
  const bpo = Number(rules.balls_per_over) || 6;
  const ptsWin = Number(rules.points_win ?? 2), ptsTie = Number(rules.points_tie ?? 1), ptsNr = Number(rules.points_nr ?? 1);

  const table = {};
  for (const t of teams) {
    table[t.id] = { team_id: t.id, team_name: t.name, short_code: t.short_code, primary_color: t.primary_color, group_name: t.group_name || 'League', played: 0, won: 0, lost: 0, tied: 0, nr: 0, points: 0, runs_for: 0, overs_for: 0, runs_against: 0, overs_against: 0, nrr: 0, form: [] };
  }

  for (const m of matches) {
    if (m.status !== 'completed' && m.status !== 'abandoned') continue;
    if (m.stage && m.stage !== 'League') continue;
    const rowA = table[m.team_a_id], rowB = table[m.team_b_id];
    if (!rowA || !rowB) continue;
    rowA.played += 1; rowB.played += 1;
    if (m.status === 'abandoned') { rowA.nr += 1; rowB.nr += 1; rowA.points += ptsNr; rowB.points += ptsNr; rowA.form.push('NR'); rowB.form.push('NR'); continue; }

    const state = computeMatchState(m, ballsByMatch[m.id] || [], playersById, teamsById, rules);
    const [inn1, inn2] = state.innings;
    const winnerId = m.winner_team_id || state.winner_team_id;
    if (!winnerId) { rowA.tied += 1; rowB.tied += 1; rowA.points += ptsTie; rowB.points += ptsTie; rowA.form.push('T'); rowB.form.push('T'); }
    else if (winnerId === m.team_a_id) { rowA.won += 1; rowA.points += ptsWin; rowA.form.push('W'); rowB.lost += 1; rowB.form.push('L'); }
    else { rowB.won += 1; rowB.points += ptsWin; rowB.form.push('W'); rowA.lost += 1; rowA.form.push('L'); }

    for (const batInn of [inn1, inn2]) {
      const batRow = table[batInn.batting_team_id], bowlRow = table[batInn.bowling_team_id];
      if (!batRow || !bowlRow) continue;
      const effectiveOvers = batInn.all_out ? batInn.max_overs : oversToDecimal(batInn.legal_balls, bpo);
      batRow.runs_for += batInn.runs; batRow.overs_for += effectiveOvers;
      bowlRow.runs_against += batInn.runs; bowlRow.overs_against += effectiveOvers;
    }
  }

  return Object.values(table).map((r) => {
    const rateFor = r.overs_for > 0 ? r.runs_for / r.overs_for : 0;
    const rateAgainst = r.overs_against > 0 ? r.runs_against / r.overs_against : 0;
    const nrr = Number((rateFor - rateAgainst).toFixed(3));
    return { ...r, nrr, nrr_str: (nrr >= 0 ? '+' : '') + nrr.toFixed(3), form: r.form.slice(-5) };
  }).sort((a, b) => b.points - a.points || b.nrr - a.nrr || b.won - a.won);
}

export function computeTournamentStats(players = [], teams = [], matches = [], ballsByMatch = {}, rules = {}) {
  const playersById = Object.fromEntries(players.map((p) => [p.id, p]));
  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]));
  const bpo = Number(rules.balls_per_over) || 6;

  const statsMap = {};
  for (const p of players) {
    statsMap[p.id] = {
      profile_id: p.id, public_code: p.public_code, full_name: p.full_name, avatar_url: p.avatar_url || '',
      primary_role: p.primary_role, batting_style: p.batting_style, bowling_style: p.bowling_style, city: p.city || '',
      team_id: p.team_id || null, team_code: teamsById[p.team_id]?.short_code || 'POOL', team_color: teamsById[p.team_id]?.primary_color || '#64748B',
      matches: 0, bat_innings: 0, not_outs: 0, runs: 0, balls: 0, high_score: 0, high_score_not_out: false,
      fours: 0, sixes: 0, thirties: 0, fifties: 0, hundreds: 0, bat_dots: 0,
      bowl_innings: 0, bowl_balls: 0, bowl_runs: 0, wickets: 0, maidens: 0, bowl_dots: 0,
      three_wkt: 0, five_wkt: 0, best_bowl_wkts: 0, best_bowl_runs: 999,
      catches: 0, stumpings: 0, run_outs: 0, mvp_points: 0, match_log: [],
    };
  }

  for (const m of matches) {
    if (m.status === 'scheduled' || m.status === 'abandoned') continue;
    const balls = ballsByMatch[m.id] || [];
    if (!balls.length) continue;

    const state = computeMatchState(m, balls, playersById, teamsById, rules);
    const participants = new Set([...(m.playing_xi_json?.team_a || []), ...(m.playing_xi_json?.team_b || [])]);
    const fieldingByPlayer = {};
    for (const b of balls) {
      if (b.is_undone || !b.wicket_json || !b.wicket_json.fielder_id) continue;
      const fid = b.wicket_json.fielder_id;
      if (!fieldingByPlayer[fid]) fieldingByPlayer[fid] = { catches: 0, stumpings: 0, run_outs: 0 };
      if (b.wicket_json.kind === 'caught') fieldingByPlayer[fid].catches += 1;
      if (b.wicket_json.kind === 'stumped') fieldingByPlayer[fid].stumpings += 1;
      if (b.wicket_json.kind === 'run_out') fieldingByPlayer[fid].run_outs += 1;
    }

    const matchBat = {}, matchBowl = {};
    for (const inn of state.innings) {
      for (const [pid, bStat] of Object.entries(inn.batters)) { participants.add(pid); matchBat[pid] = bStat; }
      for (const [pid, bwStat] of Object.entries(inn.bowlers)) { participants.add(pid); matchBowl[pid] = bwStat; }
    }

    for (const pid of participants) {
      const s = statsMap[pid];
      if (!s) continue;
      s.matches += 1;
      const bat = matchBat[pid], bowl = matchBowl[pid], field = fieldingByPlayer[pid] || { catches: 0, stumpings: 0, run_outs: 0 };
      if (bat) {
        s.bat_innings += 1; if (!bat.out) s.not_outs += 1;
        s.runs += bat.runs; s.balls += bat.balls; s.fours += bat.fours; s.sixes += bat.sixes; s.bat_dots += bat.dots;
        if (bat.runs >= 100) s.hundreds += 1; else if (bat.runs >= 50) s.fifties += 1; else if (bat.runs >= 30) s.thirties += 1;
        if (bat.runs > s.high_score || (bat.runs === s.high_score && !bat.out)) { s.high_score = bat.runs; s.high_score_not_out = !bat.out; }
      }
      if (bowl && bowl.legal_balls > 0) {
        s.bowl_innings += 1; s.bowl_balls += bowl.legal_balls; s.bowl_runs += bowl.runs; s.wickets += bowl.wickets; s.maidens += bowl.maidens; s.bowl_dots += bowl.dots;
        if (bowl.wickets >= 5) s.five_wkt += 1; else if (bowl.wickets >= 3) s.three_wkt += 1;
        if (bowl.wickets > s.best_bowl_wkts || (bowl.wickets === s.best_bowl_wkts && bowl.runs < s.best_bowl_runs)) { s.best_bowl_wkts = bowl.wickets; s.best_bowl_runs = bowl.runs; }
      }
      s.catches += field.catches; s.stumpings += field.stumpings; s.run_outs += field.run_outs;
      const mvp = calculateMvpPoints(bat, bowl, field);
      s.mvp_points = Number((s.mvp_points + mvp).toFixed(2));
      s.match_log.push({
        match_id: m.id, match_no: m.match_no, stage: m.stage,
        vs: s.team_id === m.team_a_id ? (teamsById[m.team_b_id]?.short_code || 'OPP') : (teamsById[m.team_a_id]?.short_code || 'OPP'),
        bat_str: bat ? `${bat.runs}${bat.out ? '' : '*'} (${bat.balls})` : 'DNB',
        bowl_str: bowl ? `${bowl.wickets}/${bowl.runs} (${bowl.overs_str})` : '-',
        mvp,
      });
    }
  }

  const all = Object.values(statsMap).map((s) => {
    const dismissals = s.bat_innings - s.not_outs;
    return {
      ...s,
      bat_avg: dismissals > 0 ? (s.runs / dismissals).toFixed(2) : (s.runs > 0 ? s.runs.toFixed(2) : '0.00'),
      bat_sr: s.balls > 0 ? ((s.runs * 100) / s.balls).toFixed(1) : '0.0',
      high_score_str: s.bat_innings > 0 ? `${s.high_score}${s.high_score_not_out ? '*' : ''}` : '-',
      overs_bowled: formatOvers(s.bowl_balls, bpo),
      bowl_econ: s.bowl_balls > 0 ? ((s.bowl_runs * bpo) / s.bowl_balls).toFixed(2) : '0.00',
      bowl_avg: s.wickets > 0 ? (s.bowl_runs / s.wickets).toFixed(2) : '-',
      bowl_sr: s.wickets > 0 ? (s.bowl_balls / s.wickets).toFixed(1) : '-',
      best_bowling_str: s.bowl_innings > 0 ? `${s.best_bowl_wkts}/${s.best_bowl_runs}` : '-',
      dot_pct: s.balls > 0 ? ((s.bat_dots * 100) / s.balls).toFixed(1) : '0.0',
    };
  });

  return {
    byPlayerId: Object.fromEntries(all.map((p) => [p.profile_id, p])),
    orangeCap: [...all].filter((p) => p.runs > 0).sort((a, b) => b.runs - a.runs || Number(b.bat_sr) - Number(a.bat_sr)),
    purpleCap: [...all].filter((p) => p.wickets > 0).sort((a, b) => b.wickets - a.wickets || Number(a.bowl_econ) - Number(b.bowl_econ)),
    mvp: [...all].filter((p) => p.mvp_points > 0).sort((a, b) => b.mvp_points - a.mvp_points),
    mostSixes: [...all].filter((p) => p.sixes > 0).sort((a, b) => b.sixes - a.sixes || b.runs - a.runs),
    bestEconomy: [...all].filter((p) => p.bowl_balls >= bpo).sort((a, b) => Number(a.bowl_econ) - Number(b.bowl_econ)),
    highestSr: [...all].filter((p) => p.balls >= 10).sort((a, b) => Number(b.bat_sr) - Number(a.bat_sr)),
    bestFielders: [...all].filter((p) => (p.catches + p.stumpings + p.run_outs) > 0).sort((a, b) => (b.catches + b.stumpings + b.run_outs) - (a.catches + a.stumpings + a.run_outs)),
  };
}
