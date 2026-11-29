/**
 * AlgoMania Web Audio Synthesizer
 * Pure, zero-latency procedural sound synthesis engine using Web Audio API.
 * Produces crisp, pleasant, non-intrusive harmonic and percussive audio
 * with zero network requests and 100% offline reliability.
 */

class WebAudioSynthesizer {
  constructor() {
    this.ctx = null;
    this.isUnlocked = false;
  }

  getContext() {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    if (this.ctx && this.ctx.state === 'suspended' && this.isUnlocked) {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  async resumeContext() {
    const ctx = this.getContext();
    if (!ctx) return false;
    if (ctx.state === 'running') {
      this.isUnlocked = true;
      return true;
    }
    try {
      await ctx.resume();
      if (ctx.state === 'running') {
        this.isUnlocked = true;
        return true;
      }
    } catch (e) {
      // Autoplay policy prevented resume
    }
    return false;
  }

  unlock() {
    this.isUnlocked = true;
    const ctx = this.getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  // Helper: Play a shaped tone
  playTone({ freq = 440, type = 'sine', duration = 0.08, gain = 0.3, attack = 0.005, decay = 0.075, endFreq = null }) {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      // Envelope
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(gain, now + attack);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (e) {
      // Audio error suppressed silently
    }
  }

  // --- Specific Algorithm & UI Sound Synthesizers ---

  // Sorting
  click(gain = 0.15) {
    // Subtle dry micro-click
    this.playTone({ freq: 1200, endFreq: 400, type: 'triangle', duration: 0.02, gain, attack: 0.002 });
  }

  swap(gain = 0.22, pitch = 1.0) {
    // Two short percussive tones
    const baseFreq = 340 * pitch;
    this.playTone({ freq: baseFreq, endFreq: baseFreq * 1.25, type: 'sine', duration: 0.035, gain, attack: 0.003 });
    setTimeout(() => {
      this.playTone({ freq: baseFreq * 1.35, endFreq: baseFreq * 1.6, type: 'sine', duration: 0.035, gain: gain * 0.9, attack: 0.003 });
    }, 28);
  }

  pivot(gain = 0.25, pitch = 1.0) {
    // Soft focused accent
    this.playTone({ freq: 587 * pitch, type: 'sine', duration: 0.09, gain, attack: 0.004, decay: 0.085 });
  }

  merge(gain = 0.2, pitch = 1.0) {
    // Smooth connected notes
    const f = 440 * pitch;
    this.playTone({ freq: f, type: 'triangle', duration: 0.045, gain: gain * 0.8 });
    setTimeout(() => this.playTone({ freq: f * 1.25, type: 'triangle', duration: 0.045, gain }), 30);
  }

  write(gain = 0.18, pitch = 1.0) {
    // Light digital tap
    this.playTone({ freq: 620 * pitch, endFreq: 520 * pitch, type: 'sine', duration: 0.03, gain, attack: 0.002 });
  }

  complete(gain = 0.3) {
    // Warm triumphant 4-note arpeggio (C5 - E5 - G5 - C6)
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone({ freq, type: 'sine', duration: 0.16, gain: gain * (idx === 3 ? 1.0 : 0.75), attack: 0.008 });
      }, idx * 60);
    });
  }

  // Graphs
  discover(gain = 0.2, pitch = 1.0) {
    // Light ascending ping
    this.playTone({ freq: 440 * pitch, endFreq: 880 * pitch, type: 'sine', duration: 0.06, gain, attack: 0.005 });
  }

  visit(gain = 0.22, pitch = 1.0) {
    // Rounded resonant pluck
    this.playTone({ freq: 330 * pitch, endFreq: 220 * pitch, type: 'triangle', duration: 0.07, gain, attack: 0.003 });
  }

  relax(gain = 0.2, pitch = 1.0) {
    // Short rising digital tone
    this.playTone({ freq: 520 * pitch, endFreq: 780 * pitch, type: 'sine', duration: 0.05, gain, attack: 0.004 });
  }

  pathFound(gain = 0.3) {
    // Distinctive 3-note success cue
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone({ freq, type: 'sine', duration: 0.14, gain: gain * 0.9, attack: 0.006 });
      }, idx * 70);
    });
  }

  cycle(gain = 0.25) {
    // Muted warning cue, descending interval
    this.playTone({ freq: 240, endFreq: 180, type: 'sawtooth', duration: 0.12, gain: gain * 0.6, attack: 0.01 });
  }

  backtrack(gain = 0.2, pitch = 1.0) {
    // Descending muted cue
    this.playTone({ freq: 392 * pitch, endFreq: 261 * pitch, type: 'sine', duration: 0.06, gain, attack: 0.005 });
  }

  mstEdge(gain = 0.25, pitch = 1.0) {
    // Clean positive tone
    this.playTone({ freq: 659.25 * pitch, type: 'sine', duration: 0.08, gain, attack: 0.004 });
  }

  mstReject(gain = 0.18, pitch = 1.0) {
    // Softer, lower-pitched cue
    this.playTone({ freq: 220 * pitch, endFreq: 196 * pitch, type: 'triangle', duration: 0.05, gain, attack: 0.004 });
  }

  // Stacks
  push(gain = 0.22, pitch = 1.0) {
    // Short rising wooden click
    this.playTone({ freq: 220 * pitch, endFreq: 440 * pitch, type: 'triangle', duration: 0.04, gain, attack: 0.003 });
  }

  pop(gain = 0.22, pitch = 1.0) {
    // Descending soft pop
    this.playTone({ freq: 440 * pitch, endFreq: 200 * pitch, type: 'sine', duration: 0.04, gain, attack: 0.003 });
  }

  peek(gain = 0.18, pitch = 1.0) {
    // Small high-pitched confirmation
    this.playTone({ freq: 880 * pitch, type: 'sine', duration: 0.035, gain, attack: 0.003 });
  }

  underflow(gain = 0.22) {
    // Subtle low warning
    this.playTone({ freq: 130, endFreq: 90, type: 'triangle', duration: 0.1, gain, attack: 0.01 });
  }

  // Queues
  enqueue(gain = 0.22, pitch = 1.0) {
    // Short clean insertion sound
    this.playTone({ freq: 330 * pitch, endFreq: 494 * pitch, type: 'sine', duration: 0.04, gain, attack: 0.003 });
  }

  dequeue(gain = 0.22, pitch = 1.0) {
    // Soft release sound
    this.playTone({ freq: 494 * pitch, endFreq: 330 * pitch, type: 'sine', duration: 0.04, gain, attack: 0.003 });
  }

  front(gain = 0.18, pitch = 1.0) {
    this.playTone({ freq: 740 * pitch, type: 'sine', duration: 0.035, gain, attack: 0.003 });
  }

  // Linked Lists
  listInsert(gain = 0.2, pitch = 1.0) {
    this.playTone({ freq: 415 * pitch, endFreq: 554 * pitch, type: 'sine', duration: 0.045, gain, attack: 0.004 });
  }

  listDelete(gain = 0.2, pitch = 1.0) {
    this.playTone({ freq: 554 * pitch, endFreq: 370 * pitch, type: 'sine', duration: 0.045, gain, attack: 0.004 });
  }

  listConnect(gain = 0.22, pitch = 1.0) {
    // Short snapping connection cue
    this.playTone({ freq: 800 * pitch, endFreq: 950 * pitch, type: 'triangle', duration: 0.025, gain, attack: 0.002 });
  }

  listTraverse(gain = 0.15, pitch = 1.0) {
    this.playTone({ freq: 520 * pitch, type: 'sine', duration: 0.025, gain, attack: 0.003 });
  }

  // Heaps
  heapInsert(gain = 0.22, pitch = 1.0) {
    this.playTone({ freq: 330 * pitch, endFreq: 520 * pitch, type: 'sine', duration: 0.05, gain, attack: 0.004 });
  }

  siftUp(gain = 0.2, pitch = 1.0) {
    // Upward stepped notes
    this.playTone({ freq: 350 * pitch, endFreq: 550 * pitch, type: 'triangle', duration: 0.04, gain, attack: 0.003 });
  }

  siftDown(gain = 0.2, pitch = 1.0) {
    // Downward stepped notes
    this.playTone({ freq: 550 * pitch, endFreq: 350 * pitch, type: 'triangle', duration: 0.04, gain, attack: 0.003 });
  }

  heapExtract(gain = 0.25, pitch = 1.0) {
    this.playTone({ freq: 260 * pitch, endFreq: 520 * pitch, type: 'sine', duration: 0.08, gain, attack: 0.005 });
  }

  // Trees
  treeInsert(gain = 0.22, pitch = 1.0) {
    this.playTone({ freq: 440 * pitch, endFreq: 660 * pitch, type: 'sine', duration: 0.06, gain, attack: 0.004 });
  }

  treeTraverse(gain = 0.16, pitch = 1.0) {
    this.playTone({ freq: 660 * pitch, type: 'sine', duration: 0.03, gain, attack: 0.003 });
  }

  treeRotate(gain = 0.22, pitch = 1.0) {
    this.playTone({ freq: 440 * pitch, endFreq: 700 * pitch, type: 'triangle', duration: 0.07, gain, attack: 0.005 });
  }

  treeBalance(gain = 0.25, pitch = 1.0) {
    // Balanced chord cue
    this.playTone({ freq: 523 * pitch, type: 'sine', duration: 0.1, gain: gain * 0.7 });
    this.playTone({ freq: 659 * pitch, type: 'sine', duration: 0.1, gain: gain * 0.7 });
  }

  // Searching
  searchFound(gain = 0.3, pitch = 1.0) {
    // Bright bell ding
    this.playTone({ freq: 1046.5 * pitch, type: 'sine', duration: 0.18, gain, attack: 0.004 });
  }

  searchNotFound(gain = 0.22) {
    // Low dual tone
    this.playTone({ freq: 220, type: 'triangle', duration: 0.1, gain: gain * 0.7 });
    this.playTone({ freq: 207, type: 'triangle', duration: 0.1, gain: gain * 0.7 });
  }

  // Dynamic Programming
  dpCell(gain = 0.2, pitch = 1.0) {
    this.playTone({ freq: 480 * pitch, type: 'sine', duration: 0.04, gain, attack: 0.003 });
  }

  dpOptimum(gain = 0.3) {
    [587, 740, 880].forEach((freq, idx) => {
      setTimeout(() => this.playTone({ freq, type: 'sine', duration: 0.12, gain: gain * 0.8 }), idx * 60);
    });
  }

  // Strings
  stringMatch(gain = 0.18, pitch = 1.0) {
    this.playTone({ freq: 880 * pitch, type: 'triangle', duration: 0.025, gain, attack: 0.002 });
  }

  stringMismatch(gain = 0.15, pitch = 1.0) {
    this.playTone({ freq: 240 * pitch, type: 'sine', duration: 0.03, gain, attack: 0.003 });
  }

  stringFound(gain = 0.28) {
    [659, 880, 1174].forEach((freq, idx) => {
      setTimeout(() => this.playTone({ freq, type: 'sine', duration: 0.12, gain: gain * 0.8 }), idx * 55);
    });
  }

  // Backtracking
  backtrackBranch(gain = 0.2, pitch = 1.0) {
    this.playTone({ freq: 400 * pitch, endFreq: 600 * pitch, type: 'sine', duration: 0.04, gain, attack: 0.003 });
  }

  backtrackDeadEnd(gain = 0.18) {
    this.playTone({ freq: 200, endFreq: 140, type: 'triangle', duration: 0.05, gain, attack: 0.005 });
  }

  backtrackSolution(gain = 0.3) {
    [523, 659, 784, 1046].forEach((freq, idx) => {
      setTimeout(() => this.playTone({ freq, type: 'sine', duration: 0.14, gain }), idx * 60);
    });
  }

  // UI — Premium Bubble-Drop Sounds
  bubbleDrop(gain = 0.18) {
    // 4-Layer Acoustic Fluid Droplet:
    // Layer 1: Soft transient impact (no harsh digital click)
    // Layer 2: Minnaert liquid frequency glide (curving upward 480Hz -> 880Hz then settling)
    // Layer 3: Delicate secondary cavity bubble overtone
    // Layer 4: Smooth exponential liquid decay through a gentle warm lowpass filter
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const effectiveGain = Math.min(Math.max((gain || 0.18) * 1.6, 0.04), 0.38);
      const dur = 0.17; // 170ms

      // Master warm lowpass filter to remove any harsh digital harmonics
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + dur);
      filter.connect(ctx.destination);

      // Layer 1: Initial Soft Droplet Body Impact
      const impOsc = ctx.createOscillator();
      const impGain = ctx.createGain();
      impOsc.type = 'sine';
      impOsc.frequency.setValueAtTime(540, now);
      impOsc.frequency.exponentialRampToValueAtTime(720, now + 0.015);
      impGain.gain.setValueAtTime(0.0001, now);
      impGain.gain.linearRampToValueAtTime(effectiveGain * 0.45, now + 0.004);
      impGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      impOsc.connect(impGain);
      impGain.connect(filter);
      impOsc.start(now);
      impOsc.stop(now + 0.04);

      // Layer 2: Primary Fluid Droplet Glide (The distinctive liquid "bloop")
      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = 'sine';
      // Liquid inflection: starts at 480Hz, glides up to 880Hz in 22ms, then smoothly descends to 520Hz
      osc1.frequency.setValueAtTime(480, now);
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.022);
      osc1.frequency.exponentialRampToValueAtTime(520, now + dur);

      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(effectiveGain, now + 0.007);
      g1.gain.exponentialRampToValueAtTime(effectiveGain * 0.35, now + dur * 0.4);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc1.connect(g1);
      g1.connect(filter);
      osc1.start(now);
      osc1.stop(now + dur + 0.02);

      // Layer 3: Delicate Secondary Bubble Resonance (Air-water boundary shimmer)
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1100, now);
      osc2.frequency.exponentialRampToValueAtTime(1420, now + 0.018);
      osc2.frequency.exponentialRampToValueAtTime(780, now + dur * 0.6);

      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.linearRampToValueAtTime(effectiveGain * 0.22, now + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.5);

      osc2.connect(g2);
      g2.connect(filter);
      osc2.start(now);
      osc2.stop(now + dur * 0.55);
    } catch (e) {}
  }

  bubbleDropLight(gain = 0.12) {
    // Lighter, higher liquid droplet for secondary interactions (modals, dropdowns, minor controls)
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const effectiveGain = Math.min(Math.max((gain || 0.12) * 1.5, 0.03), 0.28);
      const dur = 0.12; // 120ms

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3000, now);
      filter.connect(ctx.destination);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      // Light rising liquid bubble
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(940, now + 0.02);
      osc.frequency.exponentialRampToValueAtTime(620, now + dur);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(effectiveGain, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (e) {}
  }

  pageEnter(gain = 0.14) {
    // Ambient liquid welcome chime — dual ascending droplets with resonant ripples
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const effectiveGain = Math.min(Math.max((gain || 0.14) * 1.4, 0.04), 0.32);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.connect(ctx.destination);

      // Droplet 1: Warm foundation drop
      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(440, now);
      osc1.frequency.exponentialRampToValueAtTime(680, now + 0.03);
      osc1.frequency.exponentialRampToValueAtTime(520, now + 0.14);

      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(effectiveGain * 0.75, now + 0.008);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc1.connect(g1);
      g1.connect(filter);
      osc1.start(now);
      osc1.stop(now + 0.16);

      // Droplet 2: Gentle secondary ripple (delayed 65ms)
      const t2 = now + 0.065;
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(620, t2);
      osc2.frequency.exponentialRampToValueAtTime(920, t2 + 0.03);
      osc2.frequency.exponentialRampToValueAtTime(740, t2 + 0.15);

      g2.gain.setValueAtTime(0.0001, t2);
      g2.gain.linearRampToValueAtTime(effectiveGain * 0.6, t2 + 0.008);
      g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.15);

      osc2.connect(g2);
      g2.connect(filter);
      osc2.start(t2);
      osc2.stop(t2 + 0.17);
    } catch (e) {}
  }

  authSuccess(gain = 0.2) {
    // Warm 3-note ascending bubble chime for auth success
    const notes = [
      { freq: 523, endFreq: 480, delay: 0 },
      { freq: 659, endFreq: 620, delay: 80 },
      { freq: 784, endFreq: 740, delay: 160 }
    ];
    notes.forEach(({ freq, endFreq, delay }) => {
      setTimeout(() => {
        this.playTone({
          freq,
          endFreq,
          type: 'sine',
          duration: 0.14,
          gain: gain * 0.75,
          attack: 0.006,
          decay: 0.13
        });
      }, delay);
    });
  }

  uiClick(gain = 0.15) {
    this.playTone({ freq: 900, endFreq: 600, type: 'sine', duration: 0.02, gain, attack: 0.002 });
  }

  uiToggle(gain = 0.18) {
    this.playTone({ freq: 600, endFreq: 900, type: 'sine', duration: 0.03, gain, attack: 0.003 });
  }

  preview(gain = 0.28) {
    // Elegant warm preview chime
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone({ freq, type: 'sine', duration: 0.15, gain: gain * 0.85, attack: 0.005 });
      }, idx * 70);
    });
  }
}

export const synthesizer = new WebAudioSynthesizer();
export default synthesizer;
