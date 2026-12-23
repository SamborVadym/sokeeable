import { browserSpeech, englishSupport, englishVoice, primeSpeech, speak, type Speech } from '../../src/utils/speech';

const voice = (lang: string, localService = true) => ({ lang, localService }) as SpeechSynthesisVoice;

const fakeSpeech = (voices?: SpeechSynthesisVoice[]) => {
  const spoken: Array<{ text: string; lang: string; rate: number; volume: number; voice: unknown }> = [];
  class Utterance {
    text: string;
    lang = '';
    rate = 1;
    volume = 1;
    voice: unknown = null;
    constructor(text: string) {
      this.text = text;
    }
  }
  const synth = { speak: jest.fn((u: Utterance) => spoken.push({ ...u })), cancel: jest.fn(), ...(voices ? { getVoices: () => voices } : {}) };
  return { speech: { synth, Utterance } as unknown as Speech, spoken, synth };
};

describe('English read aloud', () => {
  it('picks a British voice on the device first, then any British, then any English one on the device, then any English', () => {
    expect(englishVoice([voice('en-US'), voice('en-GB', false), voice('en-GB')])?.localService).toBe(true);
    expect(englishVoice([voice('en-US', false), voice('en_GB', false)])?.lang).toBe('en_GB');
    expect(englishVoice([voice('en-US', false), voice('en-AU')])?.lang).toBe('en-AU');
    expect(englishVoice([voice('en-US', false)])?.lang).toBe('en-US');
    expect(englishVoice([voice('uk-UA'), voice('eng')])).toBeNull();
  });

  it('says whether English can be read: yes, no, or not known until voices are listed', () => {
    expect(englishSupport(null)).toBe('no');
    expect(englishSupport(fakeSpeech().speech)).toBe('unknown');
    expect(englishSupport(fakeSpeech([]).speech)).toBe('unknown');
    expect(englishSupport(fakeSpeech([voice('uk-UA')]).speech)).toBe('no');
    expect(englishSupport(fakeSpeech([voice('en-IE')]).speech)).toBe('yes');
  });

  it('speaks with the English voice, or asks for British English when none is listed, and primes silently', () => {
    const listed = fakeSpeech([voice('en-US')]);
    speak(listed.speech, 'hello', 0.9);
    expect(listed.synth.cancel).toHaveBeenCalled();
    expect(listed.spoken[0]).toMatchObject({ text: 'hello', lang: 'en-US', rate: 0.9 });
    const unlisted = fakeSpeech();
    speak(unlisted.speech, 'hi', 1);
    expect(unlisted.spoken[0]).toMatchObject({ lang: 'en-GB', voice: null });
    primeSpeech(unlisted.speech);
    expect(unlisted.spoken[1]).toMatchObject({ text: '', volume: 0 });
  });

  it('finds the browser’s speech only where there is one', () => {
    expect(browserSpeech()).toBeNull();
    Object.assign(window, { speechSynthesis: {}, SpeechSynthesisUtterance: function Utterance() {} });
    expect(browserSpeech()).not.toBeNull();
    delete (window as unknown as Record<string, unknown>)['speechSynthesis'];
    delete (window as unknown as Record<string, unknown>)['SpeechSynthesisUtterance'];
  });
});
