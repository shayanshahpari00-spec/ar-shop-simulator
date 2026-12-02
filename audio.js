// Web Audio API Synthesizer for UI & Store Sound Effects
const SoundEngine = (() => {
  let ctx = null;
  let enabled = true;

  function init() {
    if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  function playTone(freq, type = 'sine', duration = 0.12, gainVal = 0.12) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  return {
    setEnabled(val) { enabled = val; },
    isEnabled() { return enabled; },
    click() { playTone(520, 'triangle', 0.08, 0.1); },
    cash() {
      playTone(880, 'sine', 0.1, 0.15);
      setTimeout(() => playTone(1174, 'sine', 0.22, 0.15), 90);
    },
    alert() { playTone(380, 'sawtooth', 0.18, 0.1); },
    success() {
      playTone(600, 'sine', 0.1, 0.12);
      setTimeout(() => playTone(800, 'sine', 0.15, 0.12), 80);
    },
    deny() { playTone(240, 'square', 0.18, 0.1); }
  };
})();
