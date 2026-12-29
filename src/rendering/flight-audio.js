import { phaseAt, cues } from '../data/flight.js';

// Original sound effects synthesized in Web Audio. Audio starts after a user gesture.
export function flightAudio() {
  let context, output, noise, rumble, volume = .55, muted = false, previousCue, previousStrength = 0;
  function enable() {
    if (!window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.gain.value = muted ? 0 : volume;
      output.connect(context.destination);
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 92;
      rumble = context.createGain();
      rumble.gain.value = 0;
      noise.connect(filter).connect(rumble).connect(output);
      noise.start();
    }
    if (context.state === 'suspended') void context.resume().catch(() => {});
  }

  return {
    enable,
    settings(level, silent) {
      volume = level;
      muted = silent;
      if (output) output.gain.setTargetAtTime(muted ? 0 : volume, context.currentTime, .05);
    },
    update(mission) {
      if (!context) return;
      const age = mission?.elapsed;
      const phase = phaseAt(age ?? Infinity).id;
      const strength = { fueling: .07, liftoff: .95, ascent: .66, ignition: .42, fairing: .17, orbit: .12 }[phase] ?? 0;
      if (previousStrength !== strength) {
        rumble.gain.setTargetAtTime(strength, context.currentTime, .12);
        previousStrength = strength;
      }
      if (phase !== 'countdown') {
        previousCue = undefined;
        return;
      }
      const second = Math.floor(cues.liftoff - age);
      if (second === previousCue) return;
      previousCue = second;
      const beep = context.createOscillator(), envelope = context.createGain();
      beep.frequency.value = second ? 440 : 660;
      const now = context.currentTime;
      beep.connect(envelope).connect(output);
      envelope.gain.setValueAtTime(.12, now);
      envelope.gain.exponentialRampToValueAtTime(.001, now + .13);
      beep.start(now);
      beep.stop(now + .14);
    },
  };
}
