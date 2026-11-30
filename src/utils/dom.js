export function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
export function fmtNum(n) { return Number(n || 0).toLocaleString('en-IN'); }
export function initials(name = '') {
  return String(name).trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'P';
}
export function showToast(msg, duration = 2800) {
  let stack = document.getElementById('toast-stack');
  if (!stack) { stack = document.createElement('div'); stack.id = 'toast-stack'; stack.className = 'toast-stack'; document.body.appendChild(stack); }
  const el = document.createElement('div'); el.className = 'toast-item'; el.textContent = msg; stack.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(-8px)'; setTimeout(() => el.remove(), 220); }, duration);
}
export function openModal(title, bodyHtml, onMount = null) {
  closeModal();
  const backdrop = document.createElement('div'); backdrop.id = 'cricpulse-modal'; backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<div class="modal-dialog" role="dialog" aria-modal="true"><div class="section-head"><h2>${esc(title)}</h2><button class="m3-btn m3-btn-outlined m3-btn-sm" id="modal-close-btn" type="button">Close</button></div><div id="modal-body">${bodyHtml}</div></div>`;
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
  document.body.appendChild(backdrop);
  backdrop.querySelector('#modal-close-btn').addEventListener('click', closeModal);
  if (onMount) onMount(backdrop.querySelector('#modal-body'), closeModal);
}
export function closeModal() { const el = document.getElementById('cricpulse-modal'); if (el) el.remove(); }
