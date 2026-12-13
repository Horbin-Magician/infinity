import type { EventBus } from '@/core/EventBus';
import type { GamePhase, RunResult } from '@/core/types';

export interface MusicState {
  phase: GamePhase;
  paused?: boolean;
  outcome?: RunResult['outcome'];
  dungeonId: string | null;
  street?: boolean;
  tension: number; // 0 (calm) .. 1 (boss / extraction / gene lock / red candle)
  redCandleActive: boolean;
  geneLockActive: boolean;
}

const PENTATONIC_MANOR = [146.83, 164.81, 196.0, 220.0, 261.63, 293.66]; // D3 E3 G3 A3 C4 D4
const HIVE_BASS_NOTES = [55.0, 55.0, 61.74, 51.91]; // A1, A1, B1, G#1
const HUB_CHORD_NOTES = [130.81, 196.0, 246.94, 293.66]; // C3 G3 B3 D4 ethereal pad

export class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 1;
  private master: GainNode | null = null;
  private mix: DynamicsCompressorNode | null = null;
  private noise: AudioBuffer | null = null;
  private unsubscribers: Array<() => void> = [];
  private bgmInterval: number | null = null;
  private bgmStep = 0;
  private musicState: MusicState = {
    phase: 'title',
    dungeonId: null,
    tension: 0,
    redCandleActive: false,
    geneLockActive: false,
  };

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(this.ctx.destination);
        // Headroom for simultaneous impacts, notes and room ambience.
        this.mix = this.ctx.createDynamicsCompressor();
        this.mix.threshold.value = -13;
        this.mix.knee.value = 9;
        this.mix.ratio.value = 5;
        this.mix.attack.value = 0.004;
        this.mix.release.value = 0.18;
        this.mix.connect(this.master);
        document.addEventListener('visibilitychange', this.applyVolume);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.ensureBgmLoop();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolume();
  }

  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.max(0, Math.min(1, volume));
    this.applyVolume();
  }

  private readonly applyVolume = () => {
    if (!this.master || !this.ctx) return;
    const target = this.muted || document.hidden ? 0 : this.volume;
    // Also fade notes already playing when the user mutes or changes tab.
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.008);
  };

  isMuted(): boolean {
    return this.muted;
  }

  updateMusicState(next: MusicState): void {
    if (next.phase !== this.musicState.phase || next.dungeonId !== this.musicState.dungeonId || next.street !== this.musicState.street) {
      this.bgmStep = 0;
      if (next.phase === 'result' && next.outcome) {
        if (next.outcome === 'extracted') this.chime([261.63, 392, 493.88, 587.33], 0.14);
        else this.chime([220, 207.65, 146.83], 0.23);
      }
    }
    this.musicState = next;
  }

  private ensureBgmLoop(): void {
    if (typeof window === 'undefined' || this.bgmInterval !== null) return;
    // 250ms rhythmic step scheduler driving procedural adaptive ambience & BGM
    this.bgmInterval = window.setInterval(() => {
      this.tickBgmStep();
    }, 250);
  }

  private tickBgmStep(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (this.musicState.paused || document.hidden || this.volume === 0) return;
    const step = this.bgmStep++;
    const { phase, dungeonId, tension, redCandleActive, geneLockActive } = this.musicState;

    if (phase === 'title' || phase === 'hub' || phase === 'result') {
      // Ethereal Main God Sanctuary ambient pad every 8 steps (2s)
      if (step % 8 === 0) {
        const note = HUB_CHORD_NOTES[(step / 8) % HUB_CHORD_NOTES.length]!;
        this.playPadTone(note, 2.3, 'sine', 0.028);
        this.playPadTone(note * 1.5, 2.0, 'triangle', 0.012);
      }
      return;
    }

    // Dungeon adaptive BGM by world genre + dynamic combat tension
    const highTension = tension >= 0.55 || geneLockActive;

    if (this.musicState.street) {
      const tide = [98, 110, 87.31, 73.42][Math.floor(step / 16) % 4]!;
      if (!(step % 8)) {
        this.playPadTone(tide, 3.6, 'triangle', .018);
        this.playPadTone(tide * 1.5, 3.1, 'sine', .02);
      }
      if (step % 16 === 10) this.playTone(tide * 4, tide * 3.98, 1.8, 'sine', .026);
      if (highTension && step % 2 === 0) this.playTone(95, 44, .14, 'triangle', .05);
    } else if (dungeonId === 'huaiyin_manor') {
      if (redCandleActive) {
        // Eerie tense drone while red candle is extinguished
        if (step % 4 === 0) {
          this.playPadTone(73.42, 0.95, 'sawtooth', 0.025, 260);
        }
        return;
      }
      // Sparse eerie pentatonic bell / guzheng plucks + low shrine hum
      if (step % 8 === 0) {
        this.playPadTone(73.42, 2.1, 'sine', 0.032);
      }
      const pluckMod = highTension ? 2 : 6;
      if (step % pluckMod === 0) {
        const idx = [0, 3, 4, 2, 1, 5, 3, 2][(step / pluckMod) % 8]!;
        const freq = PENTATONIC_MANOR[idx]! * (highTension ? 2 : 1);
        this.playTone(freq, freq * 0.985, 0.55, 'triangle', highTension ? 0.038 : 0.024);
      }
      if (highTension && step % 2 === 1) {
        this.playTone(98, 48, 0.14, 'sine', 0.045);
      }
    } else if (dungeonId === 'zero_express') {
      // Steampunk express rail chug rhythm (du-du-CHUG) + tense brass pulse
      const railAccent = step % 4 === 0 || step % 4 === 2;
      if (railAccent || highTension) {
        this.playNoiseBurst(0.06, railAccent ? 380 : 620, highTension ? 0.045 : 0.025);
      }
      if (step % 4 === 0) {
        const bass = highTension ? 82.41 : 65.41;
        this.playPadTone(bass, 0.42, 'sawtooth', highTension ? 0.038 : 0.022, 320);
      }
      if (highTension && step % 2 === 0) {
        const arp = step % 8 < 4 ? 220 : 261.63;
        this.playTone(arp, arp * 0.96, 0.18, 'square', 0.022);
      }
    } else {
      // Abyss Hive: cold dark sci-fi industrial sub-pulse
      if (step % 4 === 0) {
        const bass = HIVE_BASS_NOTES[Math.floor(step / 4) % HIVE_BASS_NOTES.length]!;
        this.playPadTone(
          bass,
          0.9,
          'sawtooth',
          highTension ? 0.042 : 0.024,
          highTension ? 360 : 180
        );
      }
      if (highTension && step % 2 === 0) {
        this.playTone(110, 52, 0.13, 'triangle', 0.05);
        if (step % 4 === 2) {
          this.playNoiseBurst(0.045, 1100, 0.032);
        }
      }
    }
  }

  playUiSound(kind: 'hover' | 'click' | 'confirm' | 'buy' | 'equip' | 'error' | 'watch'): void {
    // Pointer hover alone cannot grant browser audio permissions.
    if (kind !== 'hover') this.unlock();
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
    this.unbindEvents();
    this.unsubscribers.push(
      events.on('telephone', ({ strength }) => {
        for (const delay of [0, .085, .17, .45, .535, .62]) {
          this.playTone(935, 908, .16, 'triangle', .048 * strength, delay);
          this.playTone(1250, 1200, .13, 'sine', .028 * strength, delay);
        }
      }),
      events.on('masonry', ({ heavy }) => {
        this.playNoiseBurst(.13, heavy ? 270 : 810, .15);
        this.playTone(heavy ? 125 : 240, 68, .12, 'triangle', .14);
      }),
      events.on('purge_lock', () => {
        this.playTone(348, 696, .22, 'triangle', .1);
        this.playTone(696, 696, .35, 'sine', .085, .23);
        this.playTone(110, 70, .56, 'triangle', .1);
      }),
      events.on('heartbeat', ({ synced }) => {
        if (synced) this.playTone(660, 880, .22, 'sine', .065);
        else {
          this.playTone(152, 81, .16, 'sine', .17);
          this.playTone(125, 76, .14, 'sine', .14, .21);
        }
      }),
      events.on('novelty', ({ cue }) => {
        if (cue === 'bell') {
          this.playTone(1175, 1175, .7, 'sine', .14);
          this.playTone(1760, 1760, .45, 'sine', .09);
        } else if (cue === 'duck') {
          this.playTone(520, 245, .18, 'sawtooth', .1);
          this.playTone(1040, 490, .14, 'triangle', .1);
        } else {
          this.playTone(830, 365, .4, 'triangle', .14);
          this.playTone(855, 370, .3, 'sine', .08);
        }
      }),
      events.on('fire', (e) => {
        if (e.ray !== 'primary') return;
        if (e.weaponId === 'disco') {
          this.playTone(659, 493, .15, 'sine', .08);
          this.playTone(493, 659, .13, 'sine', .038, .082);
          return;
        }
        if (e.weaponId === 'brush') {
          this.playNoiseBurst(.093, 2650, .089);
          this.playTone(974, 286, .19, 'triangle', .062);
          return;
        }
        if (e.weaponId === 'sunwheel') {
          this.playNoiseBurst(.21, 490, .17);
          this.playTone(221, 92, .22, 'triangle', .106);
          this.playTone(880, 660, .31, 'sine', .052);
          return;
        }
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
        if (e.weaponId === 'fan') {
          this.playNoiseBurst(.16, 1800, .085);
          this.playTone(1180, 1640, .23, 'sine', .049);
        } else if (e.weaponId === 'lantern') {
          this.playNoiseBurst(.24, 330, .15);
          this.playTone(160, 78, .31, 'triangle', .12);
          if (e.bonus === 'refund') {
            this.playTone(587, 587, .26, 'sine', .065, .16);
            this.playTone(880, 880, .32, 'sine', .05, .24);
          }
        } else if (e.weaponId === 'pan') {
          this.playNoiseBurst(.128, 580, .104);
          if (e.contacts) {
            this.playTone(740, 710, .28, 'sine', .14);
            this.playTone(1320, 1300, .16, 'triangle', .08);
            if (e.bonus === 'interrupt') this.playTone(1910, 1720, .31, 'sine', .055, .029);
          }
        } else if (e.weaponId === 'vibro_blade') {
          this.playTone(420, 920, 0.14, 'sawtooth', 0.14);
        } else if (e.weaponId === 'peachwood_sword') {
          this.playTone(680, 320, 0.2, 'sine', 0.16);
        } else {
          this.playNoiseBurst(0.11, 240, 0.18);
        }
      }),
      events.on('hit', (e) => {
        if (e.guarded) {
          this.playTone(515, 411, .11, 'triangle', .094);
          this.playNoiseBurst(.065, 1200, .09);
        } else if (e.target === 'player') {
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
        this.playTone(784, 740, 0.55, 'sawtooth', 0.15);
        this.playTone(1174, 1108, 0.65, 'sine', 0.12);
      }),
      events.on('rule_violation', () => {
        this.playTone(190, 48, 0.5, 'sawtooth', 0.32);
      }),
      events.on('interact', ({ kind }) => {
        if (kind === 'door' || kind === 'extraction') return;
        if (kind === 'generator' || kind === 'brake_lock' || kind === 'copper_coin') {
          const notes = kind === 'copper_coin' ? [293.66, 440, 587.33] : [196, 293.66, 392];
          this.chime(notes, 0.095);
        } else {
          this.playTone(480, 720, 0.12, 'sine', 0.11);
        }
      }),
      events.on('gong', () => {
        this.playNoiseBurst(.09, 1120, .075);
        this.playTone(181, 163, 1.87, 'sine', .19);
        this.playTone(407, 383, 1.32, 'sine', .093);
        this.playTone(611, 576, .91, 'sine', .067, .03);
        this.playTone(858, 800, .63, 'sine', .043, .05);
      }),
      events.on('echo', ({ status, progress }) => {
        if (status === 'expired') this.chime([392, 246.94], 0.1);
        else if (status === 'complete') this.chime([493.88, 587.33, 783.99, 987.77], 0.1);
        else {
          const root = [261.63, 392, 493.88][progress] ?? 587.33;
          this.chime([root, root * 2], 0.12);
        }
      }),
      events.on('extraction_start', () => {
        this.chime([220, 164.81, 220], 0.17);
      }),
      events.on('god_pillar', () => {
        this.playTone(261.6, 523.2, 0.65, 'sine', 0.16);
        this.playTone(392.0, 784.0, 0.65, 'triangle', 0.12);
      }),
      events.on('footfall', ({ foot, sneak, muffled, speed }) => {
        const manor = this.musicState.dungeonId === 'huaiyin_manor';
        const rail = this.musicState.dungeonId === 'zero_express';
        const pitch = (manor ? 172 : rail ? 138 : 109) * (foot === 'L' ? 1.027 : .966);
        const weight = Math.min(1.1, Math.sqrt(speed / (sneak ? 2.53 : 4.6)));
        const gain = (sneak ? .008 : .028) * (muffled ? .62 : 1) * weight;
        this.playTone(pitch, pitch * .49, .085, 'sine', gain);
        this.playNoiseBurst(.076, manor ? 750 : rail ? 1550 : 1130, gain * 1.18);
        if (rail) this.playTone(612, 591, .089, 'sine', gain * .27, .009);
      }),
      events.on('dash', ({ kind }) => {
        this.playNoiseBurst(kind === 'roll' ? .11 : .2, kind === 'blood_mist' ? 430 : 800, .12);
        if (kind === 'spirit_step') this.playTone(660, 988, .17, 'sine', .06);
      }),
      events.on('landing', ({ kind }) => {
        this.playTone(kind === 'roll' ? 136 : 103, 49, .14, 'sine', .084);
        this.playNoiseBurst(.092, kind === 'blood_mist' ? 570 : 1140, .068);
      }),
      events.on('heal', () => {
        this.playTone(440, 660, 0.22, 'sine', 0.14);
      }),
      events.on('sonar_pulse', () => {
        this.playTone(980, 1480, 0.32, 'sine', 0.14);
        this.playTone(490, 740, 0.42, 'triangle', 0.08);
      }),
      events.on('parry', () => {
        this.playTone(1240, 2100, 0.16, 'triangle', 0.2);
        this.playNoiseBurst(0.08, 1800, 0.16);
      }),
      events.on('evade', () => {
        this.playTone(740, 1480, .19, 'sine', .09);
        this.playTone(1109, 1479, .26, 'sine', .058, .055);
      }),
      events.on('shield_hit', ({ broken }) => {
        this.playTone(790, broken ? 147 : 660, broken ? .28 : .1, 'triangle', .11);
        if (broken) this.playNoiseBurst(.15, 2380, .073);
      }),
      events.on('boss_warning', ({ kind }) => {
        if (kind === 'rush') {
          this.playNoiseBurst(.27, 180, .12);
          this.playTone(92, 176, .3, 'triangle', .13);
        } else if (kind === 'blink') {
          this.playTone(988, 932, .36, 'sine', .091);
          this.playTone(1480, 1397, .32, 'sine', .053, .048);
        } else {
          this.playTone(466, 932, .17, 'triangle', .081);
        }
      }),
      events.on('boss_arrival', ({ kind }) => {
        if (kind === 'rush') this.playTone(135, 43, .22, 'triangle', .16);
        this.playNoiseBurst(.19, kind === 'rush' ? 240 : 1200, .094);
      }),
      events.on('door_toggle', () => {
        this.playNoiseBurst(0.14, 340, 0.14);
        this.playTone(180, 110, 0.15, 'square', 0.09);
      }),
      events.on('enemy_fire', () => {
        this.playNoiseBurst(0.09, 520, 0.16);
        this.playTone(320, 110, 0.1, 'sawtooth', 0.14);
      })
    );
  }

  /** Schedule a short phrase against the audio clock, without timer drift. */
  private chime(notes: readonly number[], spacing: number): void {
    notes.forEach((note, i) => {
      this.playTone(note, note * 0.995, 0.76, 'sine', 0.088, i * spacing);
      this.playTone(note * 2, note * 2, 0.27, 'triangle', 0.026, i * spacing + 0.025);
    });
  }

  private playPadTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    lowpassHz = 600
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpassHz, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.25, durationSec * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.mix!);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.mix!);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(durationSec: number, filterFreq: number, volume: number): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (!this.noise) {
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.mix!);
    src.start(now, Math.random());
    src.stop(now + durationSec + 0.02);
  }

  private unbindEvents(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  dispose(): void {
    this.unbindEvents();
    if (this.ctx) {
      document.removeEventListener('visibilitychange', this.applyVolume);
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
      this.mix = null;
      this.noise = null;
    }
    if (this.bgmInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}
