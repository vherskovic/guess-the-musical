# Guess the… 🎭

Juego para el celular, para dos equipos, que consiste en adivinar canciones con Spotify. Esta versión es
**Guess the Musical** (`ONLY_THEME = 'musicals'` en `js/config.js`).

En `themes/` quedan listos, para futuras versiones, **Guess the 80's Song** y **Guess the Movie Soundtrack**.
Para activarlos, cambia `ONLY_THEME` (o ponlo en `null` para que el usuario elija entre todos los juegos).

Es una **web app instalable (PWA)**: se abre en el navegador del celular y se agrega a la pantalla de inicio.
No necesita App Store ni servidor propio: son archivos estáticos.

## Cómo se juega

1. Los equipos se turnan. La app hace sonar un fragmento de una canción en Spotify.
2. El equipo en turno tiene **20 s** para apretar el botón **¡LO SÉ!** (la música se pausa) y decir el musical y la canción.
3. La app pregunta si acertó cada cosa: **1 punto por el musical + 1 por la canción**.
4. Si sacó 0, o se le acabó el tiempo, el otro equipo tiene **5 s de robo** (la canción sigue sonando).
   Si acierta el musical o la canción, gana **1 punto**.
5. Gana el primero que llega a **20 puntos**.

Otros detalles:
- **👁 Mantén presionado para ver la respuesta**: sirve para que el anfitrión verifique sin que el otro equipo la vea.
- **Menú ⋯**: corregir puntajes, saltar una canción (si no se encontró o es mala) y salir.
- La partida se guarda sola: si se cierra la app, aparece **Continuar partida**.
- **Modo práctica**: juega sin Spotify (sólo temporizador). Sirve para probar, o para poner la música por otro lado.
- La pantalla no se apaga durante la partida. En un computador, la barra espaciadora también aprieta el botón.

## Configuración (una sola vez)

### 1. Publicar la app con HTTPS (gratis, con GitHub Pages)

Spotify exige HTTPS. La forma más simple:

1. Crea un repositorio en GitHub (p. ej. `guess-the-game`) y sube el contenido de esta carpeta.
2. En el repo: **Settings → Pages → Branch: `main` / root → Save**.
3. La app queda en `https://TU-USUARIO.github.io/guess-the-game/`.

(También sirven Netlify o Cloudflare Pages: arrastras la carpeta y listo.)

### 2. Crear una app en Spotify

1. Entra a <https://developer.spotify.com/dashboard> con tu cuenta (debe ser **Premium**) → **Create app**.
2. **Redirect URI**: la dirección exacta de la app, con `/` al final
   (p. ej. `https://TU-USUARIO.github.io/guess-the-game/`). La app la muestra en pantalla para copiarla.
3. API: marca **Web API**. Guarda.
4. Copia el **Client ID**.
5. En **User Management**, agrega el email de Spotify de cada persona que vaya a conectar su cuenta.
   En modo desarrollo, Spotify sólo deja usar la app a usuarios agregados ahí.

### 3. En el celular

1. Abre la dirección de la app → pega el **Client ID** → **Conectar con Spotify**.
2. **Abre la app de Spotify** en el celular (o en un parlante o computador) y dale play a cualquier cosa un segundo, para
   que Spotify lo marque como "dispositivo activo". Vuelve al juego y toca ↻ para elegirlo.
3. En Safari: **Compartir → Agregar a inicio**. En Chrome/Android: **⋮ → Instalar app**.

> 💡 La música suena en la app de Spotify, que muestra el nombre de la canción en la notificación o pantalla de bloqueo.
> Deja el juego en primer plano, o mejor aún, haz sonar la música en un **parlante** o en un **computador**.
> Así el celular sólo hace de control.

### Probar en el computador

```bash
cd guess-the-game && ruby -run -e httpd . -p 8000 -b 127.0.0.1
```

(o `python3 -m http.server 8000 --bind 127.0.0.1`, si tienes Python instalado)

Abre `http://127.0.0.1:8000/` y agrega `http://127.0.0.1:8000/` como Redirect URI en Spotify. Spotify acepta
`127.0.0.1` sin HTTPS, pero no acepta `localhost`.

## Crear un "Guess the <otra cosa>"

Todo lo específico de cada juego está en **un archivo de tema**. El motor no sabe nada de musicales.

1. Copia `themes/musicals.js` a, por ejemplo, `themes/disney.js`.
2. Edítalo:

```js
import { defineTheme } from '../js/theme.js';

export default defineTheme({
  id: 'disney',                         // único
  title: 'Guess the Disney Song',
  subtitle: 'Clásicos animados',
  emoji: '🏰',
  colors: { primary: '#2563eb', accent: '#facc15' },

  // Qué hay que adivinar: 1 punto cada uno (puede ser 1, 2, 3… campos)
  fields: [
    { key: 'movie', label: 'Película', the: 'la película' },
    { key: 'song',  label: 'Canción',  the: 'la canción' },
  ],
  titleField: 'song',     // qué campo es el nombre del track en Spotify (ayuda a elegir bien)
  searchHint: '',         // palabras extra para buscar (opcional)

  // Opcional: cambia cualquier regla de js/engine.js → DEFAULT_RULES
  rules: { clipSeconds: 20, stealSeconds: 5, targetScore: 20,
           clipStart: { mode: 'random', min: 0.15, max: 0.5 } },  // o { mode: 'start' }

  // Una fila por canción, en el orden de `fields`.
  // Tercer elemento opcional: { query: 'búsqueda exacta', uri: 'spotify:track:…', startMs: 45000 }
  tracks: [
    ['The Little Mermaid', 'Under the Sea'],
    ['Aladdin', 'A Whole New World'],
    ['Encanto', "We Don't Talk About Bruno", { startMs: 60000 }],
  ],
});
```

3. Regístralo en `themes/index.js`:

```js
import disney from './disney.js';
export const THEMES = [musicals, eighties, movies, disney];
```

Para publicar una app de **un solo juego**, pon `ONLY_THEME = 'disney'` en `js/config.js`. Así se oculta el selector.

### Reglas configurables (`rules`)

| Regla | Por defecto | Qué hace |
|---|---|---|
| `clipSeconds` | 20 | Segundos del equipo en turno |
| `stealSeconds` | 5 | Segundos de robo (0 = sin robo) |
| `targetScore` | 20 | Puntaje para ganar (también se cambia en el inicio) |
| `pointsPerField` | 1 | Puntos por cada campo acertado |
| `stealPoints` | 1 | Puntos del robo |
| `stealOnlyIfZero` | true | El robo ocurre sólo si el equipo en turno sacó 0 |
| `stealResumesMusic` | true | La canción sigue sonando durante el robo |
| `clipStart` | random 15–50 % | Desde dónde empieza el fragmento |

## Estructura del código

```
index.html, manifest.webmanifest, sw.js   PWA (instalable)
css/styles.css        estilos (móvil primero, colores del tema por variables CSS)
js/engine.js          motor del juego: turnos, fases, puntajes (lógica pura, sin DOM)
js/theme.js           defineTheme(): valida temas y completa valores por defecto
js/spotify.js         login PKCE (sin servidor) + Web API (buscar, play, pausa)
js/trackmatch.js      elige el mejor resultado de búsqueda (evita versiones karaoke, etc.)
js/players.js         SpotifyPlayer / SilentPlayer. Otra fuente de audio = otra clase con start/pause/resume
js/app.js             pantallas y controlador
js/timer.js, sfx.js   cuenta regresiva y efectos de sonido sintetizados
themes/*.js           un archivo por juego
```

## Notas y limitaciones

- **Spotify Premium es obligatorio**: la Web API sólo permite controlar la reproducción a cuentas Premium.
  Además, Spotify eliminó los "previews" de 30 s para apps nuevas, así que la app controla tu Spotify en vez de
  reproducir el audio ella misma.
- Las canciones se buscan por nombre la primera vez y el resultado queda guardado en el celular.
  Si alguna sale mal (otra versión o un cover), ponle `uri:` en el tema con el enlace de la canción
  (en Spotify: **Compartir → Copiar enlace**). Sirve tanto `https://open.spotify.com/track/…` como `spotify:track:…`.
- Mientras la app de Spotify esté en modo desarrollo, sólo pueden conectar su cuenta los usuarios agregados en el Dashboard.
  Normalmente basta con que se conecte quien hace de anfitrión.
