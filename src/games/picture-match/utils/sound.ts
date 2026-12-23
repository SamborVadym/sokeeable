import { speak, type Speech } from '../../../utils/speech';

/** A short tone: frequency in Hz, start and length in seconds. */
type Tone = { frequency: number; start: number; duration: number };

export type Cue = 'right' | 'wrong' | 'finish';

/** Soft, happy sounds made in the browser (no audio files). A wrong word gets a low, gentle one, never a buzzer. */
const CUES: Readonly<Record<Cue, readonly Tone[]>> = {
  right: [
    { frequency: 660, start: 0, duration: 0.1 },
    { frequency: 990, start: 0.09, duration: 0.14 },
  ],
  wrong: [{ frequency: 220, start: 0, duration: 0.18 }],
  finish: [
    { frequency: 523, start: 0, duration: 0.14 },
    { frequency: 659, start: 0.13, duration: 0.14 },
    { frequency: 784, start: 0.26, duration: 0.14 },
    { frequency: 1047, start: 0.39, duration: 0.3 },
  ],
};

const VOLUME = 0.08;

/** Plays a cue on an audio context. */
export const playCue = (context: AudioContext, cue: Cue): void => {
  const now = context.currentTime;
  for (const { frequency, start, duration } of CUES[cue]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    // Fade in and out quickly so the tones don't click.
    gain.gain.setValueAtTime(0, now + start);
    gain.gain.linearRampToValueAtTime(VOLUME, now + start + 0.01);
    gain.gain.linearRampToValueAtTime(0, now + start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now + start);
    oscillator.stop(now + start + duration);
  }
};

/** Says an English word aloud, a little slower than usual so a child can hear every sound. */
export const sayWord = (speech: Speech, word: string): void => speak(speech, word, 0.8);
