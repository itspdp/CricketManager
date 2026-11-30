-- CricPulse OS — Analytical SQL Views & Match Scorer PIN RPC
CREATE OR REPLACE VIEW tournament_batting_leaderboard AS
SELECT
    pms.tournament_id, pms.profile_id, pp.full_name, pp.avatar_url, t.short_code AS team_code,
    COUNT(DISTINCT pms.match_id) AS matches,
    COUNT(*) FILTER (WHERE COALESCE((pms.batting_json->>'balls')::int, 0) > 0 OR COALESCE((pms.batting_json->>'out')::boolean, false)) AS innings,
    SUM(COALESCE((pms.batting_json->>'runs')::int, 0)) AS runs,
    SUM(COALESCE((pms.batting_json->>'balls')::int, 0)) AS balls,
    MAX(COALESCE((pms.batting_json->>'runs')::int, 0)) AS high_score,
    SUM(COALESCE((pms.batting_json->>'fours')::int, 0)) AS fours,
    SUM(COALESCE((pms.batting_json->>'sixes')::int, 0)) AS sixes,
    COUNT(*) FILTER (WHERE COALESCE((pms.batting_json->>'out')::boolean, false)) AS dismissals,
    ROUND(CASE WHEN SUM(COALESCE((pms.batting_json->>'balls')::int, 0)) > 0
        THEN (SUM(COALESCE((pms.batting_json->>'runs')::int, 0))::numeric * 100.0) / SUM(COALESCE((pms.batting_json->>'balls')::int, 0))
        ELSE 0 END, 2) AS strike_rate
FROM player_match_stats pms
JOIN player_profiles pp ON pp.id = pms.profile_id
JOIN teams t ON t.id = pms.team_id
GROUP BY pms.tournament_id, pms.profile_id, pp.full_name, pp.avatar_url, t.short_code;

CREATE OR REPLACE VIEW tournament_bowling_leaderboard AS
SELECT
    pms.tournament_id, pms.profile_id, pp.full_name, pp.avatar_url, t.short_code AS team_code,
    COUNT(DISTINCT pms.match_id) AS matches,
    SUM(COALESCE((pms.bowling_json->>'balls')::int, 0)) AS legal_balls,
    SUM(COALESCE((pms.bowling_json->>'runs')::int, 0)) AS runs_conceded,
    SUM(COALESCE((pms.bowling_json->>'wickets')::int, 0)) AS wickets,
    SUM(COALESCE((pms.bowling_json->>'maidens')::int, 0)) AS maidens,
    ROUND(CASE WHEN SUM(COALESCE((pms.bowling_json->>'balls')::int, 0)) > 0
        THEN (SUM(COALESCE((pms.bowling_json->>'runs')::int, 0))::numeric * 6.0) / SUM(COALESCE((pms.bowling_json->>'balls')::int, 0))
        ELSE 0 END, 2) AS economy
FROM player_match_stats pms
JOIN player_profiles pp ON pp.id = pms.profile_id
JOIN teams t ON t.id = pms.team_id
WHERE COALESCE((pms.bowling_json->>'balls')::int, 0) > 0
GROUP BY pms.tournament_id, pms.profile_id, pp.full_name, pp.avatar_url, t.short_code;

CREATE OR REPLACE VIEW tournament_mvp_leaderboard AS
SELECT
    pms.tournament_id, pms.profile_id, pp.full_name, pp.primary_role, t.short_code AS team_code,
    COUNT(DISTINCT pms.match_id) AS matches,
    SUM(COALESCE((pms.batting_json->>'runs')::int, 0)) AS total_runs,
    SUM(COALESCE((pms.bowling_json->>'wickets')::int, 0)) AS total_wickets,
    SUM(COALESCE((pms.fielding_json->>'catches')::int, 0) + COALESCE((pms.fielding_json->>'stumpings')::int, 0) + COALESCE((pms.fielding_json->>'run_outs')::int, 0)) AS dismissals_fielding,
    ROUND(SUM(pms.mvp_points), 2) AS total_mvp_points
FROM player_match_stats pms
JOIN player_profiles pp ON pp.id = pms.profile_id
JOIN teams t ON t.id = pms.team_id
GROUP BY pms.tournament_id, pms.profile_id, pp.full_name, pp.primary_role, t.short_code;

CREATE OR REPLACE VIEW player_career_summary AS
SELECT
    pp.id AS profile_id, pp.public_code, pp.full_name, pp.city, pp.primary_role, pp.batting_style, pp.bowling_style,
    COUNT(DISTINCT pms.tournament_id) AS tournaments_played,
    COUNT(DISTINCT pms.match_id) AS matches_played,
    COALESCE(SUM((pms.batting_json->>'runs')::int), 0) AS career_runs,
    COALESCE(SUM((pms.batting_json->>'balls')::int), 0) AS career_balls,
    COALESCE(MAX((pms.batting_json->>'runs')::int), 0) AS highest_score,
    COALESCE(SUM((pms.bowling_json->>'wickets')::int), 0) AS career_wickets,
    COALESCE(SUM((pms.bowling_json->>'runs')::int), 0) AS career_runs_conceded,
    COALESCE(SUM((pms.bowling_json->>'balls')::int), 0) AS career_balls_bowled,
    COALESCE(ROUND(SUM(pms.mvp_points), 2), 0) AS career_mvp_points
FROM player_profiles pp
LEFT JOIN player_match_stats pms ON pms.profile_id = pp.id
GROUP BY pp.id;

CREATE OR REPLACE FUNCTION verify_match_scorer_pin(p_match_id UUID, p_pin TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE AS $$
    SELECT EXISTS (
        SELECT 1 FROM matches WHERE id = p_match_id AND scorer_pin_hash = crypt(p_pin, scorer_pin_hash)
    );
$$;
