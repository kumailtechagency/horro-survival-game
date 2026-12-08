import { NightType, SurfaceType } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  // Multi-layered wind, canopy rustle & eerie deep-jungle horror drone
  private windSrc: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private canopyFilter: BiquadFilterNode | null = null;
  private canopyGain: GainNode | null = null;

  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;

  private ambientCallTimer = 2.2;
  private cricketTimer = 0.8;
  private muted = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      // Shared looped pink-brown noise buffer for footsteps, wind, canopy leaves, and thunder
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2.5, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.45));
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.03);
    }
    if (muted) {
      this.stopEngine();
      this.stopWind();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateWind(
    active: boolean,
    windStrength: number,
    elapsed: number,
    deepJungleFactor = 0,
    isNight = false,
    nightType: NightType = 'clear_moon',
    dt = 0.016,
  ): void {
    if (this.muted || !active || !this.ctx || !this.masterGain || !this.noiseBuffer) {
      this.stopWind();
      return;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;

    // 1. Forest Wind & High Canopy Leaf Rustle
    if (!this.windSrc || !this.windFilter || !this.windGain || !this.canopyFilter || !this.canopyGain) {
      this.windSrc = this.ctx.createBufferSource();
      this.windSrc.buffer = this.noiseBuffer;
      this.windSrc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 310;
      this.windFilter.Q.value = 1.1;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.001;

      this.canopyFilter = this.ctx.createBiquadFilter();
      this.canopyFilter.type = 'bandpass';
      this.canopyFilter.frequency.value = 1450;
      this.canopyFilter.Q.value = 1.6;

      this.canopyGain = this.ctx.createGain();
      this.canopyGain.gain.value = 0.001;

      this.windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);

      this.windSrc.connect(this.canopyFilter);
      this.canopyFilter.connect(this.canopyGain);
      this.canopyGain.connect(this.masterGain);

      this.windSrc.start(now);
    }

    const gust = 0.65 + 0.35 * Math.sin(elapsed * 0.55) + 0.2 * Math.cos(elapsed * 1.35);
    const freq = 190 + windStrength * 270 * gust;
    const vol = Math.min(0.24, 0.032 + windStrength * 0.075 * gust);
    this.windFilter.frequency.setTargetAtTime(freq, now, 0.15);
    this.windGain.gain.setTargetAtTime(vol, now, 0.2);

    const rustleVol = Math.min(0.14, (0.018 + windStrength * 0.045 + deepJungleFactor * 0.035) * gust);
    this.canopyFilter.frequency.setTargetAtTime(1150 + gust * 520, now, 0.15);
    this.canopyGain.gain.setTargetAtTime(rustleVol, now, 0.2);

    // 2. Eerie Deep-Jungle & Night Horror Sub-Bass Tension Drone
    const horrorLevel = Math.min(
      1,
      deepJungleFactor * 0.75 +
        (isNight ? 0.55 : 0) +
        (isNight && (nightType === 'predator_blood' || nightType === 'dense_fog') ? 0.3 : 0),
    );

    if (!this.droneOsc1 || !this.droneOsc2 || !this.droneFilter || !this.droneGain) {
      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc1.type = 'sawtooth';
      this.droneOsc2.type = 'triangle';
      this.droneOsc1.frequency.value = 55; // A1 sub-drone
      this.droneOsc2.frequency.value = 82.1; // Detuned E2 fifth for eerie dissonance

      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 135;
      this.droneFilter.Q.value = 2.4;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.0001;

      this.droneOsc1.connect(this.droneFilter);
      this.droneOsc2.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);

      this.droneOsc1.start(now);
      this.droneOsc2.start(now);
    }

    const dronePitchWobble = Math.sin(elapsed * 0.42) * 1.4;
    this.droneOsc1.frequency.setTargetAtTime(53 + dronePitchWobble, now, 0.25);
    this.droneOsc2.frequency.setTargetAtTime(79.2 - dronePitchWobble * 0.8, now, 0.25);
    this.droneFilter.frequency.setTargetAtTime(110 + horrorLevel * 120 + Math.sin(elapsed * 0.7) * 28, now, 0.25);
    this.droneGain.gain.setTargetAtTime(horrorLevel * 0.13, now, 0.35);

    // 3. Continuous Jungle Crickets / Cicadas Pulse
    this.cricketTimer -= dt;
    if (this.cricketTimer <= 0) {
      this.cricketTimer = isNight || deepJungleFactor > 0.35 ? 1.1 + Math.random() * 1.4 : 2.2 + Math.random() * 2.5;
      this.playJungleInsectPulse(isNight ? 0.065 : 0.038 + deepJungleFactor * 0.025);
    }

    // 4. Periodic 3D Wildlife & Scary Deep-Jungle Audio Calls (Howls, Owls, Twig Snaps, Growls, Birds)
    this.ambientCallTimer -= dt;
    if (this.ambientCallTimer <= 0) {
      const scaryZone = isNight || deepJungleFactor > 0.32;
      this.ambientCallTimer = scaryZone ? 3.4 + Math.random() * 4.2 : 4.5 + Math.random() * 5.0;
      const roll = Math.random();
      if (scaryZone) {
        if (roll < 0.28) {
          this.playEerieWolfHowl(0.5 + horrorLevel * 0.45);
        } else if (roll < 0.54) {
          this.playHauntingOwlHoot(0.55 + horrorLevel * 0.35);
        } else if (roll < 0.78) {
          this.playDarkTwigSnap(0.6 + horrorLevel * 0.35);
        } else {
          this.playDeepBeastGrowl(0.55 + horrorLevel * 0.4);
        }
      } else {
        if (roll < 0.55) {
          this.playJungleBirdCall();
        } else if (roll < 0.82) {
          this.playHauntingOwlHoot(0.38);
        } else {
          this.playDarkTwigSnap(0.42);
        }
      }
    }
  }

  public stopWind(): void {
    if (this.windSrc) {
      try {
        this.windSrc.stop();
        this.windSrc.disconnect();
      } catch {
        // ignore
      }
      this.windSrc = null;
    }
    for (const node of [this.windFilter, this.windGain, this.canopyFilter, this.canopyGain]) {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // ignore
        }
      }
    }
    this.windFilter = null;
    this.windGain = null;
    this.canopyFilter = null;
    this.canopyGain = null;

    for (const osc of [this.droneOsc1, this.droneOsc2]) {
      if (osc) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      }
    }
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    if (this.droneFilter) {
      try {
        this.droneFilter.disconnect();
      } catch {
        // ignore
      }
      this.droneFilter = null;
    }
    if (this.droneGain) {
      try {
        this.droneGain.disconnect();
      } catch {
        // ignore
      }
      this.droneGain = null;
    }
  }

  private playJungleInsectPulse(volume: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(3950 + Math.random() * 450, now);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(38, now);
    modGain.gain.setValueAtTime(volume * 0.5, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.68);

    mod.connect(modGain);
    modGain.connect(gain.gain);
    carrier.connect(gain);
    gain.connect(this.masterGain);

    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 0.7);
    mod.stop(now + 0.7);
  }

  public playEerieWolfHowl(intensity = 0.75): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    const basePitch = 215 + Math.random() * 45;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(basePitch * 0.78, now);
    osc.frequency.exponentialRampToValueAtTime(basePitch * 1.48, now + 0.55);
    osc.frequency.setValueAtTime(basePitch * 1.44, now + 1.35);
    osc.frequency.exponentialRampToValueAtTime(basePitch * 0.72, now + 2.35);

    sub.type = 'sine';
    sub.frequency.setValueAtTime(basePitch * 0.39, now);
    sub.frequency.exponentialRampToValueAtTime(basePitch * 0.74, now + 0.55);
    sub.frequency.exponentialRampToValueAtTime(basePitch * 0.36, now + 2.35);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.Q.value = 3.2;

    const peak = Math.min(0.28, 0.14 * intensity);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.42);
    gain.gain.setValueAtTime(peak * 0.85, now + 1.4);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.45);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    sub.start(now);
    osc.stop(now + 2.5);
    sub.stop(now + 2.5);
  }

  public playHauntingOwlHoot(intensity = 0.65): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes: [number, number, number][] = [
      [0, 325, 0.28],
      [0.36, 310, 0.52],
    ];
    for (const [offset, freq, dur] of notes) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.86, now + offset + dur);

      const vol = Math.min(0.24, 0.15 * intensity);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(vol, now + offset + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + offset + dur);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    }
  }

  public playDarkTwigSnap(intensity = 0.7): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2150, now);
    filter.Q.value = 3.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.32, 0.22 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.075);

    // Woody crack resonance
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(520, now);
    pop.frequency.exponentialRampToValueAtTime(130, now + 0.045);
    popGain.gain.setValueAtTime(0.16 * intensity, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    pop.connect(popGain);
    popGain.connect(this.masterGain);
    pop.start(now);
    pop.stop(now + 0.055);
  }

  public playDeepBeastGrowl(intensity = 0.7): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(72, now);
    osc.frequency.linearRampToValueAtTime(54, now + 1.1);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(19, now);
    lfoGain.gain.setValueAtTime(14, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(210, now);

    const vol = Math.min(0.28, 0.18 * intensity);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 1.25);
    lfo.stop(now + 1.25);
  }

  private playJungleBirdCall(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const base = 1480 + Math.random() * 520;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.15;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.32, t + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + 0.12);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  public playFootstep(surface: SurfaceType, intensity = 0.7): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const pitchJitter = 0.88 + Math.random() * 0.24;

    if (surface === 'wood') {
      // Hollow Heavy Timber Deck / Tower Staircase Knock + Subtle Creak
      const knockOsc = this.ctx.createOscillator();
      const knockGain = this.ctx.createGain();
      knockOsc.type = 'triangle';
      knockOsc.frequency.setValueAtTime(148 * pitchJitter, now);
      knockOsc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
      knockGain.gain.setValueAtTime(Math.min(0.36, 0.18 + intensity * 0.18), now);
      knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      knockOsc.connect(knockGain);
      knockGain.connect(this.masterGain);
      knockOsc.start(now);
      knockOsc.stop(now + 0.13);

      // Hollow board slapback + occasional eerie plank creak
      if (Math.random() < 0.34) {
        const creakOsc = this.ctx.createOscillator();
        const creakGain = this.ctx.createGain();
        creakOsc.type = 'sawtooth';
        creakOsc.frequency.setValueAtTime(290 * pitchJitter, now + 0.02);
        creakOsc.frequency.linearRampToValueAtTime(210 * pitchJitter, now + 0.14);
        const cf = this.ctx.createBiquadFilter();
        cf.type = 'bandpass';
        cf.frequency.value = 380;
        cf.Q.value = 5.5;
        creakGain.gain.setValueAtTime(0.001, now + 0.02);
        creakGain.gain.linearRampToValueAtTime(0.075 * intensity, now + 0.05);
        creakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        creakOsc.connect(cf);
        cf.connect(creakGain);
        creakGain.connect(this.masterGain);
        creakOsc.start(now + 0.02);
        creakOsc.stop(now + 0.17);
      }
      return;
    }

    // Layer 1: Deep Grounded Boot Thud (heavier & more ominous in dark forest)
    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'triangle';
    const thudFreq = surface === 'water' ? 74 : surface === 'mud' ? 62 : surface === 'trail' ? 102 : 84;
    thudOsc.frequency.setValueAtTime(thudFreq * pitchJitter, now);
    thudOsc.frequency.exponentialRampToValueAtTime(30, now + 0.11);
    const thudVol = Math.min(0.36, 0.15 + intensity * 0.18);
    thudGain.gain.setValueAtTime(thudVol, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.115);
    thudOsc.connect(thudGain);
    thudGain.connect(this.masterGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.12);

    // Layer 2: Crisp Grass / Leaf Rustle / Gravel / Water Crunch / Wet Mud Squelch
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    if (surface === 'mud') {
      filter.frequency.setValueAtTime(220 * pitchJitter, now);
      filter.frequency.exponentialRampToValueAtTime(580 * pitchJitter, now + 0.11);
      filter.frequency.exponentialRampToValueAtTime(250 * pitchJitter, now + 0.21);
      filter.Q.value = 3.4;
    } else {
      const baseFreq =
        surface === 'snow'
          ? 1350
          : surface === 'sand'
          ? 1650
          : surface === 'water'
          ? 620
          : surface === 'trail'
          ? 1020
          : 740;
      filter.frequency.value = baseFreq * pitchJitter;
      filter.Q.value = surface === 'water' ? 1.3 : 1.8;
    }

    const gain = this.ctx.createGain();
    const vol = Math.min(0.36, 0.16 + intensity * 0.18);
    const dur = surface === 'water' || surface === 'mud' ? 0.22 : 0.135;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.02);

    // Layer 3: Subtle eerie forest floor twig/leaf echo delay
    if (surface === 'grass' || surface === 'trail') {
      const echo = this.ctx.createBufferSource();
      echo.buffer = this.noiseBuffer;
      const ef = this.ctx.createBiquadFilter();
      ef.type = 'bandpass';
      ef.frequency.value = 1480 * pitchJitter;
      ef.Q.value = 2.6;
      const eg = this.ctx.createGain();
      eg.gain.setValueAtTime(0.001, now + 0.09);
      eg.gain.linearRampToValueAtTime(0.055 * intensity, now + 0.11);
      eg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      echo.connect(ef);
      ef.connect(eg);
      eg.connect(this.masterGain);
      echo.start(now + 0.085);
      echo.stop(now + 0.25);
    }
  }

  public playJump(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(295, now + 0.13);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playLand(intensity: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110 + intensity * 30, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
    gain.gain.setValueAtTime(Math.min(0.46, 0.2 + intensity * 0.26), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);

    // Leaf/dirt crunch on landing
    this.playFootstep('grass', Math.min(1, intensity + 0.25));
  }

  public playSplash(intensity: number, isMud = false): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isMud ? 460 : 980, now);
    filter.frequency.exponentialRampToValueAtTime(isMud ? 180 : 290, now + 0.36);
    filter.Q.value = isMud ? 2.6 : 1.1;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.42, 0.18 + intensity * 0.24), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.4);
  }

  public playImpact(intensity: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 140 * (0.92 + Math.random() * 0.16);
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.15);
    gain.gain.setValueAtTime(Math.min(0.42, 0.16 + intensity * 0.26), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playKineticBlast(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1050, now);
    filter.frequency.exponentialRampToValueAtTime(150, now + 0.27);

    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playLaptopToggle(open: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = open ? [440, 660] : [580, 390];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.14, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.09);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.1);
    });
  }

  public playBeaconScan(isFinal: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const chord = isFinal ? [392, 493.88, 587.33, 783.99] : [330, 440, 554.37];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.075);
      gain.gain.setValueAtTime(0.2, now + idx * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.44);
    });
  }

  public updateEngine(active: boolean, speedAbs: number): void {
    if (this.muted || !active || !this.ctx || !this.masterGain) {
      this.stopEngine();
      return;
    }
    const now = this.ctx.currentTime;
    if (!this.engineOsc || !this.engineSubOsc || !this.engineGain) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.08;

      this.engineOsc.connect(filter);
      this.engineSubOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start(now);
      this.engineSubOsc.start(now);
    }
    const freq = 54 + Math.min(118, speedAbs * 4.1);
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.08 + Math.min(0.11, speedAbs * 0.004), now, 0.08);
  }

  public stopEngine(): void {
    for (const osc of [this.engineOsc, this.engineSubOsc]) {
      if (osc) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // already stopped
        }
      }
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    if (this.engineGain) {
      try {
        this.engineGain.disconnect();
      } catch {
        // ignore
      }
      this.engineGain = null;
    }
  }

  public playFlashlightClick(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.038);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playRefuel(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [220, 290, 360, 440].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.18, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.15);
    });
  }

  public playWoodPickup(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(105, now + 0.1);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playRadioChime(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [880, 1175].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.13, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.13);
    });
  }

  public playAnimalInspect(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.18, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.24);
    });
  }

  public playThunder(): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(190, now);
    filter.frequency.exponentialRampToValueAtTime(44, now + 1.75);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.48, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.95);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 2.0);
  }

  public playRifleShot(): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Punchy low-end barrel boom
    const boom = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(165, now);
    boom.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    boomGain.gain.setValueAtTime(0.45, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    boom.connect(boomGain);
    boomGain.connect(this.masterGain);
    boom.start(now);
    boom.stop(now + 0.25);

    // Sharp muzzle crack + long dark forest echo tail
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950, now);
    filter.frequency.exponentialRampToValueAtTime(310, now + 0.65);
    filter.Q.value = 0.85;
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.52, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    crack.connect(filter);
    filter.connect(cGain);
    cGain.connect(this.masterGain);
    crack.start(now);
    crack.stop(now + 0.75);
  }

  public playEntityScreech(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(590, now);
    osc1.frequency.exponentialRampToValueAtTime(185, now + 0.88);
    osc2.frequency.setValueAtTime(628, now);
    osc2.frequency.exponentialRampToValueAtTime(168, now + 0.88);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(42, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, now);
    filter.Q.value = 2.4;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + 0.95);
    osc2.stop(now + 0.95);
    lfo.stop(now + 0.95);
  }

  public playDoorKnock(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const offsets = [0, 0.27, 0.56];
    for (const off of offsets) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(118, now + off);
      osc.frequency.exponentialRampToValueAtTime(44, now + off + 0.14);
      g.gain.setValueAtTime(0.32, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.17);
    }
  }

  public playBinocularsClick(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.exponentialRampToValueAtTime(740, now + 0.045);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playCookingSizzle(): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2400, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.08);
    g.gain.setValueAtTime(0.18, now + 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.08);
  }

  public dispose(): void {
    this.stopEngine();
    this.stopWind();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
