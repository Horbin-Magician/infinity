// A missed beat only costs the opportunity to accelerate this cycle.
// Stepping away suspends both the treatment and the rhythm.
export const CARE_RADIUS = 7;
const PERIOD = 5;
export const BEAT_WINDOW = .24;

export class Care {
  elapsed = 0;
  remaining = 42;
  synced = 0;
  private lastBeat = -1;

  get phase() { return this.elapsed % PERIOD / PERIOD; }
  get ready() {
    return this.phase >= 1 - BEAT_WINDOW && this.lastBeat !== Math.floor(this.elapsed / PERIOD);
  }

  press() {
    if (!this.ready) return false;
    this.lastBeat = Math.floor(this.elapsed / PERIOD);
    this.synced++;
    this.remaining = Math.max(0, this.remaining - 7);
    return true;
  }

  advance(dt: number) {
    const wasReady = this.ready;
    this.elapsed += dt;
    this.remaining = Math.max(0, this.remaining - dt);
    return this.ready && !wasReady;
  }
}
