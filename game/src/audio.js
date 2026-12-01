// Emberfall: tiny WebAudio bleeps for chop, pickup, build, hurt and wolf
// growls. No audio files: every sound is a short oscillator envelope, and
// everything is silent until the player first interacts (browser policy).
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function beep(freq, duration, type, volume, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') {
      if (ac) ac.resume().catch(() => {});
      return;
    }
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + duration);
    gain.gain.setValueAtTime(volume || 0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    chop() {
      beep(180, 0.09, 'square', 0.05, 90);
    },
    pickup() {
      beep(660, 0.08, 'sine', 0.07, 990);
    },
    build() {
      beep(220, 0.12, 'triangle', 0.09, 440);
      setTimeout(() => beep(330, 0.1, 'triangle', 0.07, 550), 90);
    },
    eat() {
      beep(520, 0.07, 'sine', 0.06, 700);
    },
    hurt() {
      beep(140, 0.18, 'sawtooth', 0.08, 70);
    },
    wolf() {
      beep(95, 0.35, 'sawtooth', 0.05, 60);
    },
    day() {
      beep(523, 0.12, 'sine', 0.06);
      setTimeout(() => beep(659, 0.14, 'sine', 0.06), 120);
    },
    gameOver() {
      beep(392, 0.25, 'triangle', 0.08, 196);
      setTimeout(() => beep(262, 0.4, 'triangle', 0.08, 131), 220);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
