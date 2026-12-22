// Cliente mínimo de Spotify Web API: login con PKCE (sin servidor) + control de reproducción.
// Requiere Spotify Premium (la API sólo permite controlar la reproducción a cuentas Premium).
import { SPOTIFY_CLIENT_ID } from './config.js';

const AUTH_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const API = 'https://api.spotify.com/v1';
const SCOPES = 'user-read-playback-state user-modify-playback-state';
const K = (k) => `gtg.spotify.${k}`;

export class SpotifyError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export function redirectUri() {
  return location.origin + location.pathname.replace(/index\.html$/, '');
}
export function getClientId() { return localStorage.getItem(K('clientId')) || SPOTIFY_CLIENT_ID; }
export function setClientId(id) {
  if (id) localStorage.setItem(K('clientId'), id.trim());
  else localStorage.removeItem(K('clientId'));
}
export function isLoggedIn() { return !!localStorage.getItem(K('refresh')); }
export function logout() { ['access', 'refresh', 'expires'].forEach((k) => localStorage.removeItem(K(k))); }

function randomString(n) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => chars[b % chars.length]).join('');
}
async function sha256base64url(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function login() {
  const clientId = getClientId();
  if (!clientId) throw new SpotifyError('Falta el Client ID de Spotify.');
  if (!window.isSecureContext || !crypto.subtle) {
    throw new SpotifyError('El login de Spotify necesita HTTPS (o http://127.0.0.1). Abre la app desde su dirección https.');
  }
  const verifier = randomString(64);
  localStorage.setItem(K('verifier'), verifier);
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: await sha256base64url(verifier),
    scope: SCOPES,
  });
  location.href = `${AUTH_URL}?${params}`;
}

/** Llamar al cargar la página: procesa ?code=… si venimos del login. */
export async function handleRedirect() {
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  const error = q.get('error');
  if (!code && !error) return false;
  history.replaceState(null, '', redirectUri());
  if (error) throw new SpotifyError(error === 'access_denied' ? 'Se canceló la conexión con Spotify.' : `Spotify: ${error}`);
  await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(),
    client_id: getClientId(),
    code_verifier: localStorage.getItem(K('verifier')) || '',
  });
  localStorage.removeItem(K('verifier'));
  return true;
}

async function tokenRequest(params) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (params.grant_type === 'refresh_token') logout();
    throw new SpotifyError(`No se pudo conectar con Spotify (${data.error_description || data.error || res.status}).`, res.status);
  }
  localStorage.setItem(K('access'), data.access_token);
  if (data.refresh_token) localStorage.setItem(K('refresh'), data.refresh_token);
  localStorage.setItem(K('expires'), String(Date.now() + (data.expires_in - 60) * 1000));
}

async function accessToken(forceRefresh = false) {
  const exp = Number(localStorage.getItem(K('expires')) || 0);
  if (forceRefresh || Date.now() > exp) {
    const refresh = localStorage.getItem(K('refresh'));
    if (!refresh) throw new SpotifyError('No estás conectado a Spotify.', 401);
    await tokenRequest({ grant_type: 'refresh_token', refresh_token: refresh, client_id: getClientId() });
  }
  return localStorage.getItem(K('access'));
}

export async function api(path, { method = 'GET', query, body } = {}, retried = false) {
  const url = new URL(API + path);
  if (query) Object.entries(query).forEach(([k, v]) => v != null && v !== '' && url.searchParams.set(k, v));
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${await accessToken(retried)}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && !retried) return api(path, { method, query, body }, true);
  if (res.status === 204 || res.status === 202) return null;
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* respuesta vacía o no-JSON */ }
  if (!res.ok) throw new SpotifyError(friendlyError(res.status, data?.error?.message), res.status);
  return data;
}

function friendlyError(status, msg = '') {
  if (status === 401) return 'La sesión de Spotify expiró. Vuelve a conectar.';
  if (status === 403 && /scope/i.test(msg)) return `Falta un permiso de Spotify (${msg}). En el inicio, toca Desconectar y vuelve a conectar.`;
  if (status === 403) return `Spotify no permitió la acción (${msg || 'prohibido'}). Se necesita Spotify Premium, y tu usuario debe estar autorizado en la app del Developer Dashboard.`;
  if (status === 404) return 'No se encontró el dispositivo de Spotify. Abre Spotify en el celular (o parlante) y vuelve a intentar.';
  if (status === 429) return 'Spotify pide esperar un momento (demasiadas solicitudes).';
  return `Error de Spotify ${status}${msg ? `: ${msg}` : ''}`;
}

// ---- Endpoints que usa el juego ------------------------------------------------
export const getDevices = () => api('/me/player/devices').then((r) => r?.devices || []);

// Sin `market`: Spotify usa el país de la cuenta. market=from_token exigiría el permiso user-read-private.
export const searchTracks = (q, limit = 10) =>
  api('/search', { query: { q, type: 'track', limit } }).then((r) => r?.tracks?.items || []);

export const getTrack = (id) => api(`/tracks/${id}`);

export const playTrack = (deviceId, uri, positionMs = 0) =>
  api('/me/player/play', { method: 'PUT', query: { device_id: deviceId }, body: { uris: [uri], position_ms: Math.floor(positionMs) } });

export const resume = (deviceId) => api('/me/player/play', { method: 'PUT', query: { device_id: deviceId } });

export const pause = (deviceId) => api('/me/player/pause', { method: 'PUT', query: { device_id: deviceId } });
