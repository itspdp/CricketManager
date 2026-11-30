import { store } from './data/store.js';
import { applyM3Theme } from './utils/m3DynamicColor.js';
import { esc } from './utils/dom.js';
import { renderHubView } from './views/hubView.js';
import { renderRegistrationView } from './views/registrationView.js';
import { renderAuctionView } from './views/auctionView.js';
import { renderFixturesView } from './views/fixturesView.js';
import { renderScorerView } from './views/scorerView.js';
import { renderStatsView } from './views/statsView.js';
import { renderObsStudioView } from './views/obsStudioView.js';
import { renderSettingsView } from './views/settingsView.js';

const NAV_ITEMS = [
  { id: 'hub', label: 'Hub', icon: '🏏' },
  { id: 'scorer', label: 'Scorer', icon: '⚡' },
  { id: 'auction', label: 'Auction', icon: '🔨' },
  { id: 'fixtures', label: 'Matches', icon: '📅' },
  { id: 'stats', label: 'Stats', icon: '📊' },
  { id: 'register', label: 'Register', icon: '📝' },
  { id: 'obs', label: 'OBS API', icon: '📡' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
];

function parseHashRoute() {
  const raw = (window.location.hash || '#hub').replace(/^#/, '');
  const [routePart, queryPart = ''] = raw.split('?');
  const route = NAV_ITEMS.some((n) => n.id === routePart) ? routePart : 'hub';
  const params = new URLSearchParams(queryPart);
  const urlParams = new URLSearchParams(window.location.search);
  const standalone = params.get('standalone') === '1' || urlParams.get('standalone') === '1';
  return { route, params, standalone };
}

let routeState = parseHashRoute();

function navigate(route, queryStr = '') {
  const nextHash = queryStr ? `#${route}?${queryStr}` : `#${route}`;
  if (window.location.hash !== nextHash) {
    window.location.hash = nextHash;
  } else {
    routeState = parseHashRoute();
    renderApp();
  }
}

function renderApp() {
  routeState = parseHashRoute();
  const currentRoute = routeState.route;
  const isStandalone = routeState.standalone;
  const t = store.getActiveTournament();
  applyM3Theme(t.theme_seed_hex, store.db.ui.theme_mode || 'dark');

  const root = document.getElementById('app');

  if (isStandalone) {
    root.innerHTML = `
      <div class="app-shell" style="display:block;">
        <main class="view-container" id="view-outlet" style="max-width:1920px; padding:20px;"></main>
      </div>
    `;
  } else {
    root.innerHTML = `
      <div class="app-shell">
        <aside class="nav-rail" aria-label="Main Navigation">
          <div class="nav-rail-brand">
            <span>🏏</span>
            <span class="nav-rail-label">CricPulse OS</span>
          </div>
          ${NAV_ITEMS.map((item) => `
            <button type="button" class="nav-rail-item ${currentRoute === item.id ? 'active' : ''}" data-route="${item.id}" title="${item.label}">
              <span style="font-size:1.15rem;">${item.icon}</span>
              <span class="nav-rail-label">${item.label}</span>
            </button>
          `).join('')}
        </aside>

        <div class="app-main">
          <header class="top-bar">
            <div class="top-bar-title">
              <span class="badge badge-live">OS</span>
              <h1>${esc(t.name)}</h1>
            </div>
            <div class="top-bar-actions">
              <button type="button" class="m3-btn m3-btn-outlined m3-btn-sm" id="theme-cycle-btn">
                Theme: ${esc((store.db.ui.theme_mode || 'dark').toUpperCase())}
              </button>
              <button type="button" class="m3-btn m3-btn-tonal m3-btn-sm" id="sound-toggle-btn">
                Sound: ${store.db.ui.sound_enabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </header>

          <main class="view-container" id="view-outlet"></main>
        </div>

        <nav class="mobile-dock" aria-label="Mobile Navigation">
          ${NAV_ITEMS.slice(0, 6).map((item) => `
            <button type="button" class="dock-btn ${currentRoute === item.id ? 'active' : ''}" data-route="${item.id}">
              <span style="font-size:1.1rem;">${item.icon}</span>
              <span>${item.label}</span>
            </button>
          `).join('')}
        </nav>
      </div>
    `;

    root.querySelectorAll('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.route));
    });

    root.querySelector('#theme-cycle-btn').addEventListener('click', () => {
      const order = ['dark', 'light', 'daylight'];
      const next = order[(order.indexOf(store.db.ui.theme_mode || 'dark') + 1) % order.length];
      store.setThemeMode(next);
    });

    root.querySelector('#sound-toggle-btn').addEventListener('click', () => {
      store.db.ui.sound_enabled = !store.db.ui.sound_enabled;
      store.commit();
    });
  }

  const outlet = root.querySelector('#view-outlet');
  switch (currentRoute) {
    case 'register': renderRegistrationView(outlet, navigate); break;
    case 'auction': renderAuctionView(outlet, navigate, routeState); break;
    case 'fixtures': renderFixturesView(outlet, navigate); break;
    case 'scorer': renderScorerView(outlet, navigate); break;
    case 'stats': renderStatsView(outlet, navigate); break;
    case 'obs': renderObsStudioView(outlet, navigate); break;
    case 'settings': renderSettingsView(outlet, navigate); break;
    default: renderHubView(outlet, navigate); break;
  }
}

store.subscribe(renderApp);
window.addEventListener('hashchange', () => {
  routeState = parseHashRoute();
  renderApp();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

renderApp();
