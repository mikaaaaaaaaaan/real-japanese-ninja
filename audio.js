/* =========================================================
   NINJA SOUND ENGINE (Web Audio API Synthesizer)
   - Zero external audio dependencies / instant offline & GitHub Pages playback
   - Scene 1 Ninja BGM: In-Sen scale (D-Eb-G-A-C) Shamisen/Koto + Shakuhachi + Taiko
   - Full Action SFX across all 8 scenes
========================================================= */
(() => {
  class NinjaAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.bgmGain = null;
      this.sfxGain = null;
      this.noiseBuf = null;
      this.muted = false;
      this.unlocked = false;
      this.bgmActive = false;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.onStateChange = null;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      // Punchy dynamics compressor so loud sword/shuriken impacts hit hard without harsh clipping
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -10;
      this.comp.knee.value = 12;
      this.comp.ratio.value = 4;
      this.comp.attack.value = 0.002;
      this.comp.release.value = 0.18;
      this.comp.connect(this.ctx.destination);

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.95;
      this.master.connect(this.comp);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.42;
      this.bgmGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1.05;
      this.sfxGain.connect(this.master);

      // Pre-generate 2.5s white noise buffer for wind, sliding paper, smoke & percussion
      const len = Math.floor(this.ctx.sampleRate * 2.5);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.unlocked = this.ctx.state === 'running';
      this.ctx.addEventListener('statechange', () => {
        const running = this.ctx.state === 'running';
        if (running !== this.unlocked) {
          this.unlocked = running;
          this.notify();
        }
      });
    }

    unlock() {
      this.init();
      if (!this.ctx) return Promise.resolve(false);
      if (this.ctx.state === 'running') {
        if (!this.unlocked) {
          this.unlocked = true;
          this.notify();
        }
        return Promise.resolve(true);
      }

      // Non-hanging resume: resolves immediately on gesture unlock, or times out cleanly in 80ms if browser blocks autoplay
      return new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          this.unlocked = this.ctx.state === 'running';
          this.notify();
          resolve(this.unlocked);
        };
        const timer = setTimeout(finish, 80);
        try {
          const p = this.ctx.resume();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              clearTimeout(timer);
              finish();
            }).catch(() => {
              clearTimeout(timer);
              finish();
            });
          } else {
            clearTimeout(timer);
            finish();
          }
        } catch (_) {
          clearTimeout(timer);
          finish();
        }
      });
    }

    toggleMute() {
      this.init();
      this.muted = !this.muted;
      if (this.ctx && this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.95, now, 0.03);
      }
      if (!this.muted) {
        this.unlock();
      }
      this.notify();
      return this.muted;
    }

    notify() {
      if (typeof this.onStateChange === 'function') {
        this.onStateChange({
          muted: this.muted,
          unlocked: this.unlocked,
          bgmActive: this.bgmActive
        });
      }
    }

    /* -------------------------------------------------------
       JAPANESE TRADITIONAL INSTRUMENTS (FOR SCENE 1 BGM & JINGLES)
    ------------------------------------------------------- */

    // Shamisen / Koto plucked string
    playShamisen(freq, dur = 0.35, vol = 0.28, dest = this.bgmGain, delay = 0) {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime + delay;

      // Sharp bachi plectrum snap
      const snap = this.ctx.createBufferSource();
      snap.buffer = this.noiseBuf;
      const snapFilter = this.ctx.createBiquadFilter();
      snapFilter.type = 'bandpass';
      snapFilter.frequency.setValueAtTime(2200, t);
      snapFilter.Q.value = 2.2;
      const snapGain = this.ctx.createGain();
      snapGain.gain.setValueAtTime(vol * 0.65, t);
      snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
      snap.connect(snapFilter).connect(snapGain).connect(dest);
      snap.start(t);
      snap.stop(t + 0.032);

      // Resonant sawtooth + triangle string body with rapid lowpass pluck envelope
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 2, t);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(freq * 7.5, 5200), t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.6, 280), t + dur * 0.75);
      filter.Q.value = 2.5;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(dest);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.02);
      osc2.stop(t + dur + 0.02);
    }

    // Shakuhachi bamboo flute with airy breath & pitch bend
    playShakuhachi(freq, dur = 1.4, vol = 0.18, dest = this.bgmGain, delay = 0) {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime + delay;

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      // Characteristic shakuhachi meri/kari upward inflection
      osc.frequency.setValueAtTime(freq * 0.965, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.18);

      // Subtle vibrato
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 5.2;
      lfoGain.gain.setValueAtTime(0, t);
      lfoGain.gain.linearRampToValueAtTime(freq * 0.012, t + dur * 0.45);
      lfo.connect(lfoGain).connect(osc.frequency);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq * 2.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.18);
      gain.gain.setValueAtTime(vol * 0.85, t + dur * 0.68);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      // Bamboo breathchiff noise
      const breath = this.ctx.createBufferSource();
      breath.buffer = this.noiseBuf;
      const bFilter = this.ctx.createBiquadFilter();
      bFilter.type = 'bandpass';
      bFilter.frequency.value = freq * 2.0;
      bFilter.Q.value = 4.5;
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.linearRampToValueAtTime(vol * 0.36, t + 0.1);
      bGain.gain.exponentialRampToValueAtTime(0.0008, t + dur * 0.9);

      osc.connect(filter).connect(gain).connect(dest);
      breath.connect(bFilter).connect(bGain).connect(dest);

      lfo.start(t);
      osc.start(t);
      breath.start(t);
      lfo.stop(t + dur + 0.05);
      osc.stop(t + dur + 0.05);
      breath.stop(t + dur + 0.05);
    }

    // Deep O-daiko drum + Hyoshigi / Fuchi wooden rim clack
    playTaiko(low = true, vol = 0.38, dest = this.bgmGain, delay = 0) {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime + delay;

      if (low) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(128, t);
        osc.frequency.exponentialRampToValueAtTime(46, t + 0.28);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

        const thud = this.ctx.createBufferSource();
        thud.buffer = this.noiseBuf;
        const tf = this.ctx.createBiquadFilter();
        tf.type = 'lowpass';
        tf.frequency.value = 340;
        const tg = this.ctx.createGain();
        tg.gain.setValueAtTime(vol * 0.5, t);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

        osc.connect(gain).connect(dest);
        thud.connect(tf).connect(tg).connect(dest);
        osc.start(t);
        thud.start(t);
        osc.stop(t + 0.45);
        thud.stop(t + 0.09);
      } else {
        // Sharp wooden Hyoshigi / Taiko rim "Ka!"
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(920, t);
        osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol * 0.55, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

        osc.connect(gain).connect(dest);
        osc.start(t);
        osc.stop(t + 0.07);
      }
    }

    /* -------------------------------------------------------
       SCENE 1 NINJA BGM LOOP (Japanese In-Sen Pentatonic Groove)
       Scale (D In-Sen): D3(146.8), Eb3(155.6), G3(196), A3(220), C4(261.6),
                         D4(293.7), Eb4(311.1), G4(392), A4(440), C5(523.3), D5(587.3)
    ------------------------------------------------------- */
    startScene1Bgm() {
      if (this.bgmActive) return;
      this.init();
      if (!this.ctx || !this.unlocked) return;

      this.bgmActive = true;
      this.bgmStep = 0;
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setValueAtTime(0.001, now);
      this.bgmGain.gain.linearRampToValueAtTime(0.42, now + 0.35);

      // 16-step stealth ninja ostinato (136 BPM -> 16th note ~ 110ms, 8th note = 220ms)
      const riff = [
        146.83, null,   146.83, 155.56, 196.00, null,   220.00, 196.00,
        146.83, null,   261.63, 220.00, 196.00, 155.56, 146.83, null,
        146.83, null,   146.83, 155.56, 293.66, null,   311.13, 293.66,
        220.00, 196.00, 155.56, null,   146.83, null,   220.00, null
      ];

      const tick = () => {
        if (!this.bgmActive || !this.ctx) return;
        const s = this.bgmStep % 32;

        // Shamisen riff
        const note = riff[s];
        if (note) {
          this.playShamisen(note * 2, 0.34, 0.24, this.bgmGain);
          if (s % 8 === 0) {
            // Low drone octave string
            this.playShamisen(146.83, 0.65, 0.2, this.bgmGain);
          }
        }

        // Taiko stealth rhythm
        if (s % 8 === 0) {
          this.playTaiko(true, 0.34, this.bgmGain);
        } else if (s % 8 === 3) {
          this.playTaiko(true, 0.2, this.bgmGain);
        } else if (s % 8 === 6) {
          this.playTaiko(false, 0.24, this.bgmGain);
        }

        // Haunting Shakuhachi melody floating above
        if (s === 0) {
          this.playShakuhachi(587.33, 1.35, 0.15, this.bgmGain); // D5
        } else if (s === 10) {
          this.playShakuhachi(622.25, 0.95, 0.13, this.bgmGain); // Eb5
        } else if (s === 16) {
          this.playShakuhachi(440.00, 1.35, 0.15, this.bgmGain); // A4
        } else if (s === 26) {
          this.playShakuhachi(392.00, 0.95, 0.13, this.bgmGain); // G4
        }

        this.bgmStep += 1;
      };

      tick();
      this.bgmTimer = setInterval(tick, 195);
      this.notify();
    }

    stopScene1Bgm(fadeSec = 0.6) {
      if (!this.bgmActive) return;
      this.bgmActive = false;
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (this.ctx && this.bgmGain) {
        const now = this.ctx.currentTime;
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
        this.bgmGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      }
      this.notify();
    }

    /* -------------------------------------------------------
       ACTION SOUND EFFECTS (SFX) FOR ALL 8 SCENES
    ------------------------------------------------------- */

    // Scene 1 Step 1: Fusuma sliding open + Taiko impact + Hyoshigi clack!
    sfxFusumaOpen() {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime;

      // Wooden rail sliding friction ("Shuuuuu...")
      const slide = this.ctx.createBufferSource();
      slide.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, t);
      filter.frequency.exponentialRampToValueAtTime(1350, t + 0.65);
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.01, t);
      gain.gain.linearRampToValueAtTime(0.35, t + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      slide.connect(filter).connect(gain).connect(this.sfxGain);
      slide.start(t);
      slide.stop(t + 0.85);

      // Kabuki Hyoshigi clack + big Taiko boom + Shurikenzing
      this.playHyoshigi(0.05);
      this.playHyoshigi(0.24);
      this.playTaiko(true, 0.72, this.sfxGain, 0.24);
      this.sfxShurikenWhoosh(0.12);
    }

    playHyoshigi(delay = 0) {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime + delay;
      [1480, 2320].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.09);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.36 : 0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g).connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.12);
      });
    }

    // Scene 2 Step 0: Subtle wooden chest rattle
    sfxChestRattle() {
      if (!this.ctx || !this.unlocked) return;
      [0, 0.09, 0.19].forEach((d, i) => {
        this.playTaiko(false, 0.22 - i * 0.04, this.sfxGain, d);
      });
    }

    // Scene 2 Step 1: Sealed Kiribako lid bursts off in smoke + paper scroll unrolls
    sfxChestPopAndScroll() {
      if (!this.ctx || !this.unlocked) return;
      this.sfxSmokeBomb(0);
      this.playTaiko(true, 0.6, this.sfxGain, 0.02);

      // Crisp washi scroll unrolling flutter
      const t = this.ctx.currentTime + 0.34;
      const paper = this.ctx.createBufferSource();
      paper.buffer = this.noiseBuf;
      const pf = this.ctx.createBiquadFilter();
      pf.type = 'bandpass';
      pf.frequency.setValueAtTime(1600, t);
      pf.frequency.linearRampToValueAtTime(3100, t + 0.55);
      pf.Q.value = 1.4;
      const pg = this.ctx.createGain();
      pg.gain.setValueAtTime(0.001, t);
      pg.gain.linearRampToValueAtTime(0.26, t + 0.12);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      paper.connect(pf).connect(pg).connect(this.sfxGain);
      paper.start(t);
      paper.stop(t + 0.7);

      // Mystical Koto arpeggio as scroll opens
      [293.66, 311.13, 392.00, 440.00, 587.33].forEach((f, idx) => {
        this.playShamisen(f, 0.45, 0.2, this.sfxGain, 0.38 + idx * 0.08);
      });
    }

    // Scene 2 Step 2: 3 words float up with 3 rising Koto plucks
    sfxThreeWordsFloat() {
      if (!this.ctx || !this.unlocked) return;
      [392.00, 440.00, 587.33].forEach((f, idx) => {
        this.playShamisen(f, 0.5, 0.28, this.sfxGain, 0.05 + idx * 0.15);
      });
    }

    // Scene 3 Step 1: 3 LOW, HEAVY DAMAGE HITS! ("DA! DA! DA!!" / fighting-game combo body blow)
    sfxTripleShurikenHit() {
      if (!this.ctx || !this.unlocked) return;
      [0.04, 0.19, 0.34].forEach((d, idx) => {
        this.sfxDamageBlow(d, idx === 2);
      });
    }

    // Heavy low-end fighting-game / anime body-blow damage impact ("DA!!") — no shrill high ringing!
    sfxDamageBlow(delay = 0, isFinal = false) {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime + delay;

      // Soft-clipping waveshaper curve for punchy arcade damage crunch
      if (!this.punchCurve) {
        const n = 256;
        this.punchCurve = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const x = (i * 2) / n - 1;
          this.punchCurve[i] = Math.tanh(x * 3.4);
        }
      }

      const drive = this.ctx.createWaveShaper();
      drive.curve = this.punchCurve;
      drive.oversample = '2x';
      const outGain = this.ctx.createGain();
      outGain.gain.value = isFinal ? 1.0 : 0.88;
      drive.connect(outGain).connect(this.sfxGain);

      // 1. Massive chest-thump sub-bass drop (175 Hz -> 38 Hz)
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(isFinal ? 190 : 170, t);
      sub.frequency.exponentialRampToValueAtTime(38, t + (isFinal ? 0.24 : 0.16));
      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime(1.1, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + (isFinal ? 0.28 : 0.18));
      sub.connect(subGain).connect(drive);
      sub.start(t);
      sub.stop(t + 0.3);

      // 2. Gritty low-mid "DA!" punch transient (sawtooth 240 Hz -> 52 Hz, low-passed at 620 Hz)
      const punch = this.ctx.createOscillator();
      punch.type = 'sawtooth';
      punch.frequency.setValueAtTime(240, t);
      punch.frequency.exponentialRampToValueAtTime(52, t + 0.095);
      const pf = this.ctx.createBiquadFilter();
      pf.type = 'lowpass';
      pf.frequency.setValueAtTime(680, t);
      pf.frequency.exponentialRampToValueAtTime(160, t + 0.11);
      const pg = this.ctx.createGain();
      pg.gain.setValueAtTime(0.85, t);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      punch.connect(pf).connect(pg).connect(drive);
      punch.start(t);
      punch.stop(t + 0.13);

      // 3. Heavy low-filtered impact crunch noise (no high-frequency hiss or ringing)
      const slam = this.ctx.createBufferSource();
      slam.buffer = this.noiseBuf;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(360, t);
      nf.frequency.exponentialRampToValueAtTime(130, t + 0.11);
      nf.Q.value = 0.85;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(1.05, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + (isFinal ? 0.16 : 0.11));
      slam.connect(nf).connect(ng).connect(drive);
      slam.start(t);
      slam.stop(t + 0.18);

      // 4. Reinforce with deep O-daiko body thud
      this.playTaiko(true, isFinal ? 0.92 : 0.72, this.sfxGain, delay + 0.005);
    }

    // Sharp katana unsheathe/slash for Scene 8 finale
    sfxMetalStrike(delay = 0, pitchMult = 1) {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime + delay;

      const slash = this.ctx.createBufferSource();
      slash.buffer = this.noiseBuf;
      const sf = this.ctx.createBiquadFilter();
      sf.type = 'bandpass';
      sf.frequency.setValueAtTime(900, t);
      sf.frequency.exponentialRampToValueAtTime(3600, t + 0.08);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.45, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      slash.connect(sf).connect(sg).connect(this.sfxGain);
      slash.start(t);
      slash.stop(t + 0.14);

      [1480, 2420, 3680].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * pitchMult, t + 0.03);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.24 / (i + 1), t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
        osc.connect(g).connect(this.sfxGain);
        osc.start(t + 0.03);
        osc.stop(t + 0.38);
      });
    }

    // Scene 3 Step 2: Heavy stamp "It's NOT real Japanese."
    sfxNotRealStamp() {
      if (!this.ctx || !this.unlocked) return;
      this.playTaiko(true, 0.78, this.sfxGain, 0);
      this.playShamisen(146.83, 0.6, 0.38, this.sfxGain, 0.02);
      this.playShamisen(155.56, 0.55, 0.3, this.sfxGain, 0.04);
    }

    // Scene 6 Step 1: Eerie Japanese-horror ("kaidan") omen for "I will never meet you again."
    sfxEerieOmen() {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime;

      // 1. Heavy, unsettling low dissonant drone (D2 + Eb2 + Ab2 tritone)
      [73.42, 77.78, 103.83].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 2 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.91, t + 1.85);

        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(420, t);
        filt.frequency.exponentialRampToValueAtTime(115, t + 1.85);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.42 : 0.24, t + 0.14);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 1.9);

        osc.connect(filt).connect(g).connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 1.95);
      });

      // 2. Haunting minor-second trembling wail (pitch-bending ghost howl)
      [587.33, 622.25].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + 0.06);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.84, t + 1.75);

        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value = 6.6 + idx * 0.9;
        lfoGain.gain.value = 9.5;
        lfo.connect(lfoGain).connect(osc.frequency);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t + 0.06);
        g.gain.linearRampToValueAtTime(0.16, t + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 1.8);

        osc.connect(g).connect(this.sfxGain);
        lfo.start(t + 0.06);
        osc.start(t + 0.06);
        lfo.stop(t + 1.85);
        osc.stop(t + 1.85);
      });

      // 3. Cursed temple bell (Bonsho) inharmonic strike + cold wind hiss
      [196.0, 277.18, 415.3, 566.0].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.22 / (idx + 1), t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 1.65);
        osc.connect(g).connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 1.7);
      });

      const wind = this.ctx.createBufferSource();
      wind.buffer = this.noiseBuf;
      const wf = this.ctx.createBiquadFilter();
      wf.type = 'bandpass';
      wf.frequency.setValueAtTime(1150, t);
      wf.frequency.exponentialRampToValueAtTime(420, t + 1.6);
      wf.Q.value = 5.5;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.001, t);
      wg.gain.linearRampToValueAtTime(0.22, t + 0.25);
      wg.gain.exponentialRampToValueAtTime(0.001, t + 1.7);
      wind.connect(wf).connect(wg).connect(this.sfxGain);
      wind.start(t);
      wind.stop(t + 1.75);
    }

    // Crisp ninja word-transform SFX for Scenes 4, 5, 6 (shuriken whoosh + Taiko thud + Shamisen pluck)
    sfxWordReveal() {
      if (!this.ctx || !this.unlocked) return;
      this.sfxShurikenWhoosh(0);
      this.playTaiko(true, 0.58, this.sfxGain, 0.08);
      this.playShamisen(293.66, 0.48, 0.3, this.sfxGain, 0.09);
    }

    // Flying shuriken transition sound (Scenes 4, 5, 6 word transform)
    sfxShurikenWhoosh(delay = 0) {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime + delay;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, t);
      filter.frequency.exponentialRampToValueAtTime(3200, t + 0.18);
      filter.frequency.exponentialRampToValueAtTime(900, t + 0.38);
      filter.Q.value = 2.4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.01, t);
      gain.gain.linearRampToValueAtTime(0.34, t + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

      src.connect(filter).connect(gain).connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.42);

      // Subtle metallic spin glint
      const glint = this.ctx.createOscillator();
      glint.type = 'triangle';
      glint.frequency.setValueAtTime(1950, t + 0.06);
      glint.frequency.exponentialRampToValueAtTime(3100, t + 0.22);
      const gg = this.ctx.createGain();
      gg.gain.setValueAtTime(0.12, t + 0.06);
      gg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      glint.connect(gg).connect(this.sfxGain);
      glint.start(t + 0.06);
      glint.stop(t + 0.28);
    }

    // Scene 4 Step 2: Comedic exhausted "wah-wah" / sigh slump
    sfxExhaustedSlump() {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(330, t);
      osc.frequency.exponentialRampToValueAtTime(145, t + 0.55);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);

      osc.connect(gain).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.6);
    }

    // Scene 5 Step 2: Sliding Dogeza ("Shuuuu—DON!")
    sfxSlidingDogeza() {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime;
      const slide = this.ctx.createBufferSource();
      slide.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1400, t);
      f.frequency.exponentialRampToValueAtTime(600, t + 0.24);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      slide.connect(f).connect(g).connect(this.sfxGain);
      slide.start(t);
      slide.stop(t + 0.26);

      this.playTaiko(true, 0.72, this.sfxGain, 0.2);
      this.playHyoshigi(0.21);
    }

    // Scene 7 Step 0 / 1: Sparkly Koto compliment chime
    sfxComplimentSparkle() {
      if (!this.ctx || !this.unlocked) return;
      [587.33, 659.25, 880.00, 1174.66].forEach((f, i) => {
        this.playShamisen(f, 0.45, 0.18, this.sfxGain, i * 0.065);
      });
    }

    // Scene 7 Step 2: EXTRA ALLOWANCE JACKPOT! (Koban gold coins + festive Taiko!)
    sfxAllowanceJackpot() {
      if (!this.ctx || !this.unlocked) return;
      this.playTaiko(true, 0.75, this.sfxGain, 0);
      this.playHyoshigi(0.02);

      // Shower of shimmering Edo Koban gold coins!
      const coinNotes = [1318.5, 1760, 2093, 2637, 1760, 2349.3, 2793.8, 3520];
      coinNotes.forEach((freq, idx) => {
        const t = this.ctx.currentTime + 0.06 + idx * 0.075;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.35);
        osc.connect(g).connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.37);
      });
    }

    // Scene 8 Step 1: Dramatic Katana unsheathe & slash ("SHING!! — DON!")
    sfxKatanaSlash() {
      if (!this.ctx || !this.unlocked) return;
      this.sfxMetalStrike(0, 0.88);
      this.playTaiko(true, 0.8, this.sfxGain, 0.08);
      this.playShamisen(146.83, 0.8, 0.36, this.sfxGain, 0.1);
    }

    // Scene 8 Step 2 (and Scene 2): Ninja Smoke Bomb ("BOMF / Pshhhhh...")
    sfxSmokeBomb(delay = 0) {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime + delay;

      // Low muffled puff explosion
      const puff = this.ctx.createBufferSource();
      puff.buffer = this.noiseBuf;
      const lf = this.ctx.createBiquadFilter();
      lf.type = 'lowpass';
      lf.frequency.setValueAtTime(680, t);
      lf.frequency.exponentialRampToValueAtTime(140, t + 0.75);

      const lg = this.ctx.createGain();
      lg.gain.setValueAtTime(0.01, t);
      lg.gain.linearRampToValueAtTime(0.65, t + 0.03);
      lg.gain.exponentialRampToValueAtTime(0.001, t + 0.82);

      puff.connect(lf).connect(lg).connect(this.sfxGain);
      puff.start(t);
      puff.stop(t + 0.86);

      // Final mysterious Shakuhachi tail note on vanish
      if (delay === 0) {
        this.playShakuhachi(293.66, 1.2, 0.18, this.sfxGain, 0.12);
      }
    }

    // Subtle brush page swish when moving between scenes
    sfxBrushTurn() {
      if (!this.ctx || !this.unlocked) return;
      const t = this.ctx.currentTime;
      const swish = this.ctx.createBufferSource();
      swish.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(950, t);
      f.frequency.linearRampToValueAtTime(1800, t + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      swish.connect(f).connect(g).connect(this.sfxGain);
      swish.start(t);
      swish.stop(t + 0.18);
    }
  }

  window.ninjaAudio = new NinjaAudioEngine();
})();
