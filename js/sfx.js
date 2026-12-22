// Efectos de sonido sintetizados (sin archivos). Se pueden desactivar en el inicio.
let ctx = null;
let enabled = true;

export function setEnabled(v) { enabled = !!v; }

function ac() {
  if (!ctx) {
    // En iOS, "ambient" evita que los efectos corten la música de Spotify.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* no soportado */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', when = 0, gain = 0.18 } = {}) {
  if (!enabled) return;
  try {
    const c = ac();
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch { /* sin audio: no pasa nada */ }
}

const vibrate = (p) => { try { navigator.vibrate?.(p); } catch { /* */ } };

export const buzz = () => { tone(180, 0.4, { type: 'sawtooth', gain: 0.25 }); vibrate(150); };
export const timeout = () => { tone(330, 0.18, { type: 'square', gain: 0.1 }); tone(220, 0.35, { type: 'square', when: 0.18, gain: 0.1 }); vibrate([80, 60, 80]); };
export const good = () => { tone(660, 0.12); tone(990, 0.25, { when: 0.12 }); };
export const bad = () => { tone(260, 0.3, { type: 'triangle' }); };
export const win = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'triangle', when: i * 0.14 }));
export const unlock = () => { if (enabled) ac(); };
