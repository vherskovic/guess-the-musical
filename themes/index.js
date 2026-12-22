// Registro de temas. Para agregar un "Guess the <X>":
//   1. Copia themes/musicals.js a themes/x.js y edítalo.
//   2. Impórtalo aquí y agrégalo a THEMES.
import musicals from './musicals.js';
import eighties from './eighties.js';
import movies from './movies.js';

export const THEMES = [musicals, eighties, movies];

export function getTheme(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}
