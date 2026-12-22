import { defineTheme } from '../js/theme.js';

// Ejemplo de tema donde el nombre del track en Spotify NO es una de las respuestas:
// se usa `query` para decirle a Spotify exactamente qué buscar.
export default defineTheme({
  id: 'movies',
  title: 'Guess the Movie Soundtrack',
  subtitle: 'Bandas sonoras icónicas',
  emoji: '🎬',
  colors: { primary: '#f59e0b', accent: '#38bdf8' },

  fields: [
    { key: 'movie', label: 'Película', the: 'la película' },
    { key: 'composer', label: 'Compositor', the: 'el compositor' },
  ],

  rules: { targetScore: 20, clipStart: { mode: 'random', min: 0.05, max: 0.35 } },

  tracks: [
    ['Star Wars', 'John Williams', { query: 'Star Wars Main Title John Williams' }],
    ['Jurassic Park', 'John Williams', { query: 'Theme from Jurassic Park John Williams' }],
    ['Harry Potter', 'John Williams', { query: "Hedwig's Theme John Williams" }],
    ['Indiana Jones', 'John Williams', { query: 'Raiders March John Williams' }],
    ['Superman', 'John Williams', { query: 'Superman March John Williams' }],
    ['Tiburón (Jaws)', 'John Williams', { query: 'Jaws Main Title John Williams' }],
    ['Piratas del Caribe', 'Klaus Badelt / Hans Zimmer', { query: "He's a Pirate Klaus Badelt" }],
    ['Gladiador', 'Hans Zimmer', { query: 'Now We Are Free Gladiator Hans Zimmer' }],
    ['Interstellar', 'Hans Zimmer', { query: 'Cornfield Chase Hans Zimmer' }],
    ['El Origen (Inception)', 'Hans Zimmer', { query: 'Time Inception Hans Zimmer' }],
    ['Titanic', 'James Horner', { query: 'Southampton Titanic James Horner' }],
    ['Rocky', 'Bill Conti', { query: 'Gonna Fly Now Bill Conti' }],
    ['Volver al Futuro', 'Alan Silvestri', { query: 'Back to the Future Alan Silvestri' }],
    ['Forrest Gump', 'Alan Silvestri', { query: 'Feather Theme Forrest Gump Alan Silvestri' }],
    ['Avengers', 'Alan Silvestri', { query: 'The Avengers Alan Silvestri' }],
    ['El Padrino', 'Nino Rota', { query: 'Godfather Love Theme Nino Rota' }],
    ['El bueno, el malo y el feo', 'Ennio Morricone', { query: 'The Good, the Bad and the Ugly Ennio Morricone' }],
    ['Cinema Paradiso', 'Ennio Morricone', { query: 'Cinema Paradiso Ennio Morricone' }],
    ['El Señor de los Anillos', 'Howard Shore', { query: 'Concerning Hobbits Howard Shore' }],
    ['Misión Imposible', 'Lalo Schifrin', { query: 'Mission Impossible Theme Lalo Schifrin' }],
    ['Amélie', 'Yann Tiersen', { query: "Comptine d'un autre été Yann Tiersen" }],
    ['Psicosis', 'Bernard Herrmann', { query: 'Psycho Prelude Bernard Herrmann' }],
    ['Carrozas de fuego', 'Vangelis', { query: 'Chariots of Fire Vangelis' }],
  ],
});
