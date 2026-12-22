// Cuenta regresiva: onTick(restanteSeg, fracciónRestante) en cada frame, onDone al final.
export class Countdown {
  constructor(seconds, { onTick, onDone }) {
    this.ms = seconds * 1000;
    this.onTick = onTick;
    this.onDone = onDone;
    this.raf = 0;
    this.to = 0;
    this.active = false;
  }

  start() {
    this.active = true;
    this.t0 = performance.now();
    const frame = () => {
      if (!this.active) return;
      const left = Math.max(0, this.ms - (performance.now() - this.t0));
      this.onTick?.(left / 1000, left / this.ms);
      if (left > 0) this.raf = requestAnimationFrame(frame);
    };
    frame();
    // setTimeout (no rAF) para que termine aunque la pantalla no se esté dibujando
    this.to = setTimeout(() => { if (this.active) { this.stop(); this.onTick?.(0, 0); this.onDone?.(); } }, this.ms);
    return this;
  }

  stop() {
    this.active = false;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.to);
  }
}
