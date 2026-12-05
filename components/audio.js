/**
 * Procedural Web Audio synthesizer for GEODE SHIFT:
 * dark-fantasy ambient background music + mechanical & crystalline SFX.
 */
(function (ns) {
  class SoundEffects {
  constructor() {
    this.ctx = null;
    this.musicMuted = false;
    this.sfxMuted = false;
    this.musicRunning = false;
    this.musicGain = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.arpTimer = null;
    this.arpStep = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicMuted && !this.musicRunning) {
      this.startMusic();
    }
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicMuted ? 0 : 0.065,
        this.ctx.currentTime,
        0.08
      );
    }
    if (!this.musicMuted && !this.musicRunning && this.ctx) {
      this.startMusic();
    }
  }

  setSfxMuted(muted) {
    this.sfxMuted = Boolean(muted);
  }

  setMuted(muted) {
    this.setMusicMuted(muted);
    this.setSfxMuted(muted);
  }

  startMusic() {
    if (!this.ctx || this.musicRunning) return;
    this.musicRunning = true;

    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.setValueAtTime(this.musicMuted ? 0 : 0.065, now);

    filter.connect(this.musicGain);
    this.musicGain.connect(this.ctx.destination);

    // Deep subterranean D-minor / Dorian drone
    this.droneOscA = this.ctx.createOscillator();
    this.droneOscA.type = 'sine';
    this.droneOscA.frequency.setValueAtTime(73.42, now); // D2

    this.droneOscB = this.ctx.createOscillator();
    this.droneOscB.type = 'triangle';
    this.droneOscB.frequency.setValueAtTime(110.0, now); // A2

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.35, now);

    this.droneOscA.connect(filter);
    this.droneOscB.connect(subGain);
    subGain.connect(filter);

    this.droneOscA.start(now);
    this.droneOscB.start(now);

    // Gentle crystalline cavern arpeggio every 1.6s
    const scale = [293.66, 349.23, 440.0, 523.25, 587.33, 440.0]; // D4 F4 A4 C5 D5 A4
    this.arpTimer = window.setInterval(() => {
      if (this.musicMuted || !this.ctx || this.ctx.state !== 'running') return;
      const freq = scale[this.arpStep % scale.length];
      this.arpStep += 1;

      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.032, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.35);

      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 1.4);
    }, 1600);
  }

  /**
   * Metallic ratchet click when capstan gear tooth engages.
   * @param {number} tension
   */
  playRatchetClick(tension = 0.5) {
    if (this.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260 + tension * 280, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /**
   * Heavy mechanical latch or release clunk.
   * @param {boolean} attached
   */
  playChainLatch(attached) {
    if (this.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(attached ? 140 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(attached ? 310 : 75, now + 0.14);

    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /**
   * Crystal resonance chime on facet shift or shard attunement.
   * @param {number} facetIndex
   */
  playCrystalChime(facetIndex = 0) {
    if (this.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    const freq = notes[facetIndex % notes.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + 0.18);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /**
   * Soft arcane jump whoosh.
   */
  playJump() {
    if (this.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.1);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /**
   * Resonant pulse wave burst.
   */
  playPulse() {
    if (this.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.22);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /**
   * Low mechanical groan when a heavy supply barge moves under chain tension.
   * @param {number} strain
   */
  playBargeGroan(strain = 0.5) {
    if (this.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const base = 68 + strain * 24;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.82, now + 0.24);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  /**
   * Sharp crystalline shatter / damage sound.
   */
  playDamage() {
    if (this.sfxMuted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.22);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }
}

  ns.SoundEffects = SoundEffects;
})((window.GeodeShift = window.GeodeShift || {}));
