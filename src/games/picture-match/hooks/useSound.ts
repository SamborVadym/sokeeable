import { useCallback, useEffect, useRef } from 'react';
import { browserSpeech, type Speech } from '../../../utils/speech';
import { playCue, sayWord, type Cue } from '../utils/sound';

type Options = {
  on: boolean;
  /** For tests: the audio context and the speech to use; by default the browser's, if it has them. */
  createAudio?: () => AudioContext | null;
  speech?: Speech | null;
};

const browserAudio = (): AudioContext | null => (typeof AudioContext === 'undefined' ? null : new AudioContext());

/** Cheerful tones and words read aloud, both switched by the sound setting. */
export const useSound = ({ on, createAudio = browserAudio, speech = browserSpeech() }: Options) => {
  const audio = useRef<AudioContext | null>(null);
  const latest = useRef({ on, createAudio, speech });

  useEffect(() => {
    latest.current = { on, createAudio, speech };
  });

  useEffect(
    () => () => {
      void audio.current?.close();
      latest.current.speech?.synth.cancel();
    },
    [],
  );

  const cue = useCallback((kind: Cue) => {
    const current = latest.current;
    if (!current.on) return;
    // Created on first use: browsers allow sound only after a tap, which there has been by now.
    audio.current ??= current.createAudio();
    if (audio.current !== null) playCue(audio.current, kind);
  }, []);

  const say = useCallback((word: string) => {
    const current = latest.current;
    if (current.on && current.speech) sayWord(current.speech, word);
  }, []);

  return { cue, say, canSpeak: speech !== null };
};
