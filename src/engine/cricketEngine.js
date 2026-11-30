/**
 * CricPulse OS — Pure Event-Sourced Deterministic Cricket Scoring Engine
 */
export function formatOvers(legalBalls, ballsPerOver = 6) {
  const bpo = Math.max(1, Number(ballsPerOver) || 6);
  const completed = Math.floor(legalBalls / bpo);
  const rem = legalBalls % bpo;
  return `${completed}.${rem}`;
}

export function oversToDecimal(legalBalls, ballsPerOver = 6) {
  const bpo = Math.max(1, Number(ballsPerOver) || 6);
  return legalBalls / bpo;
}

export function formatDismissalText(wicket, playersById = {}) {
  if (!wicket) return 'not out';
  const bowler = playersById[wicket.bowler_id]?.full_name || 'Bowler';
  const fielder = playersById[wicket.fielder_id]?.full_name || wicket.fielder_name || '';
  switch (wicket.kind) {
    case 'bowled': return `b ${bowler}`;
    case 'caught': return fielder ? `c ${fielder} b ${bowler}` : `c & b ${bowler}`;
    case 'caught_and_bowled': return `c & b ${bowler}`;
    case 'lbw': return `lbw b ${bowler}`;
    case 'stumped': return fielder ? `st ${fielder} b ${bowler}` : `st b ${bowler}`;
    case 'hit_wicket': return `hit wkt b ${bowler}`;
    case 'run_out': return fielder ? `run out (${fielder})` : 'run out';
    case 'retired_hurt': return 'retired hurt';
    case 'retired_out': return 'retired out';
    default: return wicket.kind || 'out';
  }
}

export function formatBallBadge(ball) {
  if (ball.wicket_json) {
    const runs = (ball.runs_bat || 0) + (ball.extras_runs || 0);
    if (ball.extras_type === 'WD') return runs > 1 ? `W+${runs - 1}wd` : 'W+wd';
    if (ball.extras_type === 'NB') return `W+${ball.runs_bat || 0}nb`;
    return runs > 0 ? `W+${runs}` : 'W';
  }
  if (ball.extras_type === 'WD') return (ball.extras_runs || 1) > 1 ? `${ball.extras_runs}Wd` : 'Wd';
  if (ball.extras_type === 'NB') {
    const total = (ball.runs_bat || 0) + (ball.extras_runs || 1);
    return total > 1 ? `${total}Nb` : 'Nb';
  }
  if (ball.extras_type === 'B') return `${ball.extras_runs || 0}B`;
  if (ball.extras_type === 'LB') return `${ball.extras_runs || 0}LB`;
  if (ball.extras_type === 'PEN') return `${ball.extras_runs || 5}P`;
  return String(ball.runs_bat || 0);
}

function createEmptyInnings(inningsNo, battingTeamId, bowlingTeamId, maxOvers, ballsPerOver, target = null) {
  return {
    innings_no: inningsNo, batting_team_id: battingTeamId, bowling_team_id: bowlingTeamId,
    runs: 0, wickets: 0, legal_balls: 0, max_overs: maxOvers, balls_per_over: ballsPerOver,
    overs_str: '0.0', crr: '0.00', rrr: null, projected_score: 0, target,
    extras: { total: 0, wd: 0, nb: 0, b: 0, lb: 0, pen: 0 },
    batters: {}, batting_order: [], bowlers: {}, bowling_order: [],
    fow: [], partnerships: [], current_partnership: { runs: 0, balls: 0, batter1_id: null, batter2_id: null },
    overs_log: [], manhattan: [], worm: [],
    phases: { powerplay: { runs: 0, wickets: 0, balls: 0 }, middle: { runs: 0, wickets: 0, balls: 0 }, death: { runs: 0, wickets: 0, balls: 0 } },
    striker_id: null, non_striker_id: null, current_bowler_id: null,
    is_free_hit_next: false, last_12_balls: [], this_over: [], completed: false, all_out: false, ball_count_total: 0,
  };
}

function ensureBatter(inn, playerId) {
  if (!playerId) return null;
  if (!inn.batters[playerId]) {
    inn.batters[playerId] = { player_id: playerId, runs: 0, balls: 0, fours: 0, sixes: 0, dots: 0, strike_rate: '0.0', out: false, dismissal_text: 'not out', wicket: null };
    inn.batting_order.push(playerId);
  }
  return inn.batters[playerId];
}

function ensureBowler(inn, playerId) {
  if (!playerId) return null;
  if (!inn.bowlers[playerId]) {
    inn.bowlers[playerId] = { player_id: playerId, legal_balls: 0, overs_str: '0.0', maidens: 0, runs: 0, wickets: 0, wides: 0, no_balls: 0, dots: 0, economy: '0.00' };
    inn.bowling_order.push(playerId);
  }
  return inn.bowlers[playerId];
}

function resolveInningsTeams(match) {
  const toss = match.toss_json || {};
  const teamA = match.team_a_id;
  const teamB = match.team_b_id;
  if (!toss.winner_team_id || !toss.decision) return { firstBat: teamA, firstBowl: teamB };
  const winner = toss.winner_team_id;
  const loser = winner === teamA ? teamB : teamA;
  return toss.decision === 'bat' ? { firstBat: winner, firstBowl: loser } : { firstBat: loser, firstBowl: winner };
}

function buildAutoCommentary(ball, playersById) {
  const bowler = playersById[ball.bowler_id]?.full_name || 'Bowler';
  const striker = playersById[ball.striker_id]?.full_name || 'Batter';
  if (ball.wicket_json) return `${bowler} to ${striker}, OUT! ${formatDismissalText({ ...ball.wicket_json, bowler_id: ball.bowler_id }, playersById)}`;
  if (ball.extras_type === 'WD') return `${bowler} to ${striker}, Wide (${ball.extras_runs} runs)`;
  if (ball.extras_type === 'NB') return `${bowler} to ${striker}, No Ball! ${ball.runs_bat || 0} off bat — Free Hit next`;
  if (ball.runs_bat === 6) return `${bowler} to ${striker}, SIX! Massive strike over the ropes!`;
  if (ball.runs_bat === 4) return `${bowler} to ${striker}, FOUR! Pierces the field cleanly.`;
  if (ball.extras_type === 'B' || ball.extras_type === 'LB') return `${bowler} to ${striker}, ${ball.extras_runs} ${ball.extras_type === 'B' ? 'bye' : 'leg bye'}(s)`;
  if (ball.runs_bat === 0) return `${bowler} to ${striker}, dot ball.`;
  return `${bowler} to ${striker}, ${ball.runs_bat} run${ball.runs_bat === 1 ? '' : 's'}.`;
}

export function computeMatchState(match, rawBalls = [], playersById = {}, teamsById = {}, tournamentRules = {}) {
  const rules = { overs_per_innings: 10, balls_per_over: 6, powerplay_overs: 3, double_wicket_mode: false, ...(tournamentRules || {}), ...(match.rules_override_json || {}) };
  const bpo = Number(rules.balls_per_over) || 6;
  const maxOvers1 = Number(rules.overs_per_innings) || 10;
  const maxOvers2 = Number(rules.dls_overs || rules.overs_per_innings) || maxOvers1;
  const ppOvers = Number(rules.powerplay_overs) || Math.max(1, Math.floor(maxOvers1 * 0.3));
  const deathStartOver = Math.max(ppOvers, Math.floor(maxOvers1 * 0.7));
  const maxWickets = rules.double_wicket_mode ? 99 : Math.max(1, (rules.players_per_side || 11) - 1);

  const { firstBat, firstBowl } = resolveInningsTeams(match);
  const activeBalls = (rawBalls || []).filter((b) => !b.is_undone).sort((a, b) => (a.seq_no || 0) - (b.seq_no || 0));

  const inn1 = createEmptyInnings(1, firstBat, firstBowl, maxOvers1, bpo, null);
  const inn2 = createEmptyInnings(2, firstBowl, firstBat, maxOvers2, bpo, null);
  const inningsList = [inn1, inn2];
  const commentary = [];

  for (const innNo of [1, 2]) {
    const inn = inningsList[innNo - 1];
    const balls = activeBalls.filter((b) => (b.innings_no || 1) === innNo);
    if (innNo === 2) {
      const targetOverride = match.rules_override_json?.dls_target;
      inn.target = targetOverride ? Number(targetOverride) : (inn1.runs + 1);
    }

    let currentOverRunsBowler = 0, currentOverLegalBalls = 0, currentOverBalls = [], currentOverRunsTotal = 0, currentOverWickets = 0, lastBowlerInOver = null;

    for (const ball of balls) {
      inn.ball_count_total += 1;
      const striker = ensureBatter(inn, ball.striker_id);
      ensureBatter(inn, ball.non_striker_id);
      const bowler = ensureBowler(inn, ball.bowler_id);

      if (!inn.current_partnership.batter1_id && ball.striker_id) {
        inn.current_partnership.batter1_id = ball.striker_id;
        inn.current_partnership.batter2_id = ball.non_striker_id || null;
      }

      const runsBat = Number(ball.runs_bat) || 0;
      const extrasType = ball.extras_type || null;
      const extrasRuns = Number(ball.extras_runs) || 0;
      const totalBallRuns = runsBat + extrasRuns;
      const isLegal = extrasType !== 'WD' && extrasType !== 'NB' && extrasType !== 'PEN';

      inn.runs += totalBallRuns;
      currentOverRunsTotal += totalBallRuns;
      if (extrasType) {
        inn.extras.total += extrasRuns;
        if (extrasType === 'WD') inn.extras.wd += extrasRuns;
        if (extrasType === 'NB') inn.extras.nb += extrasRuns;
        if (extrasType === 'B') inn.extras.b += extrasRuns;
        if (extrasType === 'LB') inn.extras.lb += extrasRuns;
        if (extrasType === 'PEN') inn.extras.pen += extrasRuns;
      }

      if (striker && extrasType !== 'PEN') {
        if (extrasType !== 'WD') {
          striker.balls += 1;
          if (runsBat === 0 && !extrasType) striker.dots += 1;
        }
        striker.runs += runsBat;
        if (runsBat === 4) striker.fours += 1;
        if (runsBat === 6) striker.sixes += 1;
        striker.strike_rate = striker.balls > 0 ? ((striker.runs * 100) / striker.balls).toFixed(1) : '0.0';
      }

      const bowlerRunsThisBall = (extrasType === 'B' || extrasType === 'LB' || extrasType === 'PEN') ? 0 : totalBallRuns;
      if (bowler && extrasType !== 'PEN') {
        bowler.runs += bowlerRunsThisBall;
        currentOverRunsBowler += bowlerRunsThisBall;
        if (extrasType === 'WD') bowler.wides += 1;
        if (extrasType === 'NB') bowler.no_balls += 1;
        if (isLegal) {
          bowler.legal_balls += 1;
          if (bowlerRunsThisBall === 0) bowler.dots += 1;
        }
        bowler.overs_str = formatOvers(bowler.legal_balls, bpo);
        bowler.economy = bowler.legal_balls > 0 ? ((bowler.runs * bpo) / bowler.legal_balls).toFixed(2) : '0.00';
      }

      const overIdx = Math.floor(inn.legal_balls / bpo);
      const phaseKey = overIdx < ppOvers ? 'powerplay' : (overIdx >= deathStartOver ? 'death' : 'middle');
      inn.phases[phaseKey].runs += totalBallRuns;
      if (isLegal) {
        inn.legal_balls += 1;
        currentOverLegalBalls += 1;
        inn.phases[phaseKey].balls += 1;
      }

      inn.current_partnership.runs += totalBallRuns;
      if (extrasType !== 'WD' && extrasType !== 'PEN') inn.current_partnership.balls += 1;

      if (extrasType === 'NB') inn.is_free_hit_next = true;
      else if (isLegal) inn.is_free_hit_next = false;

      const wicket = ball.wicket_json || null;
      let nextStrikerId = ball.striker_id;
      let nextNonStrikerId = ball.non_striker_id;
      let physicalRunsRun = runsBat;
      if (extrasType === 'B' || extrasType === 'LB') physicalRunsRun = extrasRuns;
      else if (extrasType === 'WD') physicalRunsRun = Math.max(0, extrasRuns - 1);
      else if (extrasType === 'NB') physicalRunsRun = runsBat > 0 ? runsBat : Math.max(0, extrasRuns - 1);

      if (physicalRunsRun % 2 === 1) [nextStrikerId, nextNonStrikerId] = [nextNonStrikerId, nextStrikerId];

      if (wicket) {
        const isNotTeamWicket = wicket.kind === 'retired_hurt';
        const outId = wicket.out_player_id || ball.striker_id;
        const outBatter = ensureBatter(inn, outId);
        if (outBatter) {
          outBatter.out = !isNotTeamWicket;
          outBatter.wicket = { ...wicket, bowler_id: ball.bowler_id };
          outBatter.dismissal_text = formatDismissalText(outBatter.wicket, playersById);
        }
        if (!isNotTeamWicket) {
          inn.wickets += 1;
          currentOverWickets += 1;
          inn.phases[phaseKey].wickets += 1;
          if (bowler && !['run_out', 'retired_out', 'retired_hurt', 'obstructing'].includes(wicket.kind)) bowler.wickets += 1;
          inn.fow.push({ wicket_no: inn.wickets, score: inn.runs, overs: formatOvers(inn.legal_balls, bpo), player_id: outId, player_name: playersById[outId]?.full_name || 'Batter' });
          inn.partnerships.push({ ...inn.current_partnership, wicket_no: inn.wickets });
          inn.current_partnership = { runs: 0, balls: 0, batter1_id: null, batter2_id: null };
        }
        const newBatterId = wicket.new_batter_id || null;
        if (outId === nextStrikerId) nextStrikerId = newBatterId;
        else if (outId === nextNonStrikerId) nextNonStrikerId = newBatterId;
        else if (outId === ball.striker_id) nextStrikerId = newBatterId;
        else nextNonStrikerId = newBatterId;

        if (nextStrikerId && nextNonStrikerId) {
          inn.current_partnership.batter1_id = nextStrikerId;
          inn.current_partnership.batter2_id = nextNonStrikerId;
        }
      }

      const badge = formatBallBadge(ball);
      const ballSummary = {
        seq_no: ball.seq_no, over_label: formatOvers(inn.legal_balls, bpo), badge, runs_total: totalBallRuns,
        is_four: runsBat === 4 && !wicket, is_six: runsBat === 6 && !wicket,
        is_wicket: Boolean(wicket && wicket.kind !== 'retired_hurt'), extras_type: extrasType,
        text: ball.commentary_text || buildAutoCommentary(ball, playersById),
      };
      currentOverBalls.push(ballSummary);
      inn.last_12_balls.push(ballSummary);
      if (inn.last_12_balls.length > 12) inn.last_12_balls.shift();
      commentary.unshift({ innings_no: innNo, ...ballSummary });
      lastBowlerInOver = ball.bowler_id;

      if (isLegal && currentOverLegalBalls === bpo) {
        if (bowler && currentOverRunsBowler === 0) bowler.maidens += 1;
        const overNumber = Math.floor(inn.legal_balls / bpo);
        inn.overs_log.push({ over_no: overNumber, bowler_id: lastBowlerInOver, runs: currentOverRunsTotal, wickets: currentOverWickets, balls: [...currentOverBalls] });
        inn.manhattan.push({ over: overNumber, runs: currentOverRunsTotal, wickets: currentOverWickets });
        inn.worm.push({ over: overNumber, cumulative: inn.runs, wickets: inn.wickets });
        [nextStrikerId, nextNonStrikerId] = [nextNonStrikerId, nextStrikerId];
        currentOverRunsBowler = 0; currentOverLegalBalls = 0; currentOverRunsTotal = 0; currentOverWickets = 0; currentOverBalls = [];
      }

      inn.striker_id = nextStrikerId;
      inn.non_striker_id = nextNonStrikerId;
      inn.current_bowler_id = ball.bowler_id;
    }

    inn.this_over = currentOverBalls;
    if (currentOverLegalBalls > 0) {
      const partialOverNum = Math.floor(inn.legal_balls / bpo) + 1;
      inn.manhattan.push({ over: partialOverNum, runs: currentOverRunsTotal, wickets: currentOverWickets, in_progress: true });
      inn.worm.push({ over: partialOverNum, cumulative: inn.runs, wickets: inn.wickets, in_progress: true });
    }

    inn.overs_str = formatOvers(inn.legal_balls, bpo);
    const decOvers = oversToDecimal(inn.legal_balls, bpo);
    const crrNum = decOvers > 0 ? inn.runs / decOvers : 0;
    inn.crr = crrNum.toFixed(2);
    inn.projected_score = decOvers > 0 ? Math.round(crrNum * inn.max_overs) : 0;

    const maxBalls = inn.max_overs * bpo;
    if (inn.wickets >= maxWickets) { inn.all_out = true; inn.completed = true; }
    if (inn.legal_balls >= maxBalls) inn.completed = true;
    if (innNo === 2 && inn.target !== null && inn.runs >= inn.target) inn.completed = true;

    if (innNo === 2 && inn.target !== null) {
      const runsNeeded = Math.max(0, inn.target - inn.runs);
      const ballsRem = Math.max(0, maxBalls - inn.legal_balls);
      inn.runs_needed = runsNeeded;
      inn.balls_remaining = ballsRem;
      inn.rrr = ballsRem > 0 ? ((runsNeeded * bpo) / ballsRem).toFixed(2) : (runsNeeded > 0 ? '99.99' : '0.00');
    }
  }

  const inn2Started = activeBalls.some((b) => (b.innings_no || 1) === 2) || match.current_innings === 2;
  const activeInningsNo = (inn2Started || (inn1.completed && match.current_innings === 2)) ? 2 : 1;
  const currentInnings = inningsList[activeInningsNo - 1];

  const batTeamName = teamsById[currentInnings.batting_team_id]?.short_code || 'BAT';
  const team1Name = teamsById[inn1.batting_team_id]?.name || 'Team 1';
  const team2Name = teamsById[inn2.batting_team_id]?.name || 'Team 2';
  const team1Short = teamsById[inn1.batting_team_id]?.short_code || 'T1';
  const team2Short = teamsById[inn2.batting_team_id]?.short_code || 'T2';

  let equation = '', resultText = match.result_summary || '', winnerTeamId = match.winner_team_id || null, isMatchOver = match.status === 'completed';

  if (activeInningsNo === 1) {
    equation = inn1.completed ? `${team1Short} scored ${inn1.runs}/${inn1.wickets} — Target for ${team2Short}: ${inn1.runs + 1}` : `${batTeamName} CRR ${inn1.crr} • Proj ${inn1.projected_score}`;
  } else {
    const target = inn2.target;
    if (inn2.runs >= target) {
      const wktsLeft = Math.max(1, maxWickets - inn2.wickets);
      resultText = `${team2Name} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`;
      equation = resultText; winnerTeamId = inn2.batting_team_id; isMatchOver = true;
    } else if (inn2.completed) {
      if (inn2.runs === target - 1) { resultText = 'Match Tied'; equation = 'Match Tied (Super Over required)'; winnerTeamId = null; isMatchOver = true; }
      else { const margin = (target - 1) - inn2.runs; resultText = `${team1Name} won by ${margin} run${margin === 1 ? '' : 's'}`; equation = resultText; winnerTeamId = inn1.batting_team_id; isMatchOver = true; }
    } else {
      equation = `${team2Short} need ${inn2.runs_needed} runs in ${inn2.balls_remaining} balls (RRR ${inn2.rrr})`;
    }
  }

  const lastBall = activeBalls[activeBalls.length - 1] || null;
  let lastEvent = null;
  if (lastBall) {
    let type = 'BALL', label = formatBallBadge(lastBall);
    if (lastBall.wicket_json && lastBall.wicket_json.kind !== 'retired_hurt') { type = 'WICKET'; label = `OUT! ${playersById[lastBall.wicket_json.out_player_id || lastBall.striker_id]?.full_name || ''}`; }
    else if (lastBall.runs_bat === 6) { type = 'SIX'; label = 'MAXIMUM SIX!'; }
    else if (lastBall.runs_bat === 4) { type = 'FOUR'; label = 'CRACKING FOUR!'; }
    else if (lastBall.extras_type === 'NB') { type = 'FREE_HIT'; label = 'NO BALL — FREE HIT'; }
    lastEvent = { type, label, seq_no: lastBall.seq_no, nonce: `${match.id}_${lastBall.seq_no}_${lastBall.created_at || ''}`, timestamp: lastBall.created_at || new Date().toISOString() };
  }

  return { rules, active_innings_no: activeInningsNo, innings: inningsList, current: currentInnings, equation, result_text: resultText, winner_team_id: winnerTeamId, is_match_over: isMatchOver, commentary: commentary.slice(0, 60), last_event: lastEvent, total_balls_recorded: activeBalls.length };
}

export function buildLiveSnapshot(match, state, playersById = {}, teamsById = {}, overlayState = {}) {
  const curr = state.current;
  const batTeam = teamsById[curr.batting_team_id] || { name: 'Batting', short_code: 'BAT', primary_color: '#0B57D0' };
  const bowlTeam = teamsById[curr.bowling_team_id] || { name: 'Bowling', short_code: 'BWL', primary_color: '#D93025' };
  const strikerStats = curr.striker_id ? curr.batters[curr.striker_id] : null;
  const nonStrikerStats = curr.non_striker_id ? curr.batters[curr.non_striker_id] : null;
  const bowlerStats = curr.current_bowler_id ? curr.bowlers[curr.current_bowler_id] : null;

  return {
    match_id: match.id,
    match_meta: { match_no: match.match_no, stage: match.stage, venue: match.venue, status: state.is_match_over ? 'completed' : match.status, innings_no: state.active_innings_no, max_overs: curr.max_overs, is_free_hit: curr.is_free_hit_next },
    batting_team: { id: batTeam.id, name: batTeam.name, short_code: batTeam.short_code, primary_color: batTeam.primary_color },
    bowling_team: { id: bowlTeam.id, name: bowlTeam.name, short_code: bowlTeam.short_code, primary_color: bowlTeam.primary_color },
    score_summary: { runs: curr.runs, wickets: curr.wickets, overs_str: curr.overs_str, legal_balls: curr.legal_balls, crr: curr.crr, rrr: curr.rrr, target: curr.target, projected_score: curr.projected_score },
    striker: strikerStats ? { id: strikerStats.player_id, name: playersById[strikerStats.player_id]?.full_name || 'Striker', runs: strikerStats.runs, balls: strikerStats.balls, fours: strikerStats.fours, sixes: strikerStats.sixes, sr: strikerStats.strike_rate } : null,
    non_striker: nonStrikerStats ? { id: nonStrikerStats.player_id, name: playersById[nonStrikerStats.player_id]?.full_name || 'Non-Striker', runs: nonStrikerStats.runs, balls: nonStrikerStats.balls, fours: nonStrikerStats.fours, sixes: nonStrikerStats.sixes, sr: nonStrikerStats.strike_rate } : null,
    bowler: bowlerStats ? { id: bowlerStats.player_id, name: playersById[bowlerStats.player_id]?.full_name || 'Bowler', overs: bowlerStats.overs_str, maidens: bowlerStats.maidens, runs: bowlerStats.runs, wickets: bowlerStats.wickets, economy: bowlerStats.economy } : null,
    partnership: { runs: curr.current_partnership.runs, balls: curr.current_partnership.balls },
    this_over: curr.this_over.map((b) => b.badge),
    equation: state.equation,
    last_event: state.last_event,
    overlay_state: { show_ticker: true, active_card: 'none', custom_banner: '', ...(overlayState || {}) },
    updated_at: new Date().toISOString(),
  };
}
