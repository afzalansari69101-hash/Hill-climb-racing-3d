import { VehicleId } from './types';

function createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineHarmOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineLfo: OscillatorNode | null = null;
  private engineLfoGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Tire screech & skid noise synth
  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechPeakFilter: BiquadFilterNode | null = null;
  private screechLfo: OscillatorNode | null = null;
  private screechLfoGain: GainNode | null = null;
  private screechGain: GainNode | null = null;

  // Boost / ambient wind-rain noise synth
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;
  private coinCombo = 0;
  private lastCoinTime = 0;

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.engineGain && mute) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.04);
      }
      if (this.screechGain && mute) {
        this.screechGain.gain.setTargetAtTime(0, now, 0.03);
      }
      if (this.ambientGain && mute) {
        this.ambientGain.gain.setTargetAtTime(0, now, 0.05);
      }
    }
  }

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;
      this.noiseBuffer = createNoiseBuffer(ctx, 2.5);

      // 1. Multi-layer Engine Synthesizer (Fundamental + Harmonic + Sub-bass + Combustion LFO)
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;

      const harmOsc = ctx.createOscillator();
      harmOsc.type = 'square';
      harmOsc.frequency.value = 110;

      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.22;

      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.value = 28;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 16;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 4.5;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 2.4;
      filter.frequency.value = 220;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      osc.connect(filter);
      harmOsc.connect(harmGain);
      harmGain.connect(filter);
      subOsc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      harmOsc.start();
      subOsc.start();
      lfo.start();

      // 2. Procedural Tire Screech / Skid Synthesizer (Dual Resonant Bandpass Noise + Vibrato)
      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = this.noiseBuffer;
      screechSrc.loop = true;

      const screechBand = ctx.createBiquadFilter();
      screechBand.type = 'bandpass';
      screechBand.frequency.value = 1520;
      screechBand.Q.value = 9.5;

      const screechPeak = ctx.createBiquadFilter();
      screechPeak.type = 'peaking';
      screechPeak.frequency.value = 2350;
      screechPeak.Q.value = 6.0;
      screechPeak.gain.value = 6;

      const sLfo = ctx.createOscillator();
      sLfo.type = 'sine';
      sLfo.frequency.value = 24;
      const sLfoGain = ctx.createGain();
      sLfoGain.gain.value = 95;
      sLfo.connect(sLfoGain);
      sLfoGain.connect(screechBand.frequency);

      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;

      screechSrc.connect(screechBand);
      screechBand.connect(screechPeak);
      screechPeak.connect(screechGain);
      screechGain.connect(ctx.destination);

      screechSrc.start();
      sLfo.start();

      // 3. Ambient Rain / Wind / Nitro Whoosh Noise Bus
      const ambSrc = ctx.createBufferSource();
      ambSrc.buffer = this.noiseBuffer;
      ambSrc.loop = true;

      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'bandpass';
      ambFilter.frequency.value = 850;
      ambFilter.Q.value = 0.7;

      const ambGain = ctx.createGain();
      ambGain.gain.value = 0;

      ambSrc.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(ctx.destination);
      ambSrc.start();

      this.engineOsc = osc;
      this.engineHarmOsc = harmOsc;
      this.engineSubOsc = subOsc;
      this.engineLfo = lfo;
      this.engineLfoGain = lfoGain;
      this.engineFilter = filter;
      this.engineGain = gain;

      this.screechSource = screechSrc;
      this.screechFilter = screechBand;
      this.screechPeakFilter = screechPeak;
      this.screechLfo = sLfo;
      this.screechLfoGain = sLfoGain;
      this.screechGain = screechGain;

      this.ambientSource = ambSrc;
      this.ambientFilter = ambFilter;
      this.ambientGain = ambGain;

      this.initialized = true;
    } catch {
      // Ignore if audio context blocked
    }
  }

  public updateEngine(
    rpmRatio: number,
    vehicleId: VehicleId,
    active: boolean,
    boosting: boolean,
    throttle = false
  ) {
    if (
      !this.ctx ||
      !this.engineOsc ||
      !this.engineHarmOsc ||
      !this.engineSubOsc ||
      !this.engineLfo ||
      !this.engineLfoGain ||
      !this.engineFilter ||
      !this.engineGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const basePitch =
      vehicleId === 'motocross' || vehicleId === 'scooter' || vehicleId === 'superbike'
        ? 82
        : vehicleId === 'formula' || vehicleId === 'race_car'
        ? 96
        : vehicleId === 'sports_car' || vehicleId === 'hot_rod'
        ? 74
        : vehicleId === 'rotator' || vehicleId === 'snowmobile'
        ? 84
        : vehicleId === 'tank' ||
          vehicleId === 'bus' ||
          vehicleId === 'tourist_bus' ||
          vehicleId === 'tractor'
        ? 38
        : vehicleId === 'racing_truck' || vehicleId === 'super_diesel' || vehicleId === 'chopper'
        ? 46
        : vehicleId === 'rover'
        ? 98
        : 52;

    const pitchScale = vehicleId === 'rover' ? 1.5 : 2.45;
    const freq = basePitch * (1 + rpmRatio * pitchScale) + (boosting ? 48 : 0);

    if (vehicleId === 'rover') {
      this.engineOsc.type = 'sine';
      this.engineHarmOsc.type = 'triangle';
    } else {
      this.engineOsc.type = 'sawtooth';
      this.engineHarmOsc.type = 'square';
    }

    const revFlutterRate = 12 + rpmRatio * 24;
    const filterCutoff =
      180 + rpmRatio * 780 + (throttle ? 260 : 0) + (boosting ? 420 : 0);
    const filterQ = throttle || boosting ? 3.8 : 2.0;
    const targetVol = 0.03 + rpmRatio * 0.048 + (throttle ? 0.015 : 0) + (boosting ? 0.018 : 0);

    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.045);
    this.engineHarmOsc.frequency.setTargetAtTime(freq * 1.5, now, 0.045);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.045);
    this.engineLfo.frequency.setTargetAtTime(revFlutterRate, now, 0.05);
    this.engineLfoGain.gain.setTargetAtTime(2.5 + rpmRatio * 4.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(filterCutoff, now, 0.045);
    this.engineFilter.Q.setTargetAtTime(filterQ, now, 0.05);
    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.05);
  }

  public updateTireScreech(slipIntensity: number, active: boolean, wetSurface = false) {
    if (
      !this.ctx ||
      !this.screechFilter ||
      !this.screechPeakFilter ||
      !this.screechGain ||
      !this.screechLfo
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (this.muted || !active || slipIntensity <= 0.04) {
      this.screechGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    const clamped = Math.min(1, Math.max(0, slipIntensity));
    // Wet rain/ice shifts squeal slightly higher & smoother; dry tarmac/dirt bites harder around 1480 Hz
    const centerFreq = wetSurface ? 1820 + clamped * 320 : 1420 + clamped * 380;
    this.screechFilter.frequency.setTargetAtTime(centerFreq, now, 0.04);
    this.screechFilter.Q.setTargetAtTime(wetSurface ? 6.5 : 10.5, now, 0.04);
    this.screechPeakFilter.frequency.setTargetAtTime(centerFreq * 1.52, now, 0.04);
    this.screechLfo.frequency.setTargetAtTime(20 + clamped * 16, now, 0.05);
    this.screechGain.gain.setTargetAtTime(clamped * (wetSurface ? 0.055 : 0.078), now, 0.035);
  }

  public updateAmbientWeather(weatherType: 'clear' | 'rain' | 'storm' | 'wind', active: boolean, boosting: boolean) {
    if (!this.ctx || !this.ambientFilter || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.ambientGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    let targetGain = 0;
    let freq = 750;
    if (weatherType === 'rain') {
      targetGain = 0.022;
      freq = 1650;
    } else if (weatherType === 'storm') {
      targetGain = 0.034;
      freq = 1350;
    } else if (weatherType === 'wind') {
      targetGain = 0.018;
      freq = 480;
    }
    if (boosting) {
      targetGain += 0.032;
      freq = 950;
    }

    this.ambientFilter.frequency.setTargetAtTime(freq, now, 0.08);
    this.ambientGain.gain.setTargetAtTime(targetGain, now, 0.08);
  }

  public playCoin(value: number) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Rapid pickup combo raises chime pitch up to +5 semitones
    if (now - this.lastCoinTime < 0.75) {
      this.coinCombo = Math.min(5, this.coinCombo + 1);
    } else {
      this.coinCombo = 0;
    }
    this.lastCoinTime = now;

    const comboMult = Math.pow(1.059463, this.coinCombo);
    const base = (value >= 100 ? 1174.66 : value >= 25 ? 1046.5 : 987.77) * comboMult;

    // Primary crisp bell note + octave shimmer overtone
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';

    osc1.frequency.setValueAtTime(base, now);
    osc1.frequency.setValueAtTime(base * 1.3348, now + 0.05);

    osc2.frequency.setValueAtTime(base * 2, now);
    osc2.frequency.setValueAtTime(base * 2.6696, now + 0.05);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.3;

    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.25);
    osc2.stop(now + 0.25);
  }

  public playThunder() {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.exponentialRampToValueAtTime(75, now + 1.3);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 1.55);
  }

  public playFuel() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [392, 523.25, 659.25];
    notes.forEach((n, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, now + idx * 0.055);
      gain.gain.setValueAtTime(0.09, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.2);
    });
  }

  public playStunt() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.075, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + 0.45);
    });
  }

  public playImpact(strength: number) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    const vol = Math.min(0.16, 0.04 + strength * 0.012);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playCrash() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playCheckpoint() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 783.99, 1174.66];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.09, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.26);
    });
  }

  public playRepair() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      gain.gain.setValueAtTime(0.08, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.17);
    });
  }

  public playHorn() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392, 493.88].forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.setValueAtTime(0.04, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    });
  }

  public dispose() {
    try {
      this.engineOsc?.stop();
      this.engineHarmOsc?.stop();
      this.engineSubOsc?.stop();
      this.engineLfo?.stop();
      this.screechSource?.stop();
      this.screechLfo?.stop();
      this.ambientSource?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
  }
}
