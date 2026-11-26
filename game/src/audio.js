// Generated cockpit sounds: an engine hum that follows the throttle, a two-note ring
// chime, a landing thud and a crash crunch. Everything is synthesised, no audio files.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensureContext() {
    if (context) return context;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
    engineOsc = context.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = context.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(context.destination);
    engineOsc.start();
    return context;
  }

  function setEngine(throttle, running) {
    if (!ensureContext() || !engineOsc) return;
    const target = muted || !running ? 0 : 0.028 + throttle * 0.05;
    engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
    engineOsc.frequency.setTargetAtTime(58 + throttle * 74, context.currentTime, 0.08);
  }

  function tone(freq, startOffset, length, type = 'sine', volume = 0.16) {
    if (!ensureContext() || muted) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + startOffset;
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  function noiseBurst(length, volume) {
    if (!ensureContext() || muted) return;
    const frames = Math.floor(context.sampleRate * length);
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(context.destination);
    source.start();
  }

  return {
    unlock() {
      ensureContext();
      if (context && context.state === 'suspended') context.resume();
    },
    setEngine,
    ringChime() {
      tone(784, 0, 0.22);
      tone(1175, 0.09, 0.3);
    },
    landingThud() {
      tone(96, 0, 0.28, 'triangle', 0.3);
      noiseBurst(0.18, 0.12);
    },
    crash() {
      noiseBurst(0.7, 0.35);
      tone(55, 0, 0.6, 'sawtooth', 0.2);
    },
    toggleMute() {
      muted = !muted;
      if (muted && engineGain) engineGain.gain.value = 0;
      return muted;
    },
  };
}
