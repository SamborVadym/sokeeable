import { useCallback, useEffect, useState } from 'react';
import { browserSpeech, englishSupport, primeSpeech, speak, type EnglishVoice, type Speech } from '../utils/speech';

/**
 * English read aloud by the browser: whether it can be (`voice`, which may change once the browser lists its voices),
 * `say` and `prime` (call it in the tap that starts a round, so Safari on iPhone lets the round speak). Leaving the page
 * stops anything still being said. Tests pass their own `speech`.
 */
export const useSpeech = (given?: Speech | null) => {
  // The browser's speech is the same for the page's life: taken once.
  const [speech] = useState(() => (given === undefined ? browserSpeech() : given));
  const [voice, setVoice] = useState<EnglishVoice>(() => englishSupport(speech));

  useEffect(() => {
    if (!speech) return undefined;
    const { synth } = speech;
    const update = () => setVoice(englishSupport(speech));
    synth.addEventListener?.('voiceschanged', update);
    return () => {
      synth.removeEventListener?.('voiceschanged', update);
      synth.cancel();
    };
  }, [speech]);

  const say = useCallback(
    (text: string, rate: number) => {
      if (speech && voice !== 'no') speak(speech, text, rate);
    },
    [speech, voice],
  );

  const prime = useCallback(() => {
    if (speech && voice !== 'no') primeSpeech(speech);
  }, [speech, voice]);

  return { voice, say, prime };
};
