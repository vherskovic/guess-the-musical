// "Reproductores": la interfaz que usa el juego para sonar los clips.
// Todos implementan: start(track, theme, rules) → info | pause() | resume()
// Para usar otra fuente de audio (mp3 locales, YouTube…) basta con otra clase con esos métodos.
import * as spotify from './spotify.js';
import { buildQueries, pickBest, goodEnough } from './trackmatch.js';

const CACHE_KEY = 'gtg.trackcache.v1';

function loadCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch { return {}; }
}
function saveCache(c) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* lleno: no importa */ }
}

function toInfo(item) {
  return {
    uri: item.uri,
    durationMs: item.duration_ms,
    name: item.name,
    album: item.album?.name || '',
    artists: (item.artists || []).map((a) => a.name).join(', '),
    image: item.album?.images?.[1]?.url || item.album?.images?.[0]?.url || '',
  };
}

export function startPosition(track, durationMs, clipStart = {}) {
  if (track.startMs != null) return track.startMs;
  if (!durationMs || clipStart.mode === 'start') return 0;
  const min = clipStart.min ?? 0.15;
  const max = clipStart.max ?? 0.5;
  const pos = durationMs * (min + Math.random() * Math.max(0, max - min));
  return Math.max(0, Math.min(pos, durationMs - 35000));
}

export class SpotifyPlayer {
  constructor(deviceId) {
    this.deviceId = deviceId || null;
    this.cache = loadCache();
  }

  async resolve(track, theme) {
    const key = `${theme.id}|${track.uri || track.query || theme.fields.map((f) => track[f.key]).join('|')}`;
    if (this.cache[key]) return this.cache[key];

    let info;
    if (track.uri) {
      // Acepta 'spotify:track:ID' o 'https://open.spotify.com/track/ID?si=…'
      const id = track.uri.split(/[:/]/).pop().split('?')[0];
      info = toInfo(await spotify.getTrack(id));
    } else {
      let best = null;
      for (const q of buildQueries(track, theme)) {
        const found = pickBest(await spotify.searchTracks(q), track, theme);
        if (found && (!best || found.score > best.score)) best = found;
        if (best && best.score >= goodEnough(theme)) break;
      }
      if (!best) throw new Error(`No encontré en Spotify: ${theme.fields.map((f) => track[f.key]).join(' – ')}`);
      info = toInfo(best.item);
    }
    this.cache[key] = info;
    saveCache(this.cache);
    return info;
  }

  async pickDevice() {
    const devices = await spotify.getDevices();
    const d = devices.find((x) => x.id === this.deviceId) || devices.find((x) => x.is_active) ||
      devices.find((x) => x.type === 'Smartphone') || devices[0];
    if (!d) {
      throw new Error('No hay ningún dispositivo Spotify disponible. Abre la app de Spotify en este celular (o en un parlante/computador), dale play a cualquier cosa un segundo, y vuelve a intentar.');
    }
    this.deviceId = d.id;
  }

  async start(track, theme, rules) {
    const info = await this.resolve(track, theme);
    if (!this.deviceId) await this.pickDevice();
    const pos = startPosition(track, info.durationMs, rules.clipStart);
    try {
      await spotify.playTrack(this.deviceId, info.uri, pos);
    } catch (e) {
      if (e.status !== 404) throw e;
      this.deviceId = null; // el dispositivo guardado ya no existe: buscar otro y reintentar
      await this.pickDevice();
      await spotify.playTrack(this.deviceId, info.uri, pos);
    }
    return info;
  }

  pause() { return spotify.pause(this.deviceId).catch(() => {}); }
  resume() { return spotify.resume(this.deviceId).catch(() => {}); }
}

/** Modo práctica: sin audio (para probar el juego o poner la música por otro lado). */
export class SilentPlayer {
  async start() { return null; }
  async pause() {}
  async resume() {}
}
