/**
 * Realistic Zero-Config Demo Dataset — Amla Premier League 2026
 * 8 Teams, 88 Players (assigned squads + active auction pool + pending UPI registrations),
 * 2 Completed Matches (for immediate Points Table/NRR/Orange & Purple Cap), and 1 Live Match.
 */
const FIRST_NAMES = ['Aarav','Rohan','Vikram','Imran','Kunal','Saurabh','Prateek','Nikhil','Deepak','Anurag','Harsh','Yash','Manish','Aditya','Mayank','Shubham','Kartik','Gaurav','Piyush','Tarun','Arjun','Ritesh','Sumit','Mohit'];
const LAST_NAMES = ['Sharma','Patel','Verma','Qureshi','Deshmukh','Chauhan','Sahu','Tiwari','Raghuwanshi','Pandey','Yadav','Thakur','Malviya','Dubey','Kushwaha','Rathore','Meena','Joshi'];
const ROLES = ['Batter','Batter','Batter','Wicket-Keeper','All-Rounder','All-Rounder','All-Rounder','Bowler','Bowler','Bowler','Bowler'];
const CITIES = ['Amla','Betul','Multai','Sarni','Bodkhi','Bordehi','Chicholi'];

export function createDemoDatabase() {
  const tournamentId = 't_apl_2026';
  const tournament = {
    id: tournamentId,
    slug: 'amla-premier-league-2026',
    name: 'Amla Premier League 2026',
    short_name: 'APL 2026',
    season: 'Season 4',
    location: 'Stadium Ground, Amla, MP',
    theme_seed_hex: '#0B57D0',
    api_read_token: 'demo_read_token_apl2026',
    status: 'live',
    upi_config_json: {
      enabled: true,
      payee_name: 'APL Organizing Committee',
      upi_id: 'aplcommittee@upi',
      entry_fee: 300,
      allow_individual: true,
      allow_team: false,
      whatsapp_number: '919800000000',
    },
    rules_json: {
      overs_per_innings: 6,
      balls_per_over: 6,
      powerplay_overs: 2,
      min_squad_size: 11,
      max_squad_size: 15,
      u21_min_quota: 2,
      base_price: 1000,
      default_purse: 100000,
      points_win: 2,
      points_tie: 1,
      points_nr: 1,
      tie_breaker: 'nrr',
      double_wicket_mode: false,
      bid_slabs: [
        { upto: 10000, increment: 500 },
        { upto: 25000, increment: 1000 },
        { upto: 9999999, increment: 2500 },
      ],
    },
  };

  const teams = [
    { id: 'tm_1', tournament_id: tournamentId, name: 'Amla Strikers', short_code: 'AMS', primary_color: '#0B57D0', owner_name: 'Rajesh Deshmukh', group_name: 'Group A', purse_total: 100000, purse_spent: 54000, squad_count: 9 },
    { id: 'tm_2', tournament_id: tournamentId, name: 'Betul Blasters', short_code: 'BTB', primary_color: '#D93025', owner_name: 'Sandeep Verma', group_name: 'Group A', purse_total: 100000, purse_spent: 51500, squad_count: 9 },
    { id: 'tm_3', tournament_id: tournamentId, name: 'Satpura Royals', short_code: 'SPR', primary_color: '#7B1FA2', owner_name: 'Imran Khan', group_name: 'Group A', purse_total: 100000, purse_spent: 57000, squad_count: 9 },
    { id: 'tm_4', tournament_id: tournamentId, name: 'Multai Mavericks', short_code: 'MTM', primary_color: '#00796B', owner_name: 'Ankit Patidar', group_name: 'Group A', purse_total: 100000, purse_spent: 49000, squad_count: 9 },
    { id: 'tm_5', tournament_id: tournamentId, name: 'Bodkhi Warriors', short_code: 'BKW', primary_color: '#E65100', owner_name: 'Vikas Chauhan', group_name: 'Group B', purse_total: 100000, purse_spent: 52000, squad_count: 9 },
    { id: 'tm_6', tournament_id: tournamentId, name: 'Sarni Super Kings', short_code: 'SSK', primary_color: '#CA8A04', owner_name: 'Deepak Sahu', group_name: 'Group B', purse_total: 100000, purse_spent: 58500, squad_count: 9 },
    { id: 'tm_7', tournament_id: tournamentId, name: 'JNM Challengers', short_code: 'JNM', primary_color: '#C2185B', owner_name: 'Prashant Tiwari', group_name: 'Group B', purse_total: 100000, purse_spent: 48000, squad_count: 9 },
    { id: 'tm_8', tournament_id: tournamentId, name: 'Narmada Titans', short_code: 'NMT', primary_color: '#1565C0', owner_name: 'Mohit Raghuwanshi', group_name: 'Group B', purse_total: 100000, purse_spent: 53000, squad_count: 9 },
  ];

  const players = [];
  let pCounter = 1;
  // 9 assigned players per team = 72 players (leaving room in each squad so Auction works live immediately!)
  for (let ti = 0; ti < teams.length; ti++) {
    for (let slot = 0; slot < 9; slot++) {
      const fn = FIRST_NAMES[(ti * 5 + slot * 3) % FIRST_NAMES.length];
      const ln = LAST_NAMES[(ti * 4 + slot * 2) % LAST_NAMES.length];
      const role = ROLES[slot % ROLES.length];
      players.push({
        id: `pl_${pCounter}`,
        tournament_id: tournamentId,
        public_code: `APL-${String(100 + pCounter)}`,
        full_name: `${fn} ${ln}`,
        city: CITIES[(ti + slot) % CITIES.length],
        dob: slot < 2 ? '2006-05-14' : '1999-08-22',
        primary_role: role,
        batting_style: slot % 4 === 0 ? 'Left-Hand Bat' : 'Right-Hand Bat',
        bowling_style: role === 'Bowler' ? (slot % 2 === 0 ? 'Right-Arm Fast' : 'Left-Arm Orthodox') : 'Right-Arm Medium',
        jersey_size: 'L',
        avatar_url: '',
        team_id: teams[ti].id,
        auction_set: slot === 0 ? 'Icon' : (slot < 4 ? 'Category A' : 'Category B'),
        base_price: slot === 0 ? 5000 : 1000,
        sold_price: slot === 0 ? 14000 : 4500,
        auction_status: 'sold',
        reg_status: 'approved',
        utr_number: `412098765${String(100 + pCounter)}`,
        whatsapp_contact: `9198260${String(10000 + pCounter)}`,
        is_u21: slot < 2,
      });
      pCounter += 1;
    }
  }

  // 12 approved players ready in the Live Auction Pool
  const poolSets = ['Icon','Icon','Category A','Category A','Category A','Category B','Category B','Category B','Category C','Category C','Category C','Category C'];
  for (let i = 0; i < 12; i++) {
    const fn = FIRST_NAMES[(i * 7 + 2) % FIRST_NAMES.length];
    const ln = LAST_NAMES[(i * 5 + 1) % LAST_NAMES.length];
    const role = ROLES[(i * 2) % ROLES.length];
    players.push({
      id: `pl_${pCounter}`,
      tournament_id: tournamentId,
      public_code: `APL-${String(100 + pCounter)}`,
      full_name: `${fn} ${ln}`,
      city: CITIES[i % CITIES.length],
      dob: i % 3 === 0 ? '2006-11-04' : '1998-03-19',
      primary_role: role,
      batting_style: i % 3 === 0 ? 'Left-Hand Bat' : 'Right-Hand Bat',
      bowling_style: role === 'Bowler' ? 'Right-Arm Fast' : 'Leg Break',
      jersey_size: 'M',
      avatar_url: '',
      team_id: null,
      auction_set: poolSets[i],
      base_price: poolSets[i] === 'Icon' ? 5000 : (poolSets[i] === 'Category A' ? 2000 : 1000),
      sold_price: 0,
      auction_status: 'pool',
      reg_status: 'approved',
      utr_number: `412098777${String(100 + i)}`,
      whatsapp_contact: `9198261${String(10000 + i)}`,
      is_u21: i % 3 === 0,
    });
    pCounter += 1;
  }

  // 3 pending UPI registrations for organizer verification desk testing
  for (let i = 0; i < 3; i++) {
    players.push({
      id: `pl_pend_${i + 1}`,
      tournament_id: tournamentId,
      public_code: `APL-P0${i + 1}`,
      full_name: ['Siddharth Tiwari', 'Faizan Sheikh', 'Lokesh Malviya'][i],
      city: ['Amla', 'Betul', 'Multai'][i],
      dob: '2004-02-12',
      primary_role: ['All-Rounder', 'Bowler', 'Wicket-Keeper'][i],
      batting_style: 'Right-Hand Bat',
      bowling_style: 'Right-Arm Fast',
      jersey_size: 'L',
      avatar_url: '',
      team_id: null,
      auction_set: 'Category B',
      base_price: 1000,
      sold_price: 0,
      auction_status: 'pool',
      reg_status: 'pending',
      utr_number: `50912233445${i}`,
      whatsapp_contact: `91989300112${i}`,
      is_u21: i === 0,
    });
  }

  const teamPlayers = (tid) => players.filter((p) => p.team_id === tid).map((p) => p.id);

  // Completed Match 1: SPR vs MTM (gives immediate Points Table & Leaderboards)
  const m1 = {
    id: 'm_done_01', tournament_id: tournamentId, match_no: 1, stage: 'League', group_name: 'Group A',
    venue: 'Stadium Ground, Amla', scheduled_at: new Date(Date.now() - 86400000).toISOString(),
    team_a_id: 'tm_3', team_b_id: 'tm_4', scorer_pin: '4321', rules_override_json: { overs_per_innings: 2 },
    toss_json: { winner_team_id: 'tm_3', decision: 'bat' },
    playing_xi_json: { team_a: teamPlayers('tm_3'), team_b: teamPlayers('tm_4') },
    status: 'completed', current_innings: 2, winner_team_id: 'tm_3', result_summary: 'Satpura Royals won by 9 runs',
  };

  const spr = teamPlayers('tm_3'), mtm = teamPlayers('tm_4');
  const m1Balls = [
    // Inn 1 (SPR 2 overs = 28/1)
    { seq_no: 1, innings_no: 1, striker_id: spr[0], non_striker_id: spr[1], bowler_id: mtm[7], runs_bat: 4, extras_type: null, extras_runs: 0 },
    { seq_no: 2, innings_no: 1, striker_id: spr[0], non_striker_id: spr[1], bowler_id: mtm[7], runs_bat: 6, extras_type: null, extras_runs: 0 },
    { seq_no: 3, innings_no: 1, striker_id: spr[0], non_striker_id: spr[1], bowler_id: mtm[7], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 4, innings_no: 1, striker_id: spr[1], non_striker_id: spr[0], bowler_id: mtm[7], runs_bat: 0, extras_type: null, extras_runs: 0, wicket_json: { kind: 'caught', out_player_id: spr[1], fielder_id: mtm[3], new_batter_id: spr[2] } },
    { seq_no: 5, innings_no: 1, striker_id: spr[2], non_striker_id: spr[0], bowler_id: mtm[7], runs_bat: 2, extras_type: null, extras_runs: 0 },
    { seq_no: 6, innings_no: 1, striker_id: spr[2], non_striker_id: spr[0], bowler_id: mtm[7], runs_bat: 4, extras_type: null, extras_runs: 0 },
    { seq_no: 7, innings_no: 1, striker_id: spr[0], non_striker_id: spr[2], bowler_id: mtm[8], runs_bat: 6, extras_type: null, extras_runs: 0 },
    { seq_no: 8, innings_no: 1, striker_id: spr[0], non_striker_id: spr[2], bowler_id: mtm[8], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 9, innings_no: 1, striker_id: spr[2], non_striker_id: spr[0], bowler_id: mtm[8], runs_bat: 0, extras_type: null, extras_runs: 0 },
    { seq_no: 10, innings_no: 1, striker_id: spr[2], non_striker_id: spr[0], bowler_id: mtm[8], runs_bat: 2, extras_type: null, extras_runs: 0 },
    { seq_no: 11, innings_no: 1, striker_id: spr[2], non_striker_id: spr[0], bowler_id: mtm[8], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 12, innings_no: 1, striker_id: spr[0], non_striker_id: spr[2], bowler_id: mtm[8], runs_bat: 1, extras_type: null, extras_runs: 0 },
    // Inn 2 (MTM 2 overs = 19/2)
    { seq_no: 13, innings_no: 2, striker_id: mtm[0], non_striker_id: mtm[1], bowler_id: spr[7], runs_bat: 4, extras_type: null, extras_runs: 0 },
    { seq_no: 14, innings_no: 2, striker_id: mtm[0], non_striker_id: mtm[1], bowler_id: spr[7], runs_bat: 0, extras_type: null, extras_runs: 0, wicket_json: { kind: 'bowled', out_player_id: mtm[0], new_batter_id: mtm[2] } },
    { seq_no: 15, innings_no: 2, striker_id: mtm[2], non_striker_id: mtm[1], bowler_id: spr[7], runs_bat: 2, extras_type: null, extras_runs: 0 },
    { seq_no: 16, innings_no: 2, striker_id: mtm[2], non_striker_id: mtm[1], bowler_id: spr[7], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 17, innings_no: 2, striker_id: mtm[1], non_striker_id: mtm[2], bowler_id: spr[7], runs_bat: 0, extras_type: null, extras_runs: 0 },
    { seq_no: 18, innings_no: 2, striker_id: mtm[1], non_striker_id: mtm[2], bowler_id: spr[7], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 19, innings_no: 2, striker_id: mtm[1], non_striker_id: mtm[2], bowler_id: spr[8], runs_bat: 6, extras_type: null, extras_runs: 0 },
    { seq_no: 20, innings_no: 2, striker_id: mtm[1], non_striker_id: mtm[2], bowler_id: spr[8], runs_bat: 0, extras_type: null, extras_runs: 0, wicket_json: { kind: 'caught', out_player_id: mtm[1], fielder_id: spr[4], new_batter_id: mtm[3] } },
    { seq_no: 21, innings_no: 2, striker_id: mtm[3], non_striker_id: mtm[2], bowler_id: spr[8], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 22, innings_no: 2, striker_id: mtm[2], non_striker_id: mtm[3], bowler_id: spr[8], runs_bat: 2, extras_type: null, extras_runs: 0 },
    { seq_no: 23, innings_no: 2, striker_id: mtm[2], non_striker_id: mtm[3], bowler_id: spr[8], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 24, innings_no: 2, striker_id: mtm[3], non_striker_id: mtm[2], bowler_id: spr[8], runs_bat: 1, extras_type: null, extras_runs: 0 },
  ];

  // Live Match 2: AMS vs BTB (active for live scoring + OBS testing!)
  const ams = teamPlayers('tm_1'), btb = teamPlayers('tm_2');
  const m2 = {
    id: 'm_live_01', tournament_id: tournamentId, match_no: 2, stage: 'League', group_name: 'Group A',
    venue: 'Stadium Ground, Amla', scheduled_at: new Date().toISOString(),
    team_a_id: 'tm_1', team_b_id: 'tm_2', scorer_pin: '1234', rules_override_json: { overs_per_innings: 6 },
    toss_json: { winner_team_id: 'tm_1', decision: 'bat' },
    playing_xi_json: { team_a: ams, team_b: btb },
    status: 'live', current_innings: 1, winner_team_id: null, result_summary: '',
  };

  const m2Balls = [
    { seq_no: 1, innings_no: 1, striker_id: ams[0], non_striker_id: ams[1], bowler_id: btb[7], runs_bat: 4, extras_type: null, extras_runs: 0 },
    { seq_no: 2, innings_no: 1, striker_id: ams[0], non_striker_id: ams[1], bowler_id: btb[7], runs_bat: 0, extras_type: null, extras_runs: 0 },
    { seq_no: 3, innings_no: 1, striker_id: ams[0], non_striker_id: ams[1], bowler_id: btb[7], runs_bat: 6, extras_type: null, extras_runs: 0 },
    { seq_no: 4, innings_no: 1, striker_id: ams[0], non_striker_id: ams[1], bowler_id: btb[7], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 5, innings_no: 1, striker_id: ams[1], non_striker_id: ams[0], bowler_id: btb[7], runs_bat: 0, extras_type: 'WD', extras_runs: 1 },
    { seq_no: 6, innings_no: 1, striker_id: ams[1], non_striker_id: ams[0], bowler_id: btb[7], runs_bat: 2, extras_type: null, extras_runs: 0 },
    { seq_no: 7, innings_no: 1, striker_id: ams[1], non_striker_id: ams[0], bowler_id: btb[7], runs_bat: 4, extras_type: null, extras_runs: 0 },
    // Over 2 in progress (2 balls bowled)
    { seq_no: 8, innings_no: 1, striker_id: ams[0], non_striker_id: ams[1], bowler_id: btb[8], runs_bat: 1, extras_type: null, extras_runs: 0 },
    { seq_no: 9, innings_no: 1, striker_id: ams[1], non_striker_id: ams[0], bowler_id: btb[8], runs_bat: 0, extras_type: null, extras_runs: 0, wicket_json: { kind: 'caught', out_player_id: ams[1], fielder_id: btb[2], new_batter_id: ams[2] } },
    { seq_no: 10, innings_no: 1, striker_id: ams[2], non_striker_id: ams[0], bowler_id: btb[8], runs_bat: 4, extras_type: null, extras_runs: 0 },
  ];

  // Scheduled Match 3: BKW vs SSK
  const m3 = {
    id: 'm_sched_03', tournament_id: tournamentId, match_no: 3, stage: 'League', group_name: 'Group B',
    venue: 'Stadium Ground, Amla', scheduled_at: new Date(Date.now() + 7200000).toISOString(),
    team_a_id: 'tm_5', team_b_id: 'tm_6', scorer_pin: '5678', rules_override_json: { overs_per_innings: 6 },
    toss_json: {}, playing_xi_json: { team_a: teamPlayers('tm_5'), team_b: teamPlayers('tm_6') },
    status: 'scheduled', current_innings: 1, winner_team_id: null, result_summary: '',
  };

  return {
    version: 1,
    active_tournament_id: tournamentId,
    tournaments: [tournament],
    teams,
    players,
    matches: [m1, m2, m3],
    ballsByMatch: { [m1.id]: m1Balls, [m2.id]: m2Balls, [m3.id]: [] },
    auction: {
      [tournamentId]: {
        active_player_id: 'pl_73',
        current_bid: 5000,
        leading_team_id: null,
        status: 'live',
        timer_seconds: 20,
        bid_history: [],
        last_event: null,
      },
    },
    overlays: {
      [m2.id]: { show_ticker: true, active_card: 'none', custom_banner: '', highlight_player_id: null },
    },
    ui: { theme_mode: 'dark', active_match_id: 'm_live_01', sound_enabled: true },
  };
}
