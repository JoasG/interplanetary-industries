import { cues } from '../data/flight.js';
import { missionFailures } from '../systems/reliability.js';

// Original sound effects synthesized in Web Audio. Audio starts after a user gesture.
export function flightAudio() {
  let context, output, rumble, exhaust, volume = .55, muted = false, previousCue;
  let lastRumble = 0, lastExhaust = 0;
  function enable() {
    if (!window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.gain.value = muted ? 0 : volume;
      output.connect(context.destination);
      const buffer = context.createBuffer(1, context.sampleRate * 8, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 92;
      rumble = context.createGain();
      rumble.gain.value = 0;
      noise.connect(filter).connect(rumble).connect(output);
      const texture = context.createBiquadFilter();
      texture.type = 'bandpass';
      texture.frequency.value = 216;
      texture.Q.value = .65;
      exhaust = context.createGain();
      exhaust.gain.value = 0;
      noise.connect(texture).connect(exhaust).connect(output);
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
    update(mission, groundLevel = 0) {
      if (!context) return;
      const failure = missionFailures[mission?.cause];
      const stopped = mission?.outcome === 'abort' && mission.elapsed >= cues.liftoff - 1 ||
        failure && mission.elapsed >= failure.time;
      const age = stopped ? -Infinity : mission?.elapsed ?? -Infinity;
      const t = age - cues.liftoff;
      const approach = Math.min(1, Math.max(0, (t + .75) / 1.65));
      const firstStage = age < cues.meco ? approach * (.23 + .66 * Math.exp(-Math.max(t, 0) / 9)) : 0;
      const secondStage = age < cues.seco ? .33 * Math.min(1, Math.max(0, age - cues.ignition)) : 0;
      const loading = age >= cues.fueling && age < cues.liftoff ? .045 : 0;
      const now = context.currentTime;
      const low = Math.round(Math.max(groundLevel * .57, firstStage + .55 * secondStage + loading) * 100) / 100;
      const mid = Math.round(Math.max(groundLevel * .44, .32 * firstStage + secondStage + .28 * loading) * 100) / 100;
      if (low !== lastRumble) rumble.gain.setTargetAtTime(low, now, .16);
      if (mid !== lastExhaust) exhaust.gain.setTargetAtTime(mid, now, .11);
      lastRumble = low;
      lastExhaust = mid;
      if (age < cues.countdown || age >= cues.liftoff) {
        previousCue = undefined;
        return;
      }
      const second = Math.ceil(cues.liftoff - age);
      const cue = `${mission.id}:${second}`;
      if (cue === previousCue) return;
      previousCue = cue;
      const beep = context.createOscillator(), envelope = context.createGain();
      beep.frequency.value = second === 1 ? 660 : 475;
      beep.connect(envelope).connect(output);
      envelope.gain.setValueAtTime(.001, now);
      envelope.gain.exponentialRampToValueAtTime(.105, now + .02);
      envelope.gain.exponentialRampToValueAtTime(.001, now + .13);
      beep.start(now);
      beep.stop(now + .14);
    },
  };
}
