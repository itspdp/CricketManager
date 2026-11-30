let audioCtx = null;
function getCtx() {
  if (!audioCtx && typeof window !== 'undefined') {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}
function playTone(freq, duration = 0.14, type = 'sine', gainVal = 0.15, delay = 0) {
  const ctx = getCtx(); if (!ctx) return;
  const now = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainVal, now); gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain); gain.connect(ctx.destination); osc.start(now); osc.stop(now + duration);
}
export const soundFx = {
  bid() { playTone(587.33, 0.09, 'triangle', 0.14, 0); playTone(880, 0.12, 'triangle', 0.12, 0.06); },
  tick() { playTone(960, 0.05, 'sine', 0.08, 0); },
  gavelSold() { playTone(180, 0.12, 'square', 0.18, 0); playTone(523.25, 0.16, 'triangle', 0.18, 0.1); playTone(659.25, 0.16, 'triangle', 0.18, 0.2); playTone(1046.5, 0.35, 'triangle', 0.2, 0.3); },
  boundary() { playTone(523.25, 0.12, 'triangle', 0.14, 0); playTone(783.99, 0.22, 'triangle', 0.16, 0.1); },
  wicket() { playTone(320, 0.22, 'sawtooth', 0.14, 0); playTone(210, 0.3, 'sawtooth', 0.16, 0.16); },
};
