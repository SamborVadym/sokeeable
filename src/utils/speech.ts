/**
 * English read aloud by the browser's own speech (free, no audio files). It sounds different on every device, and a
 * browser may have no English voice at all, so a game that reads aloud must work without it too.
 */

/** The browser's speech, when it has one. */
export type Speech = { synth: SpeechSynthesis; Utterance: typeof SpeechSynthesisUtterance };

export const browserSpeech = (): Speech | null =>
  typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined'
    ? null
    : { synth: window.speechSynthesis, Utterance: SpeechSynthesisUtterance };

const isEnglish = (voice: SpeechSynthesisVoice): boolean => /^en(?:[-_]|$)/i.test(voice.lang);
const isBritish = (voice: SpeechSynthesisVoice): boolean => /^en[-_]GB$/i.test(voice.lang);

/** The voice to read English with: British first (Sokeeable's spelling), one on the device before a network one, else any English one. */
export const englishVoice = (voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null => {
  const english = voices.filter(isEnglish);
  return (
    english.find((voice) => isBritish(voice) && voice.localService) ??
    english.find(isBritish) ??
    english.find((voice) => voice.localService) ??
    english[0] ??
    null
  );
};

/** The voices the browser has so far (some load them a moment after the page; some never list any). */
const voicesOf = ({ synth }: Speech): readonly SpeechSynthesisVoice[] => (typeof synth.getVoices === 'function' ? synth.getVoices() : []);

/**
 * Whether English can be read aloud: 'yes' with an English voice, 'no' without speech or when every listed voice is
 * another language, 'unknown' while no voice is listed (some phones never list them but still speak, so it is tried).
 */
export type EnglishVoice = 'yes' | 'no' | 'unknown';

export const englishSupport = (speech: Speech | null): EnglishVoice => {
  if (!speech) return 'no';
  const voices = voicesOf(speech);
  if (voices.length === 0) return 'unknown';
  return englishVoice(voices) ? 'yes' : 'no';
};

/** Says English text aloud, stopping anything still being said. `rate` 1 is the voice's usual speed. */
export const speak = (speech: Speech, text: string, rate: number): void => {
  const { synth, Utterance } = speech;
  synth.cancel();
  const utterance = new Utterance(text);
  utterance.lang = 'en-GB';
  utterance.rate = rate;
  const voice = englishVoice(voicesOf(speech));
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  synth.speak(utterance);
};

/**
 * Some browsers (Safari on iPhone) speak only from a tap. Saying nothing, silently, during the tap that starts a round
 * lets the first word be read once the round has loaded.
 */
export const primeSpeech = ({ synth, Utterance }: Speech): void => {
  const silent = new Utterance('');
  silent.volume = 0;
  synth.speak(silent);
};
