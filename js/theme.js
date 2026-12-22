// defineTheme(): valida un tema y completa valores por defecto.
// Ver themes/musicals.js para un ejemplo completo y README.md para la documentación.

export function defineTheme(def) {
  const need = ['id', 'title', 'fields', 'tracks'];
  for (const k of need) if (!def[k]) throw new Error(`Tema sin "${k}"`);
  if (!def.fields.length) throw new Error(`Tema "${def.id}": "fields" está vacío`);

  const fields = def.fields.map((f) => ({
    key: f.key,
    label: f.label || f.key,
    the: f.the || (f.label || f.key).toLowerCase(), // "el musical", "la canción"…
  }));

  // Cada track puede ser un objeto { musical, song, query?, uri?, startMs? }
  // o una fila compacta ['Hamilton', 'My Shot', { ...opciones }] en el orden de "fields".
  const tracks = def.tracks.map((row, i) => {
    let t;
    if (Array.isArray(row)) {
      t = {};
      fields.forEach((f, j) => { t[f.key] = row[j]; });
      const extra = row[fields.length];
      if (extra && typeof extra === 'object') Object.assign(t, extra);
    } else t = { ...row };
    for (const f of fields) {
      if (!t[f.key]) throw new Error(`Tema "${def.id}", track #${i + 1}: falta "${f.key}"`);
    }
    return t;
  });

  return {
    emoji: '🎵',
    subtitle: '',
    colors: { primary: '#8b5cf6', accent: '#f59e0b' },
    searchHint: '',            // palabras extra para la búsqueda en Spotify (se reintenta sin ellas)
    titleField: null,          // qué campo corresponde al nombre del track en Spotify (ayuda a elegir bien)
    rules: {},                 // sobrescribe DEFAULT_RULES de engine.js
    ...def,
    fields,
    tracks,
  };
}

/** "el musical o la canción" */
export function joinFieldNames(theme, word = 'o') {
  const names = theme.fields.map((f) => f.the);
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ` ${word} ` + names[names.length - 1];
}
