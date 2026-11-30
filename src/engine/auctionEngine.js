export function calculateMaxSafeBid(team, rules = {}) {
  const minSquad = Number(rules.min_squad_size ?? 11);
  const maxSquad = Number(rules.max_squad_size ?? 15);
  const basePrice = Number(rules.base_price ?? 1000);
  const remainingPurse = Math.max(0, (team.purse_total || 0) - (team.purse_spent || 0));
  const currentCount = Number(team.squad_count || 0);
  if (currentCount >= maxSquad) return { allowed: false, maxBid: 0, remainingPurse, reservedPurse: 0, slotsNeeded: 0, reason: 'Max squad reached' };
  const remainingMandatorySlotsAfterThis = Math.max(0, minSquad - currentCount - 1);
  const reservedPurse = remainingMandatorySlotsAfterThis * basePrice;
  const maxBid = Math.max(0, remainingPurse - reservedPurse);
  return { allowed: maxBid >= basePrice, maxBid, remainingPurse, reservedPurse, slotsNeeded: Math.max(0, minSquad - currentCount), reason: maxBid < basePrice ? 'Insufficient purse for mandatory squad' : 'Eligible' };
}

export function getBidIncrement(currentBid, slabs = []) {
  const activeSlabs = (slabs && slabs.length) ? slabs : [{ upto: 10000, increment: 500 }, { upto: 25000, increment: 1000 }, { upto: 9999999, increment: 2500 }];
  for (const s of activeSlabs) if (currentBid < s.upto) return Number(s.increment);
  return Number(activeSlabs[activeSlabs.length - 1].increment) || 1000;
}

export function getNextBidAmount(currentBid, basePrice, hasLeadingTeam, slabs = []) {
  if (!hasLeadingTeam || !currentBid) return Number(basePrice) || 1000;
  return Number(currentBid) + getBidIncrement(currentBid, slabs);
}

export function validateBid(team, proposedAmount, rules = {}, leadingTeamId = null) {
  if (leadingTeamId && team.id === leadingTeamId) return { valid: false, reason: `${team.short_code} already holds the highest bid` };
  const guardrail = calculateMaxSafeBid(team, rules);
  if (!guardrail.allowed) return { valid: false, reason: `${team.short_code}: ${guardrail.reason}` };
  if (proposedAmount > guardrail.maxBid) return { valid: false, reason: `Exceeds ${team.short_code} Max Safe Bid (${guardrail.maxBid.toLocaleString()} pts)` };
  return { valid: true, guardrail };
}

export function getTeamRoleBreakdown(teamId, players = []) {
  const squad = players.filter((p) => p.team_id === teamId);
  const counts = { Batter: 0, Bowler: 0, 'All-Rounder': 0, 'Wicket-Keeper': 0, u21: 0, total: squad.length };
  for (const p of squad) {
    if (counts[p.primary_role] !== undefined) counts[p.primary_role] += 1;
    if (p.is_u21) counts.u21 += 1;
  }
  return counts;
}
