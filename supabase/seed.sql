-- CricPulse OS — Demo Seed Dataset (Amla Premier League 2026)
INSERT INTO tournaments (id, slug, name, short_name, season, location, theme_seed_hex, status, api_read_token)
VALUES (
    '11111111-1111-4111-8111-111111111111',
    'amla-premier-league-2026',
    'Amla Premier League 2026',
    'APL 2026',
    'Season 4',
    'Stadium Ground, Amla, MP',
    '#0B57D0',
    'live',
    'demo_read_token_apl2026'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO teams (id, tournament_id, name, short_code, primary_color, owner_name, group_name, purse_total, purse_spent, squad_count)
VALUES
    ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111111', 'Amla Strikers', 'AMS', '#0B57D0', 'Rajesh Deshmukh', 'Group A', 100000, 62000, 11),
    ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111111', 'Betul Blasters', 'BTB', '#D93025', 'Sandeep Verma', 'Group A', 100000, 58500, 11),
    ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111111', 'Satpura Royals', 'SPR', '#7B1FA2', 'Imran Khan', 'Group A', 100000, 64000, 11),
    ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111111', 'Multai Mavericks', 'MTM', '#00796B', 'Ankit Patidar', 'Group A', 100000, 55000, 11),
    ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111111', 'Bodkhi Warriors', 'BKW', '#E65100', 'Vikas Chauhan', 'Group B', 100000, 61000, 11),
    ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111111', 'Sarni Super Kings', 'SSK', '#F9A825', 'Deepak Sahu', 'Group B', 100000, 67500, 11),
    ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111111', 'JNM Challengers', 'JNM', '#C2185B', 'Prashant Tiwari', 'Group B', 100000, 54000, 11),
    ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111111', 'Narmada Titans', 'NMT', '#1565C0', 'Mohit Raghuwanshi', 'Group B', 100000, 59500, 11)
ON CONFLICT DO NOTHING;

INSERT INTO auction_live (tournament_id, status)
VALUES ('11111111-1111-4111-8111-111111111111', 'idle')
ON CONFLICT (tournament_id) DO NOTHING;
