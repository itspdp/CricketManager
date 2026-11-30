/**
 * CricPulse OS — Unified Reactive Data Store (with Real-Time OBS & LAN Sync Bridge)
 * Includes full Auction Undo support (Undo Unsold, Undo Sold with purse refund, Undo Bid).
 */
import { createDemoDatabase } from './demoSeed.js';
import { computeMatchState, buildLiveSnapshot } from '../engine/cricketEngine.js';
import { validateBid, getNextBidAmount } from '../engine/auctionEngine.js';
import { enqueueOfflineBall, listOfflineBalls, removeOfflineBall } from '../utils/offlineQueue.js';
import { SUPABASE_CONFIG, supaRest } from './supabaseClient.js';

const STORAGE_KEY = 'cricpulse_os_db_v1';
const CHANNEL_NAME = 'cricpulse_realtime_bus_v1';
const IS_OBS_PAGE = typeof window !== 'undefined' && window.location.pathname.includes('obs.html');

class CricPulseStore {
  constructor() {
    this.listeners = new Set();
    this.clientId = `cli_${Math.random().toString(36).slice(2, 10)}`;
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
    this.db = this.load();
    this.offlineCount = 0;
    this.bridgeAvailable = false;
    this.eventSource = null;

    if (this.channel) {
      this.channel.onmessage = (ev) => {
        if (ev.data?.type === 'DB_SYNC') {
          this.db = this.load();
          this.emit();
        }
      };
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY) {
          this.db = this.load();
          this.emit();
        }
      });
      window.addEventListener('online', () => this.flushOfflineQueue());
      if (window.location.protocol.startsWith('http')) {
        this.initLiveBridge();
      }
    }
    this.refreshOfflineCount();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const fresh = createDemoDatabase();
    this.saveRaw(fresh, false);
    return fresh;
  }

  saveRaw(data, broadcast = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      if (broadcast && this.channel) this.channel.postMessage({ type: 'DB_SYNC', ts: Date.now() });
    } catch (err) {
      console.warn('LocalStorage quota warning:', err);
    }
  }

  applyRemoteDb(remoteDb) {
    if (!remoteDb || !remoteDb.tournaments) return;
    const localTs = this.db?._updatedAt || 0;
    const remoteTs = remoteDb._updatedAt || 0;
    if (remoteTs && localTs && remoteTs < localTs && !IS_OBS_PAGE) return;
    this.db = remoteDb;
    this.saveRaw(this.db, false);
    this.emit();
  }

  async initLiveBridge() {
    try {
      const res = await fetch('/__live_sync', { cache: 'no-store' });
      if (!res.ok) return;
      this.bridgeAvailable = true;
      const data = await res.json();
      if (data && data.db) {
        this.applyRemoteDb(data.db);
      } else if (!IS_OBS_PAGE) {
        this.pushToLiveBridge();
      }
      this.connectSseStream();
    } catch (_) {
      this.bridgeAvailable = false;
    }
  }

  connectSseStream() {
    if (typeof EventSource === 'undefined') return;
    if (this.eventSource) {
      try { this.eventSource.close(); } catch (_) {}
    }
    try {
      const es = new EventSource('/__live_stream');
      this.eventSource = es;
      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg && msg.db && msg.clientId !== this.clientId) {
            this.applyRemoteDb(msg.db);
          }
        } catch (_) {}
      };
      es.onerror = () => {
        try { es.close(); } catch (_) {}
        setTimeout(() => this.connectSseStream(), 2500);
      };
    } catch (_) {}
  }

  pushToLiveBridge() {
    if (typeof window === 'undefined' || !window.location.protocol.startsWith('http')) return;
    fetch('/__live_sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: this.clientId, db: this.db }),
    }).catch(() => {});
  }

  commit() {
    this.db._updatedAt = Date.now();
    this.saveRaw(this.db, true);
    this.pushToLiveBridge();
    this.emit();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.db);
  }

  resetDemo() {
    this.db = createDemoDatabase();
    this.commit();
  }

  getActiveTournament() {
    return this.db.tournaments.find((t) => t.id === this.db.active_tournament_id) || this.db.tournaments[0];
  }

  getTeams(tId = this.db.active_tournament_id) {
    return this.db.teams.filter((t) => t.tournament_id === tId);
  }

  getPlayers(tId = this.db.active_tournament_id) {
    return this.db.players.filter((p) => p.tournament_id === tId);
  }

  getMatches(tId = this.db.active_tournament_id) {
    return this.db.matches.filter((m) => m.tournament_id === tId).sort((a, b) => a.match_no - b.match_no);
  }

  getAuction(tId = this.db.active_tournament_id) {
    if (!this.db.auction[tId]) {
      this.db.auction[tId] = { active_player_id: null, current_bid: 0, leading_team_id: null, status: 'idle', timer_seconds: 20, bid_history: [], last_event: null };
    }
    return this.db.auction[tId];
  }

  getOverlay(matchId) {
    if (!this.db.overlays[matchId]) {
      this.db.overlays[matchId] = { show_ticker: true, active_card: 'none', custom_banner: '', highlight_player_id: null };
    }
    return this.db.overlays[matchId];
  }

  // ===== TOURNAMENT & SETTINGS =====
  updateTournament(patch) {
    const t = this.getActiveTournament();
    Object.assign(t, patch);
    this.commit();
  }

  updateTournamentRules(rulesPatch) {
    const t = this.getActiveTournament();
    t.rules_json = { ...t.rules_json, ...rulesPatch };
    this.commit();
  }

  updateUpiConfig(upiPatch) {
    const t = this.getActiveTournament();
    t.upi_config_json = { ...t.upi_config_json, ...upiPatch };
    this.commit();
  }

  setThemeMode(mode) {
    this.db.ui.theme_mode = mode;
    this.commit();
  }

  createTournament(name, slug, seedHex = '#0B57D0') {
    const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const id = `t_${Date.now()}`;
    const base = createDemoDatabase().tournaments[0];
    this.db.tournaments.push({
      ...base,
      id,
      slug: cleanSlug,
      name,
      short_name: name.slice(0, 12).toUpperCase(),
      theme_seed_hex: seedHex,
      api_read_token: `tok_${Math.random().toString(36).slice(2, 12)}`,
      status: 'registration',
    });
    this.db.active_tournament_id = id;
    this.commit();
    return id;
  }

  // ===== REGISTRATION & UPI VERIFICATION =====
  registerPlayer(payload) {
    const t = this.getActiveTournament();
    const utr = String(payload.utr_number || '').trim();
    if (utr) {
      const dup = this.getPlayers(t.id).find((p) => p.utr_number && p.utr_number.toLowerCase() === utr.toLowerCase());
      if (dup) throw new Error(`Duplicate UTR detected! Already submitted by ${dup.full_name}.`);
    }
    const count = this.db.players.length + 1;
    const player = {
      id: `pl_${Date.now()}_${count}`,
      tournament_id: t.id,
      public_code: `${t.short_name.replace(/\s+/g, '').slice(0, 4)}-${100 + count}`,
      full_name: payload.full_name.trim(),
      city: payload.city || '',
      dob: payload.dob || '',
      primary_role: payload.primary_role || 'All-Rounder',
      batting_style: payload.batting_style || 'Right-Hand Bat',
      bowling_style: payload.bowling_style || 'Right-Arm Medium',
      jersey_size: payload.jersey_size || 'L',
      avatar_url: payload.avatar_url || '',
      receipt_url: payload.receipt_url || '',
      team_id: null,
      auction_set: payload.auction_set || 'Category B',
      base_price: Number(t.rules_json.base_price) || 1000,
      sold_price: 0,
      auction_status: 'pool',
      reg_status: 'pending',
      utr_number: utr || `FREE_${Date.now()}`,
      whatsapp_contact: payload.whatsapp_contact || '',
      is_u21: Boolean(payload.is_u21),
    };
    this.db.players.unshift(player);
    this.commit();
    return player;
  }

  setRegistrationStatus(playerId, status) {
    const p = this.db.players.find((x) => x.id === playerId);
    if (!p) return;
    p.reg_status = status;
    this.commit();
  }

  // ===== LIVE VIRTUAL-POINT AUCTION =====
  selectAuctionPlayer(playerId) {
    const t = this.getActiveTournament();
    const p = this.db.players.find((x) => x.id === playerId);
    if (!p) return;
    // Automatically restore an unsold player back into active pool when placed on block
    if (p.auction_status === 'unsold') {
      p.auction_status = 'pool';
    }
    const auc = this.getAuction(t.id);
    auc.active_player_id = p.id;
    auc.current_bid = Number(p.base_price) || Number(t.rules_json.base_price) || 1000;
    auc.leading_team_id = null;
    auc.status = 'live';
    auc.bid_history = [];
    auc.last_event = { type: 'ON_BLOCK', label: p.full_name, nonce: `blk_${Date.now()}` };
    this.commit();
  }

  restoreUnsoldPlayer(playerId) {
    const p = this.db.players.find((x) => x.id === playerId);
    if (!p) return false;
    p.auction_status = 'pool';
    const t = this.getActiveTournament();
    const auc = this.getAuction(t.id);
    if (auc.active_player_id === playerId && auc.status === 'unsold') {
      auc.status = 'live';
      auc.last_event = { type: 'REOPENED', label: `${p.full_name} restored to live bidding`, nonce: `reopen_${Date.now()}` };
    }
    this.commit();
    return true;
  }

  placeAuctionBid(teamId) {
    const t = this.getActiveTournament();
    const auc = this.getAuction(t.id);
    const p = this.db.players.find((x) => x.id === auc.active_player_id);
    const team = this.db.teams.find((x) => x.id === teamId);
    if (!p || !team || auc.status !== 'live') throw new Error('No active player on the auction block');

    const nextAmount = getNextBidAmount(auc.current_bid, p.base_price, Boolean(auc.leading_team_id), t.rules_json.bid_slabs);
    const check = validateBid(team, nextAmount, t.rules_json, auc.leading_team_id);
    if (!check.valid) throw new Error(check.reason);

    auc.bid_history.push({ prev_bid: auc.current_bid, prev_team_id: auc.leading_team_id, team_id: team.id, amount: nextAmount, ts: Date.now() });
    auc.current_bid = nextAmount;
    auc.leading_team_id = team.id;
    auc.last_event = { type: 'AUCTION_BID', label: `${team.short_code} bids ${nextAmount.toLocaleString()} pts`, nonce: `bid_${Date.now()}` };
    this.commit();
    return { team, amount: nextAmount };
  }

  /**
   * Smart Auction Undo:
   * - If active player was marked UNSOLD -> restores player to pool and reopens live bidding.
   * - If active player was marked SOLD -> refunds franchise purse & squad count and reopens bidding.
   * - If bidding is live -> pops the last bid from bid_history.
   */
  undoAuctionBid() {
    const t = this.getActiveTournament();
    const auc = this.getAuction(t.id);
    const p = this.db.players.find((x) => x.id === auc.active_player_id);

    if (auc.status === 'unsold' && p) {
      p.auction_status = 'pool';
      auc.status = 'live';
      auc.last_event = { type: 'REOPENED', label: `UNSOLD undone — ${p.full_name} back on block`, nonce: `undo_unsold_${Date.now()}` };
      this.commit();
      return { type: 'unsold', player: p };
    }

    if (auc.status === 'sold' && p) {
      const team = this.db.teams.find((x) => x.id === p.team_id);
      if (team) {
        team.purse_spent = Math.max(0, (team.purse_spent || 0) - (p.sold_price || 0));
        team.squad_count = Math.max(0, (team.squad_count || 0) - 1);
      }
      p.team_id = null;
      p.sold_price = 0;
      p.auction_status = 'pool';
      auc.status = 'live';
      auc.last_event = { type: 'REOPENED', label: `SOLD undone — ${p.full_name} back on block`, nonce: `undo_sold_${Date.now()}` };
      this.commit();
      return { type: 'sold', player: p };
    }

    if (!auc.bid_history?.length) return false;
    const last = auc.bid_history.pop();
    auc.current_bid = last.prev_bid;
    auc.leading_team_id = last.prev_team_id;
    auc.status = 'live';
    auc.last_event = { type: 'BID_UNDONE', label: 'Last bid undone', nonce: `undo_bid_${Date.now()}` };
    this.commit();
    return { type: 'bid' };
  }

  finalizeAuctionPlayer(outcome) {
    const t = this.getActiveTournament();
    const auc = this.getAuction(t.id);
    const p = this.db.players.find((x) => x.id === auc.active_player_id);
    if (!p) throw new Error('No player selected');
    if (auc.status !== 'live') throw new Error(`Player is already marked ${auc.status.toUpperCase()}. Click Undo first to reopen bidding.`);

    if (outcome === 'sold') {
      if (!auc.leading_team_id) throw new Error('At least one team must place a bid before marking SOLD');
      const team = this.db.teams.find((x) => x.id === auc.leading_team_id);
      p.team_id = team.id;
      p.sold_price = auc.current_bid;
      p.auction_status = 'sold';
      team.purse_spent += auc.current_bid;
      team.squad_count += 1;
      auc.status = 'sold';
      auc.last_event = { type: 'SOLD', label: `${p.full_name} SOLD to ${team.short_code} for ${auc.current_bid.toLocaleString()} PTS!`, nonce: `sold_${Date.now()}` };
    } else {
      p.auction_status = 'unsold';
      auc.status = 'unsold';
      auc.last_event = { type: 'UNSOLD', label: `${p.full_name} UNSOLD`, nonce: `unsold_${Date.now()}` };
    }
    this.commit();
  }

  // ===== MATCHES & BALL-BY-BALL EVENT LEDGER =====
  addMatches(newMatches) {
    const t = this.getActiveTournament();
    for (const m of newMatches) {
      const enriched = { ...m, tournament_id: t.id };
      this.db.matches.push(enriched);
      this.db.ballsByMatch[enriched.id] = [];
    }
    this.commit();
  }

  updateMatch(matchId, patch) {
    const m = this.db.matches.find((x) => x.id === matchId);
    if (!m) return;
    Object.assign(m, patch);
    this.commit();
  }

  async recordBall(matchId, ballInput) {
    const m = this.db.matches.find((x) => x.id === matchId);
    if (!m) return;
    if (!this.db.ballsByMatch[matchId]) this.db.ballsByMatch[matchId] = [];
    const ledger = this.db.ballsByMatch[matchId];
    const nextSeq = ledger.length ? Math.max(...ledger.map((b) => b.seq_no)) + 1 : 1;

    const ball = {
      seq_no: nextSeq,
      innings_no: ballInput.innings_no || m.current_innings || 1,
      striker_id: ballInput.striker_id,
      non_striker_id: ballInput.non_striker_id,
      bowler_id: ballInput.bowler_id,
      runs_bat: Number(ballInput.runs_bat) || 0,
      extras_type: ballInput.extras_type || null,
      extras_runs: Number(ballInput.extras_runs) || 0,
      wicket_json: ballInput.wicket_json || null,
      shot_zone: ballInput.shot_zone || null,
      commentary_text: ballInput.commentary_text || '',
      is_undone: false,
      created_at: new Date().toISOString(),
    };

    ledger.push(ball);
    if (m.status === 'scheduled') m.status = 'live';

    const state = this.getMatchComputed(matchId);
    if (state.is_match_over) {
      m.status = 'completed';
      m.winner_team_id = state.winner_team_id;
      m.result_summary = state.result_text;
    }

    this.commit();

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueOfflineBall(matchId, ball);
      await this.refreshOfflineCount();
    } else if (SUPABASE_CONFIG.enabled) {
      supaRest('match_balls', { method: 'POST', body: { match_id: matchId, ...ball } }).catch(async () => {
        await enqueueOfflineBall(matchId, ball);
        await this.refreshOfflineCount();
      });
    }
    return state;
  }

  undoLastBall(matchId) {
    const ledger = this.db.ballsByMatch[matchId] || [];
    for (let i = ledger.length - 1; i >= 0; i--) {
      if (!ledger[i].is_undone) {
        ledger[i].is_undone = true;
        const m = this.db.matches.find((x) => x.id === matchId);
        if (m && m.status === 'completed') { m.status = 'live'; m.winner_team_id = null; m.result_summary = ''; }
        this.commit();
        return true;
      }
    }
    return false;
  }

  startSecondInnings(matchId) {
    const m = this.db.matches.find((x) => x.id === matchId);
    if (!m) return;
    m.current_innings = 2;
    this.commit();
  }

  updateOverlay(matchId, patch) {
    const ov = this.getOverlay(matchId);
    Object.assign(ov, patch);
    this.commit();
  }

  getMatchComputed(matchId) {
    const m = this.db.matches.find((x) => x.id === matchId);
    if (!m) return null;
    const t = this.db.tournaments.find((x) => x.id === m.tournament_id) || this.getActiveTournament();
    const playersById = Object.fromEntries(this.db.players.map((p) => [p.id, p]));
    const teamsById = Object.fromEntries(this.db.teams.map((tm) => [tm.id, tm]));
    return computeMatchState(m, this.db.ballsByMatch[matchId] || [], playersById, teamsById, t.rules_json);
  }

  getLiveSnapshot(matchId) {
    const m = this.db.matches.find((x) => x.id === matchId);
    if (!m) return null;
    const state = this.getMatchComputed(matchId);
    const playersById = Object.fromEntries(this.db.players.map((p) => [p.id, p]));
    const teamsById = Object.fromEntries(this.db.teams.map((tm) => [tm.id, tm]));
    return buildLiveSnapshot(m, state, playersById, teamsById, this.getOverlay(matchId));
  }

  async refreshOfflineCount() {
    try {
      const items = await listOfflineBalls();
      this.offlineCount = items.length;
    } catch (_) { this.offlineCount = 0; }
  }

  async flushOfflineQueue() {
    const items = await listOfflineBalls();
    if (!items.length) return;
    for (const item of items) {
      if (SUPABASE_CONFIG.enabled) {
        try {
          await supaRest('match_balls', { method: 'POST', body: { match_id: item.match_id, ...item.payload } });
          await removeOfflineBall(item.queue_id);
        } catch (_) {}
      } else {
        await removeOfflineBall(item.queue_id);
      }
    }
    await this.refreshOfflineCount();
    this.emit();
  }
}

export const store = new CricPulseStore();
