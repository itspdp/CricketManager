import { store } from '../data/store.js';
import { esc, showToast, initials } from '../utils/dom.js';
import { compressImageToWebP } from '../utils/imageCompressor.js';
import { renderQrToCanvas } from '../utils/qrCode.js';
import { downloadPlayerIdCard } from '../utils/canvasPosters.js';

let activeTab = 'form';
let pendingAvatarUrl = '';
let pendingReceiptUrl = '';

export function renderRegistrationView(container) {
  const t = store.getActiveTournament();
  const upi = t.upi_config_json || {};
  const players = store.getPlayers();
  const teamsById = Object.fromEntries(store.getTeams().map((tm) => [tm.id, tm]));
  const pending = players.filter((p) => p.reg_status === 'pending');
  const approved = players.filter((p) => p.reg_status === 'approved');

  const upiLink = `upi://pay?pa=${encodeURIComponent(upi.upi_id || 'committee@upi')}&pn=${encodeURIComponent(upi.payee_name || t.name)}&am=${encodeURIComponent(upi.entry_fee || 300)}&cu=INR&tn=${encodeURIComponent(t.short_name + ' Entry Fee')}`;

  container.innerHTML = `
    <div class="flex-between">
      <div>
        <h2>Player Registration & Zero-Fee UPI Desk</h2>
        <p class="muted" style="margin:4px 0 0;">Client-side WebP compression (&lt;25 KB), offline UPI QR generator, UTR duplicate guard &amp; PNG ID Card engine.</p>
      </div>
      <div class="m3-segmented">
        <button class="m3-seg-btn ${activeTab === 'form' ? 'active' : ''}" data-reg-tab="form">Register Player</button>
        <button class="m3-seg-btn ${activeTab === 'queue' ? 'active' : ''}" data-reg-tab="queue">Verify Queue (${pending.length})</button>
        <button class="m3-seg-btn ${activeTab === 'directory' ? 'active' : ''}" data-reg-tab="directory">Approved (${approved.length})</button>
      </div>
    </div>

    ${activeTab === 'form' ? `
      <div class="grid-2">
        <form id="player-reg-form" class="m3-card">
          <h3>Applicant Details</h3>
          <div class="field-grid mt-12">
            <div class="m3-field"><label>Full Name *</label><input class="m3-input" name="full_name" required placeholder="e.g. Rohit Deshmukh" /></div>
            <div class="m3-field"><label>WhatsApp / Mobile *</label><input class="m3-input" name="whatsapp_contact" required placeholder="10-digit number" /></div>
            <div class="m3-field"><label>City / Village *</label><input class="m3-input" name="city" required placeholder="e.g. Amla" /></div>
            <div class="m3-field"><label>Date of Birth</label><input class="m3-input" type="date" name="dob" /></div>
            <div class="m3-field"><label>Playing Role</label>
              <select class="m3-select" name="primary_role">
                <option>All-Rounder</option><option>Batter</option><option>Bowler</option><option>Wicket-Keeper</option>
              </select>
            </div>
            <div class="m3-field"><label>Batting Style</label>
              <select class="m3-select" name="batting_style"><option>Right-Hand Bat</option><option>Left-Hand Bat</option></select>
            </div>
            <div class="m3-field"><label>Bowling Style</label>
              <select class="m3-select" name="bowling_style">
                <option>Right-Arm Medium</option><option>Right-Arm Fast</option><option>Right-Arm Offbreak</option>
                <option>Leg Break</option><option>Left-Arm Fast</option><option>Left-Arm Orthodox</option><option>None</option>
              </select>
            </div>
            <div class="m3-field"><label>Auction Category</label>
              <select class="m3-select" name="auction_set"><option>Category B</option><option>Category A</option><option>Icon</option><option>Category C</option></select>
            </div>
          </div>

          <div class="field-grid mt-12">
            <div class="m3-field">
              <label>Player Photo (Auto-Compressed to WebP)</label>
              <input class="m3-input" type="file" accept="image/*" id="reg-avatar-input" />
              <span class="muted" id="avatar-info" style="font-size:0.75rem;">Target: 400x400 WebP (&lt;25 KB)</span>
            </div>
            <div class="m3-field">
              <label>Payment Receipt Screenshot (WebP)</label>
              <input class="m3-input" type="file" accept="image/*" id="reg-receipt-input" />
              <span class="muted" id="receipt-info" style="font-size:0.75rem;">Auto-resized to 800px WebP</span>
            </div>
          </div>

          <div class="field-grid mt-12">
            <div class="m3-field">
              <label>12-Digit UPI UTR / Ref No. * (Duplicate-Blocked)</label>
              <input class="m3-input tabular" name="utr_number" required placeholder="e.g. 429811223344" minlength="6" />
            </div>
            <div class="m3-field" style="justify-content:center;">
              <label><input type="checkbox" name="is_u21" /> Under-21 Youth Quota Player</label>
            </div>
          </div>

          <div class="mt-16">
            <button class="m3-btn m3-btn-filled" type="submit">Submit Registration for Verification</button>
          </div>
        </form>

        <div class="m3-card" style="display:flex; flex-direction:column; align-items:center; text-align:center; justify-content:center;">
          <span class="badge">Zero Payment Gateway Fees</span>
          <h3 class="mt-8">Scan &amp; Pay Entry Fee: ₹${esc(upi.entry_fee || 300)}</h3>
          <p class="muted" style="font-size:0.86rem;">Payee: <strong>${esc(upi.payee_name)}</strong> (${esc(upi.upi_id)})</p>
          <div style="background:#fff; padding:14px; border-radius:20px; margin:12px 0;">
            <canvas id="upi-qr-canvas"></canvas>
          </div>
          <a class="m3-btn m3-btn-tonal" href="${esc(upiLink)}">Open in PhonePe / GPay / Paytm</a>
          <p class="muted mt-12" style="font-size:0.78rem; max-width:340px;">
            After payment, copy your 12-digit UTR number into the form. Our database enforces a unique UTR index per tournament to block reused screenshots.
          </p>
        </div>
      </div>
    ` : ''}

    ${activeTab === 'queue' ? `
      <div class="m3-card">
        <h3>Organizer UPI Verification Queue (${pending.length} Pending)</h3>
        ${pending.length === 0 ? '<p class="muted mt-12">All caught up! Zero pending registrations.</p>' : `
          <div class="grid-2 mt-12">
            ${pending.map((p) => {
              const waText = encodeURIComponent(`Hello ${p.full_name}! Your registration for ${t.name} (Code: ${p.public_code}) is APPROVED! See you at the auction.`);
              const waPhone = String(p.whatsapp_contact || '').replace(/[^0-9]/g, '');
              return `
                <div class="m3-card-low">
                  <div class="flex-between">
                    <div class="flex-row">
                      <div class="avatar">${p.avatar_url ? `<img src="${esc(p.avatar_url)}" class="avatar"/>` : esc(initials(p.full_name))}</div>
                      <div>
                        <strong>${esc(p.full_name)}</strong>
                        <div class="muted" style="font-size:0.78rem;">${esc(p.primary_role)} • ${esc(p.city)} • ${esc(p.public_code)}</div>
                      </div>
                    </div>
                    <span class="badge">UTR: ${esc(p.utr_number)}</span>
                  </div>
                  ${p.receipt_url ? `<img src="${esc(p.receipt_url)}" style="width:100%;max-height:180px;object-fit:contain;border-radius:12px;margin-top:10px;background:#000;" />` : ''}
                  <div class="flex-row mt-12">
                    <button class="m3-btn m3-btn-filled m3-btn-sm" data-approve="${esc(p.id)}">Approve</button>
                    <button class="m3-btn m3-btn-danger m3-btn-sm" data-reject="${esc(p.id)}">Reject</button>
                    <button class="m3-btn m3-btn-outlined m3-btn-sm" data-idcard="${esc(p.id)}">PNG ID Card</button>
                    ${waPhone ? `<a class="m3-btn m3-btn-tonal m3-btn-sm" target="_blank" rel="noopener" href="https://wa.me/${esc(waPhone)}?text=${waText}">WhatsApp</a>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    ` : ''}

    ${activeTab === 'directory' ? `
      <div class="m3-card">
        <h3>Approved Tournament Players (${approved.length})</h3>
        <div class="table-wrap mt-12">
          <table class="m3-table">
            <thead><tr><th>Player</th><th>Role</th><th>Set</th><th>Status</th><th>Franchise</th><th>ID Pass</th></tr></thead>
            <tbody>
              ${approved.slice(0, 40).map((p) => {
                const tm = teamsById[p.team_id];
                return `
                  <tr>
                    <td><strong>${esc(p.full_name)}</strong> <span class="muted">${esc(p.public_code)}</span></td>
                    <td>${esc(p.primary_role)}</td>
                    <td><span class="badge">${esc(p.auction_set)}</span></td>
                    <td><span class="badge">${esc(p.auction_status)}</span></td>
                    <td>${tm ? `<strong style="color:${esc(tm.primary_color)}">${esc(tm.short_code)}</strong>` : '<span class="muted">Pool</span>'}</td>
                    <td><button class="m3-btn m3-btn-outlined m3-btn-sm" data-idcard="${esc(p.id)}">Download PNG</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : ''}
  `;

  container.querySelectorAll('[data-reg-tab]').forEach((b) => {
    b.addEventListener('click', () => { activeTab = b.dataset.regTab; renderRegistrationView(container); });
  });

  const qrCanvas = container.querySelector('#upi-qr-canvas');
  if (qrCanvas) renderQrToCanvas(qrCanvas, upiLink, 210);

  const avInput = container.querySelector('#reg-avatar-input');
  if (avInput) {
    avInput.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const res = await compressImageToWebP(f, { maxWidth: 400, maxHeight: 400, squareCrop: true, quality: 0.72 });
      pendingAvatarUrl = res.dataUrl;
      container.querySelector('#avatar-info').textContent = `Compressed: ${res.width}x${res.height} WebP (${res.approxKB} KB)`;
    });
  }

  const rcInput = container.querySelector('#reg-receipt-input');
  if (rcInput) {
    rcInput.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const res = await compressImageToWebP(f, { maxWidth: 800, maxHeight: 1200, squareCrop: false, quality: 0.72 });
      pendingReceiptUrl = res.dataUrl;
      container.querySelector('#receipt-info').textContent = `Receipt compressed: ${res.approxKB} KB WebP`;
    });
  }

  const form = container.querySelector('#player-reg-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        store.registerPlayer({
          full_name: fd.get('full_name'),
          whatsapp_contact: fd.get('whatsapp_contact'),
          city: fd.get('city'),
          dob: fd.get('dob'),
          primary_role: fd.get('primary_role'),
          batting_style: fd.get('batting_style'),
          bowling_style: fd.get('bowling_style'),
          auction_set: fd.get('auction_set'),
          utr_number: fd.get('utr_number'),
          is_u21: fd.get('is_u21') === 'on',
          avatar_url: pendingAvatarUrl,
          receipt_url: pendingReceiptUrl,
        });
        pendingAvatarUrl = '';
        pendingReceiptUrl = '';
        showToast('Player submitted! Review in Verify Queue.');
        activeTab = 'queue';
        renderRegistrationView(container);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  container.querySelectorAll('[data-approve]').forEach((b) => {
    b.addEventListener('click', () => { store.setRegistrationStatus(b.dataset.approve, 'approved'); showToast('Player approved & added to Auction Pool!'); });
  });
  container.querySelectorAll('[data-reject]').forEach((b) => {
    b.addEventListener('click', () => { store.setRegistrationStatus(b.dataset.reject, 'rejected'); showToast('Registration rejected.'); });
  });
  container.querySelectorAll('[data-idcard]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = players.find((x) => x.id === b.dataset.idcard);
      if (p) downloadPlayerIdCard(p, t, teamsById[p.team_id]);
    });
  });
}
