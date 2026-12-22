// Motor del juego: lógica pura, sin DOM ni Spotify.
// No sabe nada de "musicales": todo lo específico viene del tema (theme).
//
// Fases de una ronda:
//   intro → loading → clip ─┬─(buzz)→ judge ─┬─(acertó algo)→ reveal
//                            │                └─(0 puntos)──→ stealIntro
//                            └─(se acabó el tiempo)─────────→ stealIntro
//   stealIntro → steal ─┬─(buzz)→ stealJudge → reveal
//                       └─(tiempo)──────────→ reveal
//   reveal → intro (siguiente equipo)  |  over (si alguien llegó a la meta)

export const DEFAULT_RULES = {
  clipSeconds: 20,        // tiempo del equipo en turno
  stealSeconds: 5,        // tiempo de "robo" del otro equipo (0 = sin robo)
  targetScore: 20,        // se juega hasta este puntaje
  pointsPerField: 1,      // puntos por cada cosa acertada (musical, canción…)
  stealPoints: 1,         // puntos si el robo acierta cualquiera de las cosas
  stealOnlyIfZero: true,  // el robo sólo ocurre si el equipo en turno sacó 0
  stealResumesMusic: true,// durante el robo la canción sigue sonando
  // Desde dónde empieza el clip: 'start' (0:00) o 'random' (entre min y max de la duración)
  clipStart: { mode: 'random', min: 0.15, max: 0.5 },
};

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Game {
  constructor(theme, { teams = ['Equipo A', 'Equipo B'], targetScore } = {}) {
    this.theme = theme;
    this.rules = { ...DEFAULT_RULES, ...theme.rules };
    if (targetScore) this.rules.targetScore = targetScore;
    this.teams = teams.map((name) => ({ name, score: 0 }));
    this.turn = 0;          // índice del equipo en turno
    this.round = 0;
    this.phase = 'intro';
    this.deck = [];         // índices de theme.tracks pendientes
    this.current = null;    // índice del track de la ronda actual
    this.result = null;     // { main, steal } de la ronda actual
    this.history = [];
  }

  // ---- getters -------------------------------------------------------------
  get track() { return this.current == null ? null : this.theme.tracks[this.current]; }
  get activeTeam() { return this.teams[this.turn]; }
  get stealIndex() { return (this.turn + 1) % this.teams.length; }
  get stealTeam() { return this.teams[this.stealIndex]; }
  get winner() { return this.teams.find((t) => t.score >= this.rules.targetScore) || null; }
  get maxMainPoints() { return this.theme.fields.length * this.rules.pointsPerField; }

  _expect(...phases) {
    if (!phases.includes(this.phase)) throw new Error(`Acción inválida en la fase "${this.phase}"`);
  }

  _draw() {
    if (!this.deck.length) this.deck = shuffle(this.theme.tracks.map((_, i) => i));
    return this.deck.pop();
  }

  // ---- ronda principal -----------------------------------------------------
  startRound() {
    this._expect('intro');
    this.round++;
    this.current = this._draw();
    this.result = { main: null, steal: null };
    this.phase = 'loading';
  }

  clipStarted() { this._expect('loading'); this.phase = 'clip'; }

  /** Alguien apretó el botón. Devuelve true si cambió de fase. */
  buzz() {
    if (this.phase === 'clip') { this.phase = 'judge'; return true; }
    if (this.phase === 'steal') { this.phase = 'stealJudge'; return true; }
    return false;
  }

  clipTimeout() {
    this._expect('clip');
    this.result.main = { buzzed: false, fields: {}, points: 0 };
    this._afterMain();
  }

  /** fields: { musical: true, song: false, ... } */
  judge(fields) {
    this._expect('judge');
    const hits = this.theme.fields.filter((f) => fields[f.key]).length;
    const points = hits * this.rules.pointsPerField;
    this.activeTeam.score += points;
    this.result.main = { buzzed: true, fields: { ...fields }, points };
    this._afterMain();
  }

  _afterMain() {
    const r = this.rules;
    const canSteal = this.teams.length > 1 && r.stealSeconds > 0 && !this.winner &&
      (this.result.main.points === 0 || !r.stealOnlyIfZero);
    if (canSteal) this.phase = 'stealIntro';
    else this._finishRound();
  }

  // ---- robo ------------------------------------------------------------------
  beginSteal() { this._expect('stealIntro'); this.phase = 'steal'; }

  stealTimeout() {
    this._expect('steal');
    this.result.steal = { buzzed: false, correct: false, points: 0 };
    this._finishRound();
  }

  judgeSteal(correct) {
    this._expect('stealJudge');
    const points = correct ? this.rules.stealPoints : 0;
    this.stealTeam.score += points;
    this.result.steal = { buzzed: true, correct: !!correct, points };
    this._finishRound();
  }

  _finishRound() {
    this.phase = 'reveal';
    this.history.push({ round: this.round, team: this.turn, track: this.current, ...this.result });
  }

  next() {
    this._expect('reveal');
    if (this.winner) { this.phase = 'over'; return; }
    this.turn = this.stealIndex;
    this.current = null;
    this.result = null;
    this.phase = 'intro';
  }

  // ---- utilidades ------------------------------------------------------------
  /** Saltar la canción actual (sólo antes de asignar puntos). Mantiene el turno. */
  get canSkip() { return ['loading', 'clip', 'judge'].includes(this.phase); }
  skip() {
    if (!this.canSkip) return false;
    this.round--;
    this.current = null;
    this.result = null;
    this.phase = 'intro';
    return true;
  }

  adjust(teamIndex, delta) {
    const t = this.teams[teamIndex];
    t.score = Math.max(0, t.score + delta);
  }

  // ---- persistencia ---------------------------------------------------------
  serialize() {
    const { turn, round, phase, deck, current, result, history, teams } = this;
    return { themeId: this.theme.id, targetScore: this.rules.targetScore, teams, turn, round, phase, deck, current, result, history };
  }

  static restore(theme, data) {
    const g = new Game(theme, { teams: data.teams.map((t) => t.name), targetScore: data.targetScore });
    Object.assign(g, {
      teams: data.teams, turn: data.turn, round: data.round, phase: data.phase,
      deck: data.deck.filter((i) => i < theme.tracks.length), current: data.current,
      result: data.result, history: data.history || [],
    });
    // Si se cerró a mitad de ronda, la retomamos en un punto estable.
    if (['loading', 'clip', 'judge'].includes(g.phase)) g.skip();
    else if (['stealIntro', 'steal', 'stealJudge'].includes(g.phase)) {
      g.result.steal = { buzzed: false, correct: false, points: 0 };
      g._finishRound();
    }
    return g;
  }
}
