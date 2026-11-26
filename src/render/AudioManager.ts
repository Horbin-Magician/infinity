import type { EventBus } from '@/core/EventBus';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unsubscribers: Array<() => void> = [];

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  playUiSound(kind: 'hover' | 'click' | 'confirm' | 'buy' | 'equip' | 'error' | 'watch'): void {
    this.unlock();
    if (kind === 'hover') {
      this.playTone(920, 1080, 0.025, 'sine', 0.03);
    } else if (kind === 'click') {
      this.playTone(540, 760, 0.045, 'triangle', 0.07);
    } else if (kind === 'confirm') {
      this.playTone(440, 660, 0.08, 'triangle', 0.09);
      this.playTone(660, 990, 0.11, 'sine', 0.07);
    } else if (kind === 'buy') {
      this.playTone(523.25, 783.99, 0.09, 'triangle', 0.11);
      this.playTone(783.99, 1046.5, 0.14, 'sine', 0.09);
    } else if (kind === 'equip') {
      this.playNoiseBurst(0.05, 900, 0.09);
      this.playTone(320, 480, 0.07, 'square', 0.06);
    } else if (kind === 'error') {
      this.playTone(190, 120, 0.12, 'sawtooth', 0.11);
    } else if (kind === 'watch') {
      this.playTone(680, 340, 0.14, 'sine', 0.09);
    }
  }

  bindEvents(events: EventBus): void {
    this.dispose();
    this.unsubscribers.push(
      events.on('fire', (e) => {
        if (e.weaponId === 'shotgun_pump') {
          this.playNoiseBurst(0.18, 160, 0.32);
          this.playTone(95, 42, 0.16, 'sawtooth', 0.25);
        } else if (e.weaponId === 'cinnabar_revolver') {
          this.playNoiseBurst(0.12, 320, 0.22);
          this.playTone(540, 180, 0.18, 'triangle', 0.18);
        } else {
          this.playNoiseBurst(0.08, 420, 0.16);
          this.playTone(180, 75, 0.08, 'square', 0.12);
        }
      }),
      events.on('melee_swing', (e) => {
        if (e.weaponId === 'vibro_blade') {
          this.playTone(420, 920, 0.14, 'sawtooth', 0.14);
        } else if (e.weaponId === 'peachwood_sword') {
          this.playTone(680, 320, 0.2, 'sine', 0.16);
        } else {
          this.playNoiseBurst(0.11, 240, 0.18);
        }
      }),
      events.on('hit', (e) => {
        if (e.target === 'player') {
          this.playTone(130, 55, 0.18, 'sawtooth', 0.26);
        } else if (e.resisted) {
          this.playTone(900, 720, 0.06, 'square', 0.09);
        } else if (e.weakness || e.isCrit) {
          this.playTone(520, 880, 0.1, 'triangle', 0.16);
        } else {
          this.playTone(210, 110, 0.07, 'triangle', 0.11);
        }
      }),
      events.on('explosion', () => {
        this.playNoiseBurst(0.45, 95, 0.4);
        this.playTone(110, 28, 0.42, 'sawtooth', 0.3);
      }),
      events.on('reload', (e) => {
        if (e.state === 'perfect') {
          this.playTone(640, 1040, 0.12, 'triangle', 0.18);
        } else if (e.state === 'start') {
          this.playTone(320, 240, 0.06, 'square', 0.08);
        } else {
          this.playTone(420, 580, 0.08, 'triangle', 0.11);
        }
      }),
      events.on('gene_lock_start', () => {
        this.playTone(220, 55, 0.55, 'sawtooth', 0.28);
        this.playTone(440, 880, 0.35, 'sine', 0.14);
      }),
      events.on('rule_warning', () => {
        // Eerie high bell / suona tone
        this.playTone(784, 740, 0.55, 'sawtooth', 0.15);
        this.playTone(1174, 1108, 0.65, 'sine', 0.12);
      }),
      events.on('rule_violation', () => {
        this.playTone(190, 48, 0.5, 'sawtooth', 0.32);
      }),
      events.on('interact', () => {
        this.playTone(480, 720, 0.12, 'sine', 0.14);
      }),
      events.on('god_pillar', () => {
        this.playTone(261.6, 523.2, 0.65, 'sine', 0.16);
        this.playTone(392.0, 784.0, 0.65, 'triangle', 0.12);
      }),
      events.on('dash', () => {
        this.playNoiseBurst(0.1, 600, 0.12);
      }),
      events.on('heal', () => {
        this.playTone(440, 660, 0.22, 'sine', 0.14);
      })
    );
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(durationSec: number, filterFreq: number, volume: number): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + durationSec + 0.02);
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }
}
