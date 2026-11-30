export function generateScorerPin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function generateRoundRobin(teams = [], options = {}) {
  const { stage = 'League', groupName = 'League', venue = 'Main Ground', startMatchNo = 1, doubleRound = false, startDate = new Date() } = options;
  if (teams.length < 2) return [];
  const list = [...teams];
  if (list.length % 2 !== 0) list.push(null);
  const n = list.length, rounds = n - 1, half = n / 2;
  const fixtures = [];
  let matchNo = startMatchNo;

  const buildPass = (reverseHome = false) => {
    const arr = [...list];
    for (let r = 0; r < rounds; r++) {
      for (let i = 0; i < half; i++) {
        const t1 = arr[i], t2 = arr[n - 1 - i];
        if (!t1 || !t2) continue;
        const dt = new Date(startDate.getTime() + (matchNo - startMatchNo) * 3 * 3600 * 1000);
        fixtures.push({
          id: `m_gen_${Date.now()}_${matchNo}`, match_no: matchNo, stage, group_name: groupName, venue,
          scheduled_at: dt.toISOString(), team_a_id: reverseHome ? t2.id : t1.id, team_b_id: reverseHome ? t1.id : t2.id,
          scorer_pin: generateScorerPin(), rules_override_json: {}, toss_json: {},
          playing_xi_json: { team_a: [], team_b: [] }, status: 'scheduled', winner_team_id: null, result_summary: '',
        });
        matchNo += 1;
      }
      const last = arr.pop();
      arr.splice(1, 0, last);
    }
  };
  buildPass(false);
  if (doubleRound) buildPass(true);
  return fixtures;
}

export function generateGroupFixtures(teams = [], options = {}) {
  const groups = {};
  for (const t of teams) {
    const g = t.group_name || 'Group A';
    if (!groups[g]) groups[g] = [];
    groups[g].push(t);
  }
  let matchNo = options.startMatchNo || 1;
  const all = [];
  for (const [groupName, gTeams] of Object.entries(groups)) {
    const gMatches = generateRoundRobin(gTeams, { ...options, groupName, startMatchNo: matchNo });
    all.push(...gMatches);
    matchNo += gMatches.length;
  }
  return all;
}
