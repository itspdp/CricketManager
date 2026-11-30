-- CricPulse OS — Row-Level Security (RLS) Policies
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE users_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE auction_live ENABLE ROW LEVEL SECURITY;
ALTER TABLE auction_bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_balls ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_match_snapshot ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_match_stats ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION is_tournament_admin(t_id UUID)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE AS $$
    SELECT EXISTS (
        SELECT 1 FROM users_roles
        WHERE user_id = auth.uid() AND tournament_id = t_id AND role IN ('super_admin', 'organizer')
    );
$$;

CREATE OR REPLACE FUNCTION is_tournament_scorer(t_id UUID)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE AS $$
    SELECT EXISTS (
        SELECT 1 FROM users_roles
        WHERE user_id = auth.uid() AND tournament_id = t_id AND role IN ('super_admin', 'organizer', 'scorer')
    );
$$;

CREATE POLICY "tournaments_public_read" ON tournaments FOR SELECT USING (TRUE);
CREATE POLICY "tournaments_admin_write" ON tournaments FOR ALL USING (is_tournament_admin(id));
CREATE POLICY "users_roles_read_own" ON users_roles FOR SELECT USING (user_id = auth.uid() OR is_tournament_admin(tournament_id));
CREATE POLICY "users_roles_admin_manage" ON users_roles FOR ALL USING (is_tournament_admin(tournament_id));
CREATE POLICY "profiles_public_read" ON player_profiles FOR SELECT USING (TRUE);
CREATE POLICY "profiles_public_insert" ON player_profiles FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "teams_public_read" ON teams FOR SELECT USING (TRUE);
CREATE POLICY "teams_admin_write" ON teams FOR ALL USING (is_tournament_admin(tournament_id));
CREATE POLICY "tplayers_public_approved" ON tournament_players FOR SELECT USING (reg_status = 'approved' OR is_tournament_admin(tournament_id));
CREATE POLICY "tplayers_public_register" ON tournament_players FOR INSERT WITH CHECK (reg_status = 'pending');
CREATE POLICY "tplayers_admin_update" ON tournament_players FOR UPDATE USING (is_tournament_admin(tournament_id));
CREATE POLICY "tplayers_admin_delete" ON tournament_players FOR DELETE USING (is_tournament_admin(tournament_id));
CREATE POLICY "auction_live_public_read" ON auction_live FOR SELECT USING (TRUE);
CREATE POLICY "auction_live_admin_write" ON auction_live FOR ALL USING (is_tournament_admin(tournament_id));
CREATE POLICY "auction_bids_public_read" ON auction_bids FOR SELECT USING (TRUE);
CREATE POLICY "auction_bids_admin_write" ON auction_bids FOR ALL USING (is_tournament_admin(tournament_id));
CREATE POLICY "matches_public_read" ON matches FOR SELECT USING (TRUE);
CREATE POLICY "matches_admin_write" ON matches FOR ALL USING (is_tournament_scorer(tournament_id));
CREATE POLICY "match_balls_public_read" ON match_balls FOR SELECT USING (TRUE);
CREATE POLICY "match_balls_scorer_write" ON match_balls FOR ALL USING (EXISTS (SELECT 1 FROM matches m WHERE m.id = match_balls.match_id AND is_tournament_scorer(m.tournament_id)));
CREATE POLICY "snapshot_public_read" ON live_match_snapshot FOR SELECT USING (TRUE);
CREATE POLICY "snapshot_scorer_write" ON live_match_snapshot FOR ALL USING (is_tournament_scorer(tournament_id));
CREATE POLICY "pms_public_read" ON player_match_stats FOR SELECT USING (TRUE);
CREATE POLICY "pms_scorer_write" ON player_match_stats FOR ALL USING (is_tournament_scorer(tournament_id));
