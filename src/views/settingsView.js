import { store } from '../data/store.js';
import { esc, showToast } from '../utils/dom.js';

export function renderSettingsView(container) {
  const t = store.getActiveTournament();
  const r = t.rules_json;
  const u = t.upi_config_json;

  container.innerHTML = `
    <div class="flex-between">
      <div>
        <h2>Tournament Rules, Dynamic Theme &amp; Tenant Settings</h2>
        <p class="muted" style="margin:4px 0 0;">Pick any Brand Seed Color to derive the entire Material 3 Expressive palette live.</p>
      </div>
      <button class="m3-btn m3-btn-danger m3-btn-sm" id="reset-demo-btn">Reset Demo Data</button>
    </div>

    <div class="grid-2">
      <form id="theme-rules-form" class="m3-card">
        <h3>Identity &amp; Match Rules</h3>
        <div class="field-grid mt-12">
          <div class="m3-field"><label>Tournament Name</label><input class="m3-input" name="name" value="${esc(t.name)}" /></div>
          <div class="m3-field"><label>Location</label><input class="m3-input" name="location" value="${esc(t.location)}" /></div>
          <div class="m3-field"><label>Material 3 Brand Seed Color</label><input class="m3-input" type="color" name="theme_seed_hex" value="${esc(t.theme_seed_hex)}" style="height:46px;padding:4px;" /></div>
          <div class="m3-field"><label>Overs Per Innings</label><input class="m3-input tabular" type="number" name="overs_per_innings" value="${esc(r.overs_per_innings)}" min="1" max="50" /></div>
          <div class="m3-field"><label>Balls Per Over</label><input class="m3-input tabular" type="number" name="balls_per_over" value="${esc(r.balls_per_over)}" min="4" max="8" /></div>
          <div class="m3-field"><label>Min / Max Squad Size</label>
            <div class="flex-row">
              <input class="m3-input tabular" type="number" name="min_squad_size" value="${esc(r.min_squad_size)}" style="width:45%;" />
              <input class="m3-input tabular" type="number" name="max_squad_size" value="${esc(r.max_squad_size)}" style="width:45%;" />
            </div>
          </div>
          <div class="m3-field"><label>Auction Base Price (Pts)</label><input class="m3-input tabular" type="number" name="base_price" value="${esc(r.base_price)}" /></div>
        </div>
        <button class="m3-btn m3-btn-filled mt-16" type="submit">Save Rules &amp; Apply Theme</button>
      </form>

      <form id="upi-settings-form" class="m3-card">
        <h3>Zero-Fee UPI Registration Config</h3>
        <div class="field-grid mt-12">
          <div class="m3-field"><label>Organizer Payee Name</label><input class="m3-input" name="payee_name" value="${esc(u.payee_name)}" /></div>
          <div class="m3-field"><label>Organizer UPI ID (VPA)</label><input class="m3-input" name="upi_id" value="${esc(u.upi_id)}" /></div>
          <div class="m3-field"><label>Player Entry Fee (INR)</label><input class="m3-input tabular" type="number" name="entry_fee" value="${esc(u.entry_fee)}" /></div>
          <div class="m3-field"><label>Read-Only OBS API Token</label><input class="m3-input" name="api_read_token" value="${esc(t.api_read_token)}" /></div>
        </div>
        <button class="m3-btn m3-btn-tonal mt-16" type="submit">Update UPI &amp; API Token</button>
      </form>
    </div>
  `;

  container.querySelector('#theme-rules-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.updateTournament({ name: fd.get('name'), location: fd.get('location'), theme_seed_hex: fd.get('theme_seed_hex') });
    store.updateTournamentRules({
      overs_per_innings: Number(fd.get('overs_per_innings')) || 6,
      balls_per_over: Number(fd.get('balls_per_over')) || 6,
      min_squad_size: Number(fd.get('min_squad_size')) || 11,
      max_squad_size: Number(fd.get('max_squad_size')) || 15,
      base_price: Number(fd.get('base_price')) || 1000,
    });
    showToast('Tournament theme & rules updated!');
  });

  container.querySelector('#upi-settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.updateUpiConfig({ payee_name: fd.get('payee_name'), upi_id: fd.get('upi_id'), entry_fee: Number(fd.get('entry_fee')) || 300 });
    store.updateTournament({ api_read_token: fd.get('api_read_token') });
    showToast('UPI & OBS API config saved!');
  });

  container.querySelector('#reset-demo-btn').addEventListener('click', () => {
    store.resetDemo();
    showToast('Demo tournament dataset restored.');
  });
}
