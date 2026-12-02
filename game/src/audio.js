// Every sound in Sunloop is synthesised live with WebAudio: no audio files,
// no network, just oscillators and filtered noise. The context is created on
// the first player gesture (browsers demand that), and M toggles mute.

const NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export function makeAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let pad = null;

  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return false;
    try {
      context = new AudioContext();
    } catch {
      // No audio device (headless runs, for instance): the game plays silent.
      return false;
    }
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
    return true;
  }

  /** A short tone that slides from `from` Hz to `to` Hz. */
  function tone(from, to, seconds, type, volume, when = 0) {
    if (!ensure() || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, from), start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  /** A burst of filtered noise, for impacts and explosions. */
  function noise(seconds, volume, cutoff, when = 0) {
    if (!ensure() || muted) return;
    const start = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  }

  return {
    /** Call from any key or click handler so audio is allowed to start. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },

    /** A catch: the pitch climbs the combo ladder, so a streak sounds like one. */
    collect(combo) {
      const step = Math.min(NOTES.length - 1, Math.max(0, combo - 1));
      tone(NOTES[step], NOTES[step] * 1.5, 0.16, 'sine', 0.32);
      tone(NOTES[step] * 2, NOTES[step] * 2, 0.1, 'triangle', 0.1);
    },
    /** Losing a life: a dull thud and a falling tone. */
    hit() {
      noise(0.28, 0.5, 900);
      tone(220, 55, 0.35, 'sawtooth', 0.22);
    },
    /** The pulse shockwave: a quick zap upward. */
    pulse() {
      tone(180, 1400, 0.22, 'square', 0.14);
      noise(0.12, 0.16, 3200);
    },
    /** A rock shattered by the pulse: a small crack. */
    shatter() {
      noise(0.14, 0.22, 2400);
      tone(420, 140, 0.12, 'triangle', 0.14);
    },
    /** A new wave: a bright little fanfare. */
    waveUp(wave) {
      const base = NOTES[Math.min(NOTES.length - 1, wave % NOTES.length)];
      tone(base, base, 0.12, 'triangle', 0.25);
      tone(base * 1.25, base * 1.25, 0.12, 'triangle', 0.25, 0.1);
      tone(base * 1.5, base * 1.5, 0.22, 'triangle', 0.28, 0.2);
    },
    /** Game over: three notes stepping down. */
    gameOver() {
      tone(392, 392, 0.22, 'triangle', 0.26);
      tone(311, 311, 0.22, 'triangle', 0.26, 0.22);
      tone(233, 175, 0.55, 'triangle', 0.28, 0.44);
    },
    /** The launch jingle when a run starts. */
    launch() {
      tone(262, 523, 0.18, 'triangle', 0.24);
      tone(523, 784, 0.2, 'triangle', 0.22, 0.12);
    },

    /** A quiet two-oscillator hum under play, started once per run. */
    startPad() {
      if (!ensure() || pad !== null) return;
      const gain = context.createGain();
      gain.gain.value = muted ? 0 : 0.045;
      gain.connect(master);
      const a = context.createOscillator();
      a.type = 'sine';
      a.frequency.value = 55;
      const b = context.createOscillator();
      b.type = 'sine';
      b.frequency.value = 82.5;
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.08;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 0.02;
      lfo.connect(lfoGain).connect(gain.gain);
      a.connect(gain);
      b.connect(gain);
      a.start();
      b.start();
      lfo.start();
      pad = { gain, nodes: [a, b, lfo] };
    },
    stopPad() {
      if (pad === null) return;
      for (const node of pad.nodes) {
        try {
          node.stop();
        } catch {
          /* already stopped */
        }
      }
      pad.gain.disconnect();
      pad = null;
    },
  };
}
