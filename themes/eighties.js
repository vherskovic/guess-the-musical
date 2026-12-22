import { defineTheme } from '../js/theme.js';

export default defineTheme({
  id: 'eighties',
  title: "Guess the 80's Song",
  subtitle: 'Clásicos de los 80, en inglés y en español',
  emoji: '📼',
  colors: { primary: '#06b6d4', accent: '#f472b6' },

  fields: [
    { key: 'artist', label: 'Artista', the: 'el artista' },
    { key: 'song', label: 'Canción', the: 'la canción' },
  ],
  titleField: 'song',

  rules: { targetScore: 20, clipStart: { mode: 'random', min: 0.2, max: 0.5 } },

  tracks: [
    ['a-ha', 'Take On Me'],
    ['Michael Jackson', 'Billie Jean'],
    ['Queen', 'Another One Bites the Dust'],
    ['Cyndi Lauper', 'Girls Just Want to Have Fun'],
    ['Toto', 'Africa'],
    ['Journey', "Don't Stop Believin'"],
    ['Madonna', 'Like a Virgin'],
    ['Bon Jovi', "Livin' on a Prayer"],
    ['Survivor', 'Eye of the Tiger'],
    ['Eurythmics', 'Sweet Dreams (Are Made of This)'],
    ['The Police', 'Every Breath You Take'],
    ['Prince', 'Purple Rain'],
    ['Whitney Houston', 'I Wanna Dance with Somebody'],
    ['Tears for Fears', 'Everybody Wants to Rule the World'],
    ['Rick Astley', 'Never Gonna Give You Up'],
    ['Europe', 'The Final Countdown'],
    ['Duran Duran', 'Hungry Like the Wolf'],
    ['Kenny Loggins', 'Footloose'],
    ['Dire Straits', 'Money for Nothing'],
    ['Simple Minds', "Don't You (Forget About Me)"],
    ['Pet Shop Boys', 'West End Girls'],
    ["Guns N' Roses", "Sweet Child O' Mine"],
    ['Depeche Mode', "Just Can't Get Enough"],
    ['Soda Stereo', 'De Música Ligera'],
    ['Hombres G', 'Devuélveme a mi chica'],
    ['Los Prisioneros', 'El baile de los que sobran'],
    ['Mecano', 'Hijo de la Luna'],
  ],
});
