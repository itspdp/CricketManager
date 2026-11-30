import test from 'node:test';
import assert from 'node:assert/strict';
import { computeMatchState, formatOvers } from '../src/engine/cricketEngine.js';
import { computePointsTable, calculateMvpPoints } from '../src/engine/statsEngine.js';
import { calculateMaxSafeBid, validateBid, getNextBidAmount } from '../src/engine/auctionEngine.js';
import { generateRoundRobin } from '../src/engine/fixtureEngine.js';

const playersById = {
  p1: { id: 'p1', full_name: 'Aarav Sharma' }, p2: { id: 'p2', full_name: 'Rohan Patel' },
  p3: { id: 'p3', full_name: 'Vikram Singh' }, b1: { id: 'b1', full_name: 'Imran Qureshi' }, f1: { id: 'f1', full_name: 'Kunal Verma' },
};
const teamsById = {
  t1: { id: 't1', name: 'Amla Strikers', short_code: 'AMS', primary_color: '#0B57D0' },
  t2: { id: 't2', name: 'Betul Blasters', short_code: 'BTB', primary_color: '#D93025' },
};
const baseMatch = {
  id: 'm_test', match_no: 1, stage: 'League', team_a_id: 't1', team_b_id: 't2',
  toss_json: { winner_team_id: 't1', decision: 'bat' },
  rules_override_json: { overs_per_innings: 2, balls_per_over: 6, players_per_side: 3 }, status: 'live',
};

test('formatOvers handles legal ball counts accurately', () => {
  assert.equal(formatOvers(0, 6), '0.0');
  assert.equal(formatOvers(5, 6), '0.5');
  assert.equal(formatOvers(6, 6), '1.0');
});

test('No-Ball + Free Hit carryover across Wide + Run Out on Free Hit', () => {
  const balls = [
    { seq_no: 1, innings_no: 1, striker_id: 'p1', non_striker_id: 'p2', bowler_id: 'b1', runs_bat: 4, extras_type: 'NB', extras_runs: 1 },
    { seq_no: 2, innings_no: 1, striker_id: 'p1', non_striker_id: 'p2', bowler_id: 'b1', runs_bat: 0, extras_type: 'WD', extras_runs: 1 },
    { seq_no: 3, innings_no: 1, striker_id: 'p1', non_striker_id: 'p2', bowler_id: 'b1', runs_bat: 1, extras_type: null, extras_runs: 0, wicket_json: { kind: 'run_out', out_player_id: 'p2', fielder_id: 'f1', new_batter_id: 'p3' } },
  ];
  const state = computeMatchState(baseMatch, balls, playersById, teamsById);
  const inn1 = state.innings[0];
  assert.equal(inn1.runs, 7);
  assert.equal(inn1.wickets, 1);
  assert.equal(inn1.legal_balls, 1);
  assert.equal(inn1.is_free_hit_next, false);
  assert.equal(inn1.batters.p1.runs, 5);
  assert.equal(inn1.batters.p1.balls, 2);
  assert.equal(inn1.bowlers.b1.wickets, 0);
});

test('Undo across over boundary restores exact maiden and strike state', () => {
  const overBalls = Array.from({ length: 6 }, (_, i) => ({ seq_no: i + 1, innings_no: 1, striker_id: 'p1', non_striker_id: 'p2', bowler_id: 'b1', runs_bat: 0, extras_type: null, extras_runs: 0 }));
  assert.equal(computeMatchState(baseMatch, overBalls, playersById, teamsById).innings[0].bowlers.b1.maidens, 1);
  overBalls[5].is_undone = true;
  const undone = computeMatchState(baseMatch, overBalls, playersById, teamsById);
  assert.equal(undone.innings[0].bowlers.b1.maidens, 0);
  assert.equal(undone.innings[0].striker_id, 'p1');
});

test('ICC NRR uses full scheduled overs when batting side is bowled all-out', () => {
  const balls = [
    { seq_no: 1, innings_no: 1, striker_id: 'p1', non_striker_id: 'p2', bowler_id: 'b1', runs_bat: 6, extras_type: null, extras_runs: 0 },
    { seq_no: 2, innings_no: 1, striker_id: 'p1', non_striker_id: 'p2', bowler_id: 'b1', runs_bat: 0, extras_type: null, extras_runs: 0, wicket_json: { kind: 'bowled', out_player_id: 'p1', new_batter_id: 'p3' } },
    { seq_no: 3, innings_no: 1, striker_id: 'p3', non_striker_id: 'p2', bowler_id: 'b1', runs_bat: 0, extras_type: null, extras_runs: 0, wicket_json: { kind: 'lbw', out_player_id: 'p3' } },
    { seq_no: 4, innings_no: 2, striker_id: 'b1', non_striker_id: 'f1', bowler_id: 'p1', runs_bat: 7, extras_type: null, extras_runs: 0 },
  ];
  const completedMatch = { ...baseMatch, status: 'completed', current_innings: 2 };
  const table = computePointsTable(Object.values(teamsById), [completedMatch], { [completedMatch.id]: balls }, playersById, { overs_per_innings: 2, balls_per_over: 6, players_per_side: 3 });
  assert.equal(table.find((r) => r.team_id === 't1').overs_for, 2);
  assert.equal(table.find((r) => r.team_id === 't2').points, 2);
});

test('Auction Max Safe Bid enforces mandatory remaining squad reserve', () => {
  const rules = { min_squad_size: 11, max_squad_size: 15, base_price: 1000 };
  const team = { id: 't1', short_code: 'AMS', purse_total: 100000, purse_spent: 85000, squad_count: 5 };
  assert.equal(calculateMaxSafeBid(team, rules).maxBid, 10000);
  assert.equal(validateBid(team, 10000, rules).valid, true);
  assert.equal(validateBid(team, 10500, rules).valid, false);
  assert.equal(getNextBidAmount(10000, 1000, true), 11000);
});

test('Round-Robin fixture generator and MVP points', () => {
  assert.equal(generateRoundRobin([{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }, { id: '5' }, { id: '6' }]).length, 15);
  assert.equal(calculateMvpPoints({ runs: 52, fours: 6, sixes: 2 }, { wickets: 3, maidens: 1, dots: 6 }, { catches: 1 }), 163);
});
