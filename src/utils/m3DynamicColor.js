function hexToHsl(hex) {
  const clean = (hex || '#0B57D0').replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  const r = ((num >> 16) & 255) / 255, g = ((num >> 8) & 255) / 255, b = (num & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) { case r: h = (g - b) / d + (g < b ? 6 : 0); break; case g: h = (b - r) / d + 2; break; case b: h = (r - g) / d + 4; break; }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}
function hsl(h, s, l) { return `hsl(${((h % 360) + 360) % 360}deg ${Math.max(0, Math.min(100, s))}% ${Math.max(0, Math.min(100, l))}%)`; }

export function applyM3Theme(seedHex = '#0B57D0', mode = 'dark') {
  const { h, s } = hexToHsl(seedHex);
  const sat = Math.max(48, Math.min(86, s || 68));
  const secHue = (h + 28) % 360, terHue = (h + 150) % 360;
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);

  let tokens = {};
  if (mode === 'daylight') {
    tokens = {
      '--md-primary': '#003791', '--md-on-primary': '#FFFFFF', '--md-primary-container': '#D6E4FF', '--md-on-primary-container': '#001945',
      '--md-secondary': '#1B4332', '--md-on-secondary': '#FFFFFF', '--md-secondary-container': '#C7F9CC', '--md-on-secondary-container': '#081C15',
      '--md-tertiary': '#7C2D12', '--md-on-tertiary': '#FFFFFF', '--md-tertiary-container': '#FFEDD5', '--md-on-tertiary-container': '#431407',
      '--md-error': '#B00020', '--md-on-error': '#FFFFFF', '--md-error-container': '#FFDAD6', '--md-on-error-container': '#410002',
      '--md-surface': '#FFFFFF', '--md-on-surface': '#000000', '--md-on-surface-variant': '#1F2937',
      '--md-surface-container-lowest': '#FFFFFF', '--md-surface-container-low': '#F3F4F6', '--md-surface-container': '#E5E7EB',
      '--md-surface-container-high': '#D1D5DB', '--md-surface-container-highest': '#C7CDD6', '--md-outline': '#111827', '--md-outline-variant': '#6B7280',
    };
  } else if (mode === 'light') {
    tokens = {
      '--md-primary': hsl(h, sat, 40), '--md-on-primary': '#FFFFFF', '--md-primary-container': hsl(h, Math.min(90, sat + 10), 90), '--md-on-primary-container': hsl(h, sat, 14),
      '--md-secondary': hsl(secHue, 34, 42), '--md-on-secondary': '#FFFFFF', '--md-secondary-container': hsl(secHue, 42, 89), '--md-on-secondary-container': hsl(secHue, 40, 15),
      '--md-tertiary': hsl(terHue, 52, 38), '--md-on-tertiary': '#FFFFFF', '--md-tertiary-container': hsl(terHue, 68, 89), '--md-on-tertiary-container': hsl(terHue, 60, 14),
      '--md-error': '#BA1A1A', '--md-on-error': '#FFFFFF', '--md-error-container': '#FFDAD6', '--md-on-error-container': '#410002',
      '--md-surface': hsl(h, 16, 98), '--md-on-surface': hsl(h, 14, 11), '--md-on-surface-variant': hsl(h, 12, 34),
      '--md-surface-container-lowest': '#FFFFFF', '--md-surface-container-low': hsl(h, 18, 96), '--md-surface-container': hsl(h, 20, 93),
      '--md-surface-container-high': hsl(h, 22, 90), '--md-surface-container-highest': hsl(h, 24, 86), '--md-outline': hsl(h, 12, 48), '--md-outline-variant': hsl(h, 16, 80),
    };
  } else {
    tokens = {
      '--md-primary': hsl(h, Math.min(92, sat + 12), 76), '--md-on-primary': hsl(h, sat, 16), '--md-primary-container': hsl(h, sat, 28), '--md-on-primary-container': hsl(h, 92, 92),
      '--md-secondary': hsl(secHue, 36, 76), '--md-on-secondary': hsl(secHue, 36, 18), '--md-secondary-container': hsl(secHue, 32, 26), '--md-on-secondary-container': hsl(secHue, 50, 90),
      '--md-tertiary': hsl(terHue, 66, 74), '--md-on-tertiary': hsl(terHue, 58, 16), '--md-tertiary-container': hsl(terHue, 50, 26), '--md-on-tertiary-container': hsl(terHue, 85, 91),
      '--md-error': '#FFB4AB', '--md-on-error': '#690005', '--md-error-container': '#93000A', '--md-on-error-container': '#FFDAD6',
      '--md-surface': hsl(h, 18, 8), '--md-on-surface': hsl(h, 16, 92), '--md-on-surface-variant': hsl(h, 14, 72),
      '--md-surface-container-lowest': hsl(h, 20, 6), '--md-surface-container-low': hsl(h, 18, 11), '--md-surface-container': hsl(h, 18, 14),
      '--md-surface-container-high': hsl(h, 18, 18), '--md-surface-container-highest': hsl(h, 20, 23), '--md-outline': hsl(h, 12, 56), '--md-outline-variant': hsl(h, 16, 28),
    };
  }
  for (const [k, v] of Object.entries(tokens)) root.style.setProperty(k, v);
  root.style.setProperty('--md-seed-hex', seedHex);
}
