// Controlador + vistas. Une el motor (engine.js), el tema y el reproductor.
import { THEMES, getTheme } from '../themes/index.js';
import { ONLY_THEME } from './config.js';
import { Game } from './engine.js';
import { joinFieldNames } from './theme.js';
import { SpotifyPlayer, SilentPlayer } from './players.js';
import { Countdown } from './timer.js';
import * as spotify from './spotify.js';
import * as sfx from './sfx.js';

const $app = document.getElementById('app');
const $overlay = document.getElementById('overlay');

// ---- almacenamiento local -------------------------------------------------------
const store = {
  get(k, d) { try { const v = localStorage.getItem(`gtg.${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem(`gtg.${k}`, JSON.stringify(v)); },
  del(k) { localStorage.removeItem(`gtg.${k}`); },
};

// ---- estado de la UI ------------------------------------------------------------
const S = {
  screen: 'home',                                      // home | game
  themeId: ONLY_THEME || store.get('theme', THEMES[0].id),
  teams: store.get('teams', ['Equipo A', 'Equipo B']),
  target: store.get('target', null),                   // null = el del tema
  practice: store.get('practice', false),
  sounds: store.get('sounds', true),
  deviceId: store.get('device', ''),
  devices: [],
  devicesLoading: false,
  message: '',                                         // mensajes en el inicio
  game: null,
  player: null,
  timer: null,
  info: null,                                          // datos del track de Spotify (portada, etc.)
  error: '',
  judgeSel: {},
  menu: false,
};
sfx.setEnabled(S.sounds);

const theme = () => getTheme(S.themeId);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const teamColor = (i) => `var(--team-${i})`;

function applyTheme() {
  const t = theme();
  document.documentElement.style.setProperty('--primary', t.colors.primary);
  document.documentElement.style.setProperty('--accent', t.colors.accent);
  document.title = t.title;
}

// ---- render ---------------------------------------------------------------------
function render() {
  applyTheme();
  $app.innerHTML = S.screen === 'home' ? viewHome() : viewGame();
  $overlay.innerHTML = S.menu ? viewMenu() : '';
  $overlay.classList.toggle('open', S.menu);
}

function viewHome() {
  const t = theme();
  const saved = store.get('game', null);
  const clientId = spotify.getClientId();
  const logged = spotify.isLoggedIn();
  const canStart = S.practice || logged;
  const target = S.target || t.rules.targetScore || 20;

  const themePicker = ONLY_THEME ? '' : `
    <section class="card">
      <h3>Elige el juego</h3>
      <div class="themes">
        ${THEMES.map((th) => `
          <button class="theme ${th.id === t.id ? 'on' : ''}" data-act="theme" data-id="${th.id}" style="--tc:${th.colors.primary}">
            <span class="emoji">${th.emoji}</span>
            <span><strong>${esc(th.title)}</strong><small>${esc(th.subtitle)} · ${th.tracks.length} canciones</small></span>
          </button>`).join('')}
      </div>
    </section>`;

  let spotifyBox;
  if (!clientId) {
    spotifyBox = `
      <p class="muted">Pega el <b>Client ID</b> de tu app de Spotify (ver README). Usa esta Redirect URI en el Dashboard:</p>
      <code class="copy">${esc(spotify.redirectUri())}</code>
      <div class="row"><input id="clientId" placeholder="Client ID" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button class="btn" data-act="saveClientId">Guardar</button></div>`;
  } else if (!logged) {
    spotifyBox = `
      <button class="btn spotify" data-act="login">Conectar con Spotify</button>
      <p class="muted small">Necesitas Spotify Premium. <a href="#" data-act="clearClientId">Cambiar Client ID</a></p>`;
  } else {
    spotifyBox = `
      <p class="ok">✓ Conectado a Spotify</p>
      <label class="lbl">¿Dónde suena la música?</label>
      <div class="row">
        <select id="device">
          <option value="">Automático (dispositivo activo)</option>
          ${S.devices.map((d) => `<option value="${esc(d.id)}" ${d.id === S.deviceId ? 'selected' : ''}>${esc(d.name)} · ${esc(d.type)}${d.is_active ? ' ▶' : ''}</option>`).join('')}
        </select>
        <button class="btn icon" data-act="devices" title="Actualizar">${S.devicesLoading ? '…' : '↻'}</button>
      </div>
      <p class="muted small">Abre Spotify en el celular o parlante para que aparezca. <a href="#" data-act="logout">Desconectar</a></p>`;
  }

  return `
    <div class="home">
      <header class="hero">
        <div class="logo">${t.emoji}</div>
        <h1>${esc(t.title)}</h1>
        <p>${esc(t.subtitle)}</p>
      </header>
      ${saved && saved.themeId === t.id ? `
        <button class="btn primary big" data-act="resume">▶ Continuar partida
          <small>${saved.teams.map((x) => `${esc(x.name)} ${x.score}`).join(' · ')}</small></button>` : ''}
      ${themePicker}
      <section class="card">
        <h3>Equipos</h3>
        ${S.teams.map((n, i) => `
          <div class="team-input" style="--c:${teamColor(i)}"><span class="dot"></span>
          <input data-team="${i}" value="${esc(n)}" maxlength="18"></div>`).join('')}
        <label class="lbl">Se juega hasta</label>
        <div class="stepper">
          <button class="btn icon" data-act="target" data-d="-5">−</button>
          <span><b>${target}</b> puntos</span>
          <button class="btn icon" data-act="target" data-d="5">+</button>
        </div>
      </section>
      <section class="card">
        <h3>Música</h3>
        ${spotifyBox}
        <label class="check"><input type="checkbox" id="practice" ${S.practice ? 'checked' : ''}>
          Modo práctica (sin Spotify: sólo temporizador)</label>
        <label class="check"><input type="checkbox" id="sounds" ${S.sounds ? 'checked' : ''}> Efectos de sonido</label>
      </section>
      ${S.message ? `<p class="msg">${esc(S.message)}</p>` : ''}
      <button class="btn primary big" data-act="start" ${canStart ? '' : 'disabled'}>¡Empezar partida!</button>
      ${canStart ? '' : '<p class="muted center small">Conecta Spotify o activa el modo práctica.</p>'}
      <details class="rules"><summary>¿Cómo se juega?</summary>${rulesHtml()}</details>
    </div>`;
}

function rulesHtml() {
  const t = theme();
  const r = { ...t.rules };
  const clip = r.clipSeconds ?? 20;
  const steal = r.stealSeconds ?? 5;
  return `<ol>
    <li>Los equipos se turnan. Suena un fragmento de una canción.</li>
    <li>El equipo en turno tiene <b>${clip} s</b> para apretar el botón y decir ${joinFieldNames(t, 'y')}.</li>
    <li>Gana <b>1 punto</b> por cada acierto (${t.fields.map((f) => esc(f.label.toLowerCase())).join(', ')}).</li>
    <li>Si no acierta nada (o se acaba el tiempo), el otro equipo tiene <b>${steal} s de robo</b>:
        si acierta ${joinFieldNames(t)}, gana 1 punto.</li>
    <li>Gana el primer equipo en llegar a la meta.</li>
  </ol>`;
}

function viewGame() {
  const g = S.game;
  const t = g.theme;
  const highlighted = ['stealIntro', 'steal', 'stealJudge'].includes(g.phase) ? g.stealIndex
    : g.phase === 'over' ? -1 : g.turn;
  const scores = `
    <header class="scores">
      ${g.teams.map((tm, i) => `
        <div class="score ${i === highlighted ? 'on' : ''}" style="--c:${teamColor(i)}">
          <span class="name">${esc(tm.name)}</span>
          <span class="pts">${tm.score}</span>
          <span class="bar"><i style="width:${Math.min(100, (tm.score / g.rules.targetScore) * 100)}%"></i></span>
        </div>`).join('')}
      <button class="menu-btn" data-act="menu" aria-label="Menú">⋯</button>
    </header>
    <div class="sub">${t.emoji} Ronda ${Math.max(1, g.round)} · a ${g.rules.targetScore} puntos</div>`;
  return `<div class="game">${scores}<div class="stage">${S.error ? viewError() : viewPhase()}</div></div>`;
}

function ring(seconds, color) {
  return `
    <div class="ring" style="--c:${color}">
      <svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/>
      <circle class="fg" id="ringfg" cx="60" cy="60" r="54" pathLength="100"/></svg>
      <span id="ringnum">${seconds}</span>
    </div>`;
}

function peek() {
  const tr = S.game.track;
  return `
    <div class="peek" data-peek>
      <span class="peek-hint">👁 Mantén presionado para ver la respuesta</span>
      <span class="peek-answer">${S.game.theme.fields.map((f) => `<b>${esc(tr[f.key])}</b>`).join('<br>')}</span>
    </div>`;
}

function viewPhase() {
  const g = S.game;
  const t = g.theme;
  const A = g.turn;
  const B = g.stealIndex;
  const ta = esc(g.activeTeam.name);
  const tb = esc(g.stealTeam.name);

  switch (g.phase) {
    case 'intro':
      return `
        <div class="center-col">
          <p class="kicker">Turno de</p>
          <h2 class="team-title" style="color:${teamColor(A)}">${ta}</h2>
          <p class="muted">${g.rules.clipSeconds} segundos para adivinar ${joinFieldNames(t, 'y')}.</p>
          <button class="btn primary big play" data-act="play" style="--c:${teamColor(A)}">▶ Reproducir</button>
        </div>`;

    case 'loading':
      return `<div class="center-col"><div class="spinner"></div><p class="muted">Buscando la canción…</p></div>`;

    case 'clip':
      return `
        <div class="center-col">
          <p class="kicker">Escuchando… <span style="color:${teamColor(A)}">${ta}</span></p>
          ${ring(g.rules.clipSeconds, teamColor(A))}
          <button class="buzz" data-buzz style="--c:${teamColor(A)}">¡LO SÉ!<small>${ta}</small></button>
          <button class="link" data-act="passMain">Pasar → robo</button>
        </div>`;

    case 'judge': {
      const sel = S.judgeSel;
      const allSet = t.fields.every((f) => typeof sel[f.key] === 'boolean');
      const pts = t.fields.filter((f) => sel[f.key]).length * g.rules.pointsPerField;
      return `
        <div class="center-col">
          <h2><span style="color:${teamColor(A)}">${ta}</span> responde</h2>
          <p class="muted">Que digan ${joinFieldNames(t, 'y')}. ¿Acertaron?</p>
          ${t.fields.map((f) => `
            <div class="judge-row">
              <span>${esc(f.label)}</span>
              <div class="yn">
                <button class="${sel[f.key] === true ? 'yes on' : 'yes'}" data-act="sel" data-key="${f.key}" data-v="1">✓ Sí</button>
                <button class="${sel[f.key] === false ? 'no on' : 'no'}" data-act="sel" data-key="${f.key}" data-v="0">✗ No</button>
              </div>
            </div>`).join('')}
          ${peek()}
          <button class="btn primary big" data-act="confirmJudge" ${allSet ? '' : 'disabled'}>Confirmar${allSet ? ` (+${pts})` : ''}</button>
        </div>`;
    }

    case 'stealIntro':
      return `
        <div class="center-col">
          <p class="kicker">${g.result.main.buzzed ? `${ta} no acertó` : 'Se acabó el tiempo'}</p>
          <h2 class="team-title" style="color:${teamColor(B)}">¡Robo para ${tb}!</h2>
          <p class="muted">${g.rules.stealSeconds} segundos para decir ${joinFieldNames(t)} (vale ${g.rules.stealPoints} punto).</p>
          <button class="btn primary big play" data-act="beginSteal" style="--c:${teamColor(B)}">▶ Empezar robo</button>
          <button class="link" data-act="skipSteal">Nadie roba</button>
        </div>`;

    case 'steal':
      return `
        <div class="center-col">
          <p class="kicker">Robo · <span style="color:${teamColor(B)}">${tb}</span></p>
          ${ring(g.rules.stealSeconds, teamColor(B))}
          <button class="buzz" data-buzz style="--c:${teamColor(B)}">¡ROBO!<small>${tb}</small></button>
        </div>`;

    case 'stealJudge':
      return `
        <div class="center-col">
          <h2><span style="color:${teamColor(B)}">${tb}</span> responde</h2>
          <p class="muted">¿Acertaron ${joinFieldNames(t)}?</p>
          ${peek()}
          <div class="yn big">
            <button class="yes" data-act="stealResult" data-v="1">✓ Sí (+${g.rules.stealPoints})</button>
            <button class="no" data-act="stealResult" data-v="0">✗ No</button>
          </div>
        </div>`;

    case 'reveal':
      return viewReveal();

    case 'over':
      return viewOver();
  }
  return '';
}

function viewReveal() {
  const g = S.game;
  const t = g.theme;
  const tr = g.track;
  const { main, steal } = g.result;
  const info = S.info;
  const lines = [];
  if (main.buzzed) {
    const marks = t.fields.map((f) => `${esc(f.label)} ${main.fields[f.key] ? '✓' : '✗'}`).join(' · ');
    lines.push(`<li style="--c:${teamColor(g.turn)}"><b>${esc(g.activeTeam.name)}</b> +${main.points}<small>${marks}</small></li>`);
  } else {
    lines.push(`<li style="--c:${teamColor(g.turn)}"><b>${esc(g.activeTeam.name)}</b> +0<small>no respondió a tiempo</small></li>`);
  }
  if (steal) {
    lines.push(`<li style="--c:${teamColor(g.stealIndex)}"><b>${esc(g.stealTeam.name)}</b> +${steal.points}<small>robo ${steal.buzzed ? (steal.correct ? '✓' : '✗') : '— sin respuesta'}</small></li>`);
  }
  return `
    <div class="center-col">
      <div class="reveal">
        ${info?.image ? `<img src="${esc(info.image)}" alt="">` : `<div class="noimg">${t.emoji}</div>`}
        <div class="answers">
          ${t.fields.map((f) => `<div><small>${esc(f.label)}</small><strong>${esc(tr[f.key])}</strong></div>`).join('')}
          ${info ? `<p class="muted small">🎵 ${esc(info.name)} — ${esc(info.artists)}</p>` : ''}
        </div>
      </div>
      <ul class="summary">${lines.join('')}</ul>
      <button class="btn primary big" data-act="next">${g.winner ? 'Ver ganador 🏆' : 'Siguiente ronda →'}</button>
    </div>`;
}

function viewOver() {
  const g = S.game;
  const w = g.winner;
  const wi = g.teams.indexOf(w);
  return `
    <div class="center-col over">
      <div class="trophy">🏆</div>
      <p class="kicker">¡Ganó!</p>
      <h2 class="team-title" style="color:${teamColor(wi)}">${esc(w.name)}</h2>
      <p class="final">${g.teams.map((x) => `${esc(x.name)} <b>${x.score}</b>`).join(' &nbsp;·&nbsp; ')}</p>
      <p class="muted">${g.history.length} canciones jugadas</p>
      <button class="btn primary big" data-act="again">Jugar de nuevo</button>
      <button class="btn" data-act="home">Inicio</button>
    </div>`;
}

function viewError() {
  return `
    <div class="center-col">
      <div class="err-icon">⚠️</div>
      <p class="msg">${esc(S.error)}</p>
      <button class="btn primary big" data-act="retry">Reintentar</button>
      <button class="btn" data-act="skip">Saltar esta canción</button>
      <button class="btn" data-act="toPractice">Seguir en modo práctica (sin música)</button>
    </div>`;
}

function viewMenu() {
  const g = S.game;
  return `
    <div class="sheet">
      <h3>Menú</h3>
      <p class="lbl">Corregir puntajes</p>
      ${g.teams.map((tm, i) => `
        <div class="adjust" style="--c:${teamColor(i)}">
          <span class="dot"></span><span class="name">${esc(tm.name)}</span>
          <button class="btn icon" data-act="adjust" data-i="${i}" data-d="-1">−</button>
          <b>${tm.score}</b>
          <button class="btn icon" data-act="adjust" data-i="${i}" data-d="1">+</button>
        </div>`).join('')}
      ${g.canSkip ? '<button class="btn" data-act="skip">⏭ Saltar esta canción</button>' : ''}
      <button class="btn" data-act="endGame">🏠 Salir al inicio (se guarda la partida)</button>
      <button class="btn danger" data-act="abandon">🗑 Terminar y borrar partida</button>
      <button class="btn primary" data-act="closeMenu">Cerrar</button>
    </div>`;
}

// ---- timer (actualiza sólo el anillo, sin re-renderizar) ---------------------------
function runTimer(seconds, onDone) {
  stopTimer();
  S.timer = new Countdown(seconds, {
    onTick(left, frac) {
      const fg = document.getElementById('ringfg');
      const num = document.getElementById('ringnum');
      if (fg) fg.style.strokeDashoffset = String(100 * (1 - frac));
      if (num) {
        const n = Math.ceil(left);
        num.textContent = n;
        num.classList.toggle('hurry', left <= 3);
      }
    },
    onDone,
  }).start();
}
function stopTimer() { S.timer?.stop(); S.timer = null; }

// ---- acciones del juego -------------------------------------------------------------
function persist() {
  const g = S.game;
  if (!g) return;
  if (g.phase === 'over') store.del('game');
  else store.set('game', g.serialize());
}

function makePlayer() {
  return S.practice ? new SilentPlayer() : new SpotifyPlayer(S.deviceId);
}

function startGame(fromSaved = false) {
  sfx.unlock();
  const t = theme();
  if (fromSaved) {
    S.game = Game.restore(t, store.get('game'));
  } else {
    S.game = new Game(t, { teams: S.teams.map((n, i) => n.trim() || `Equipo ${'AB'[i]}`), targetScore: S.target || undefined });
  }
  S.player = makePlayer();
  S.screen = 'game';
  S.error = '';
  S.info = null;
  persist();
  keepAwake();
  render();
}

async function playRound() {
  const g = S.game;
  S.error = '';
  if (g.phase === 'intro') g.startRound();
  S.info = null;
  render();
  try {
    S.info = await S.player.start(g.track, g.theme, g.rules);
  } catch (e) {
    S.error = e.message || String(e);
    render();
    return;
  }
  if (S.game !== g || g.phase !== 'loading') return; // se saltó/salió mientras cargaba
  g.clipStarted();
  render();
  runTimer(g.rules.clipSeconds, onClipTimeout);
}

function onClipTimeout() {
  const g = S.game;
  if (g.phase !== 'clip') return;
  S.player.pause();
  sfx.timeout();
  g.clipTimeout();
  afterMain();
}

function afterMain() {
  persist();
  if (S.game.phase === 'reveal') S.player.pause();
  render();
}

function onBuzz() {
  const g = S.game;
  if (!g || !['clip', 'steal'].includes(g.phase)) return;
  stopTimer();
  S.player.pause();
  sfx.buzz();
  g.buzz();
  S.judgeSel = {};
  render();
}

async function beginSteal() {
  const g = S.game;
  g.beginSteal();
  render();
  if (g.rules.stealResumesMusic) await S.player.resume();
  if (g.phase !== 'steal') return;
  runTimer(g.rules.stealSeconds, onStealTimeout);
}

function onStealTimeout() {
  const g = S.game;
  if (g.phase !== 'steal') return;
  S.player.pause();
  sfx.timeout();
  g.stealTimeout();
  persist();
  render();
}

// ---- eventos ------------------------------------------------------------------------
const actions = {
  // inicio
  theme(el) { S.themeId = el.dataset.id; store.set('theme', S.themeId); S.target = null; store.del('target'); render(); },
  target(el) {
    const cur = S.target || theme().rules.targetScore || 20;
    S.target = Math.max(5, Math.min(100, cur + Number(el.dataset.d)));
    store.set('target', S.target);
    render();
  },
  saveClientId() {
    const v = document.getElementById('clientId').value.trim();
    if (!v) return;
    spotify.setClientId(v);
    render();
  },
  clearClientId() { spotify.setClientId(''); spotify.logout(); render(); },
  async login() {
    try { await spotify.login(); } catch (e) { S.message = e.message; render(); }
  },
  logout() { spotify.logout(); S.devices = []; render(); },
  devices: refreshDevices,
  start() { store.del('game'); startGame(false); },
  resume() { startGame(true); },

  // juego
  play: playRound,
  retry: playRound,
  passMain() { stopTimer(); onClipTimeout(); },
  sel(el) { S.judgeSel[el.dataset.key] = el.dataset.v === '1'; render(); },
  confirmJudge() {
    const g = S.game;
    g.judge(S.judgeSel);
    if (g.result.main.points > 0) sfx.good(); else sfx.bad();
    afterMain();
  },
  beginSteal,
  skipSteal() { const g = S.game; g.beginSteal(); g.stealTimeout(); persist(); render(); },
  stealResult(el) {
    const ok = el.dataset.v === '1';
    ok ? sfx.good() : sfx.bad();
    S.game.judgeSteal(ok);
    persist();
    render();
  },
  next() {
    const g = S.game;
    g.next();
    S.info = null;
    if (g.phase === 'over') sfx.win();
    persist();
    render();
  },
  again() { S.game = null; startGame(false); },
  home() { S.screen = 'home'; S.game = null; render(); },

  // menú
  menu() { S.menu = true; render(); },
  closeMenu() { S.menu = false; render(); },
  adjust(el) { S.game.adjust(Number(el.dataset.i), Number(el.dataset.d)); persist(); render(); },
  skip() {
    stopTimer();
    S.player?.pause();
    S.game.skip();
    S.error = '';
    S.menu = false;
    persist();
    render();
  },
  toPractice() { S.practice = true; store.set('practice', true); S.player = new SilentPlayer(); playRound(); },
  endGame() { stopTimer(); S.player?.pause(); persist(); S.menu = false; S.screen = 'home'; S.game = null; render(); },
  abandon() {
    if (!confirm('¿Terminar la partida y borrar los puntajes?')) return;
    stopTimer(); S.player?.pause(); store.del('game'); S.menu = false; S.screen = 'home'; S.game = null; render();
  },
};

async function refreshDevices() {
  S.devicesLoading = true;
  render();
  try {
    S.devices = await spotify.getDevices();
    S.message = S.devices.length ? '' : 'No hay dispositivos Spotify abiertos. Abre la app de Spotify y toca ↻.';
  } catch (e) {
    S.message = e.message;
  }
  S.devicesLoading = false;
  render();
}

function handleAction(e) {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  e.preventDefault();
  const fn = actions[el.dataset.act];
  if (fn) fn(el);
}

document.addEventListener('click', handleAction);

// El botón grande responde al tocar (pointerdown), no al soltar: más justo y rápido.
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('[data-buzz]')) { e.preventDefault(); onBuzz(); }
  const pk = e.target.closest('[data-peek]');
  if (pk) pk.classList.add('show');
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => document.addEventListener(ev, () => {
  document.querySelectorAll('[data-peek].show').forEach((p) => p.classList.remove('show'));
}, true));
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-peek],[data-buzz]')) e.preventDefault(); });

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.team != null) { S.teams[Number(el.dataset.team)] = el.value; store.set('teams', S.teams); }
  else if (el.id === 'practice') { S.practice = el.checked; store.set('practice', S.practice); render(); }
  else if (el.id === 'sounds') { S.sounds = el.checked; store.set('sounds', S.sounds); sfx.setEnabled(S.sounds); }
  else if (el.id === 'device') { S.deviceId = el.value; store.set('device', S.deviceId); }
});
// Barra espaciadora = buzzer (útil en computador)
document.addEventListener('keydown', (e) => { if (e.code === 'Space' && S.screen === 'game') { e.preventDefault(); onBuzz(); } });

// Mantener la pantalla encendida durante la partida
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wakeLock) wakeLock = await navigator.wakeLock.request('screen'); wakeLock?.addEventListener('release', () => { wakeLock = null; }); } catch { /* opcional */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.screen === 'game') keepAwake(); });

// ---- arranque -----------------------------------------------------------------------
(async function boot() {
  try {
    if (await spotify.handleRedirect()) S.message = '';
  } catch (e) {
    S.message = e.message;
  }
  render();
  if (spotify.isLoggedIn()) refreshDevices();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
