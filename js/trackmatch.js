// Elige el mejor resultado de búsqueda de Spotify para un track del tema.

export const norm = (s) => String(s ?? '')
  .toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\(.*?\)|\[.*?\]/g, ' ')
  .replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const BAD = /karaoke|instrumental|made famous|tribute|backing track|in the style of|lullaby|8 ?bit|piano version|cover version/i;

/** Consultas a probar, en orden. */
export function buildQueries(track, theme) {
  if (track.query) return [track.query];
  const base = theme.fields.map((f) => String(track[f.key]).replace(/\(.*?\)/g, ' ')).join(' ').replace(/\s+/g, ' ').trim();
  return theme.searchHint ? [`${base} ${theme.searchHint}`, base] : [base];
}

export function scoreResult(item, track, theme) {
  const name = norm(item.name);
  const where = {
    name,
    album: norm(item.album?.name),
    artists: norm((item.artists || []).map((a) => a.name).join(' ')),
  };
  let score = 0;
  for (const f of theme.fields) {
    const v = norm(track[f.key]);
    if (!v) continue;
    if (f.key === theme.titleField) {
      if (name === v) score += 4;
      else if (name.includes(v) || (name && v.includes(name))) score += 3;
    } else if (where.album.includes(v) || where.artists.includes(v) || name.includes(v)) {
      score += 2;
    }
  }
  const answers = theme.fields.map((f) => track[f.key]).join(' ');
  const raw = `${item.name} ${item.album?.name} ${(item.artists || []).map((a) => a.name).join(' ')}`;
  if (BAD.test(raw) && !BAD.test(answers)) score -= 5;
  score += (item.popularity ?? 0) / 200; // desempate leve
  return score;
}

/** Puntaje que consideramos "seguro" (todos los campos encontrados). */
export function goodEnough(theme) {
  return theme.fields.reduce((s, f) => s + (f.key === theme.titleField ? 3 : 2), 0);
}

export function pickBest(items, track, theme) {
  let best = null;
  let bestScore = -Infinity;
  for (const it of items) {
    if (!it || it.is_playable === false) continue;
    const s = scoreResult(it, track, theme);
    if (s > bestScore) { best = it; bestScore = s; }
  }
  return best ? { item: best, score: bestScore } : null;
}
