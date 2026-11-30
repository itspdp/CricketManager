-- CricPulse OS — Schema Migration (PostgreSQL 15+ / Supabase)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS tournaments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
    custom_domain TEXT UNIQUE,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    season TEXT DEFAULT 'Season 1',
    location TEXT DEFAULT '',
    logo_url TEXT DEFAULT '',
    theme_seed_hex TEXT NOT NULL DEFAULT '#0B57D0' CHECK (theme_seed_hex ~ '^#[0-9A-Fa-f]{6}$'),
    upi_config_json JSONB NOT NULL DEFAULT '{"enabled":true,"payee_name":"Committee","upi_id":"committee@upi","entry_fee":300,"allow_individual":true,"allow_team":false,"whatsapp_number":""}'::jsonb,
    rules_json JSONB NOT NULL DEFAULT '{"overs_per_innings":10,"balls_per_over":6,"powerplay_overs":3,"min_squad_size":11,"max_squad_size":15,"u21_min_quota":2,"base_price":1000,"default_purse":100000,"points_win":2,"points_tie":1,"points_nr":1,"tie_breaker":"nrr","double_wicket_mode":false,"bid_slabs":[{"upto":10000,"increment":500},{"upto":25000,"increment":1000},{"upto":9999999,"increment":2500}]}'::jsonb,
    api_read_token TEXT NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
    status TEXT NOT NULL DEFAULT 'registration' CHECK (status IN ('draft','registration','auction','live','completed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('super_admin','organizer','team_owner','scorer')),
    assigned_team_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, tournament_id, role)
);

CREATE TABLE IF NOT EXISTS player_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    public_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    phone_hash TEXT UNIQUE,
    city TEXT DEFAULT '',
    dob DATE,
    primary_role TEXT NOT NULL DEFAULT 'All-Rounder' CHECK (primary_role IN ('Batter','Bowler','All-Rounder','Wicket-Keeper')),
    batting_style TEXT NOT NULL DEFAULT 'Right-Hand Bat',
    bowling_style TEXT NOT NULL DEFAULT 'Right-Arm Medium',
    jersey_size TEXT DEFAULT 'L',
    avatar_url TEXT DEFAULT '',
    career_stats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    short_code TEXT NOT NULL,
    logo_url TEXT DEFAULT '',
    primary_color TEXT NOT NULL DEFAULT '#1A73E8',
    owner_name TEXT DEFAULT '',
    owner_contact TEXT DEFAULT '',
    group_name TEXT DEFAULT 'Group A',
    purse_total INTEGER NOT NULL DEFAULT 100000,
    purse_spent INTEGER NOT NULL DEFAULT 0,
    squad_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tournament_id, short_code)
);

CREATE TABLE IF NOT EXISTS tournament_players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    profile_id UUID NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
    team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
    auction_set TEXT NOT NULL DEFAULT 'Category B',
    base_price INTEGER NOT NULL DEFAULT 1000,
    sold_price INTEGER DEFAULT 0,
    auction_status TEXT NOT NULL DEFAULT 'pool' CHECK (auction_status IN ('pool','sold','unsold','retained')),
    reg_status TEXT NOT NULL DEFAULT 'pending' CHECK (reg_status IN ('pending','approved','rejected')),
    utr_number TEXT,
    receipt_url TEXT DEFAULT '',
    whatsapp_contact TEXT DEFAULT '',
    is_u21 BOOLEAN NOT NULL DEFAULT FALSE,
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tournament_id, profile_id),
    UNIQUE (tournament_id, utr_number)
);

CREATE TABLE IF NOT EXISTS auction_live (
    tournament_id UUID PRIMARY KEY REFERENCES tournaments(id) ON DELETE CASCADE,
    active_player_id UUID REFERENCES tournament_players(id) ON DELETE SET NULL,
    current_bid INTEGER NOT NULL DEFAULT 0,
    leading_team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','live','paused','sold','unsold')),
    timer_ends_at TIMESTAMPTZ,
    last_event_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auction_bids (
    id BIGSERIAL PRIMARY KEY,
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES tournament_players(id) ON DELETE CASCADE,
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    bid_amount INTEGER NOT NULL CHECK (bid_amount > 0),
    is_undone BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    match_no INTEGER NOT NULL DEFAULT 1,
    stage TEXT NOT NULL DEFAULT 'League' CHECK (stage IN ('League','Quarter Final','Semi Final','Final','Eliminator','Exhibition')),
    group_name TEXT DEFAULT 'Group A',
    venue TEXT DEFAULT 'Main Ground',
    scheduled_at TIMESTAMPTZ,
    team_a_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    team_b_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    scorer_pin_hash TEXT,
    rules_override_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    toss_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    playing_xi_json JSONB NOT NULL DEFAULT '{"team_a":[],"team_b":[]}'::jsonb,
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','live','completed','abandoned')),
    winner_team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
    result_summary TEXT DEFAULT '',
    potm_player_id UUID REFERENCES player_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS match_balls (
    id BIGSERIAL PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    seq_no INTEGER NOT NULL,
    innings_no SMALLINT NOT NULL CHECK (innings_no IN (1, 2, 3, 4)),
    over_no SMALLINT NOT NULL DEFAULT 0,
    ball_in_over SMALLINT NOT NULL DEFAULT 0,
    striker_id UUID REFERENCES player_profiles(id),
    non_striker_id UUID REFERENCES player_profiles(id),
    bowler_id UUID REFERENCES player_profiles(id),
    runs_bat SMALLINT NOT NULL DEFAULT 0,
    extras_type TEXT CHECK (extras_type IN (NULL,'WD','NB','B','LB','PEN')),
    extras_runs SMALLINT NOT NULL DEFAULT 0,
    is_legal_ball BOOLEAN NOT NULL DEFAULT TRUE,
    is_free_hit BOOLEAN NOT NULL DEFAULT FALSE,
    wicket_json JSONB,
    shot_zone SMALLINT,
    commentary_text TEXT DEFAULT '',
    is_undone BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (match_id, seq_no)
);

CREATE TABLE IF NOT EXISTS live_match_snapshot (
    match_id UUID PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    overlay_state_json JSONB NOT NULL DEFAULT '{"show_ticker":true,"active_card":"none","custom_banner":"","highlight_player_id":null}'::jsonb,
    last_event_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    version INTEGER NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_match_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    profile_id UUID NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    batting_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    bowling_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    fielding_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    mvp_points NUMERIC(8,2) NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (match_id, profile_id)
);

CREATE INDEX IF NOT EXISTS idx_teams_tournament ON teams(tournament_id);
CREATE INDEX IF NOT EXISTS idx_tplayers_tournament_status ON tournament_players(tournament_id, reg_status, auction_status);
CREATE INDEX IF NOT EXISTS idx_tplayers_team ON tournament_players(team_id);
CREATE INDEX IF NOT EXISTS idx_matches_tournament_status ON matches(tournament_id, status);
CREATE INDEX IF NOT EXISTS idx_match_balls_active ON match_balls(match_id, innings_no, seq_no) WHERE is_undone = FALSE;
CREATE INDEX IF NOT EXISTS idx_pms_tournament_mvp ON player_match_stats(tournament_id, mvp_points DESC);
CREATE INDEX IF NOT EXISTS idx_pms_profile ON player_match_stats(profile_id);
