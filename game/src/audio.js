// All sound in Gobble Dash is synthesised with WebAudio — no audio files,
// no network, just oscillators and a little noise. Created lazily on the
// first user gesture so browsers never block it.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  // One short tone: frequency slides from `from` to `to` over `seconds`.
  function tone({ from, to = from, seconds = 0.12, type = 'sine', volume = 0.5, delay = 0 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  // A burst of filtered noise: wing flaps, dust, thuds.
  function noise({ seconds = 0.15, volume = 0.4, frequency = 1200, delay = 0 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      tone({ from: 320, to: 640, seconds: 0.14, type: 'triangle', volume: 0.35 });
      noise({ seconds: 0.08, volume: 0.12, frequency: 2600 });
    },
    doubleJump() {
      tone({ from: 480, to: 880, seconds: 0.12, type: 'triangle', volume: 0.3 });
    },
    slide() {
      noise({ seconds: 0.18, volume: 0.18, frequency: 900 });
    },
    corn() {
      tone({ from: 880, to: 1320, seconds: 0.09, type: 'sine', volume: 0.4 });
      tone({ from: 1320, to: 1760, seconds: 0.1, type: 'sine', volume: 0.3, delay: 0.06 });
    },
    feather() {
      tone({ from: 660, to: 990, seconds: 0.1, type: 'sine', volume: 0.4 });
      tone({ from: 990, to: 1480, seconds: 0.1, type: 'sine', volume: 0.35, delay: 0.08 });
      tone({ from: 1480, to: 2200, seconds: 0.14, type: 'sine', volume: 0.3, delay: 0.16 });
    },
    hit() {
      tone({ from: 220, to: 70, seconds: 0.25, type: 'sawtooth', volume: 0.5 });
      noise({ seconds: 0.2, volume: 0.4, frequency: 500 });
    },
    nearMiss() {
      tone({ from: 1200, to: 900, seconds: 0.08, type: 'square', volume: 0.18 });
    },
    caught() {
      // A sad little descending trombone for the farmer's triumph.
      tone({ from: 392, to: 370, seconds: 0.28, type: 'sawtooth', volume: 0.4 });
      tone({ from: 370, to: 349, seconds: 0.28, type: 'sawtooth', volume: 0.4, delay: 0.26 });
      tone({ from: 349, to: 311, seconds: 0.5, type: 'sawtooth', volume: 0.4, delay: 0.52 });
    },
    escaped() {
      // Tom made it to the woods: a bright little fanfare.
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => tone({ from: freq, seconds: 0.22, type: 'triangle', volume: 0.4, delay: i * 0.13 }));
    },
    click() {
      tone({ from: 700, to: 500, seconds: 0.06, type: 'square', volume: 0.2 });
    },
  };
}
