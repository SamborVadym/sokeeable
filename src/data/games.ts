import { lazy } from 'react';
import type { Game } from '../types/game';

const wordBuilder = () => import('../games/word-builder');
const typingSpeedTest = () => import('../games/typing-speed-test');
const grammarQuiz = () => import('../games/grammar-quiz');
const englishTraps = () => import('../games/english-traps');
const sentenceBuilder = () => import('../games/sentence-builder');
const memoryMatch = () => import('../games/memory-match');
const pictureMatch = () => import('../games/picture-match');
const wordDice = () => import('../games/word-dice');
const swipeCards = () => import('../games/swipe-cards');
const guessTheWord = () => import('../games/guess-the-word');
const listenAndType = () => import('../games/listen-and-type');
const phrasalVerbs = () => import('../games/phrasal-verbs');
const tenseDetective = () => import('../games/tense-detective');
const verbShuffle = () => import('../games/verb-shuffle');
const irregularVerbs = () => import('../games/irregular-verbs');
const wordGroups = () => import('../games/word-groups');
const myMistakes = () => import('../games/my-mistakes');

/** The games on the home page, in order. To add one: an entry here (its route) plus its two texts in both locale files. */
export const GAMES = [
  { id: 'word-builder', path: '/word-builder', load: wordBuilder, component: lazy(wordBuilder), emoji: '🧩', accent: 'amber' },
  { id: 'typing-speed-test', path: '/typing-speed-test', load: typingSpeedTest, component: lazy(typingSpeedTest), emoji: '⌨️', accent: 'emerald' },
  { id: 'grammar-quiz', path: '/grammar-quiz', load: grammarQuiz, component: lazy(grammarQuiz), emoji: '📝', accent: 'violet' },
  { id: 'english-traps', path: '/english-traps', load: englishTraps, component: lazy(englishTraps), emoji: '🪤', accent: 'rose' },
  { id: 'sentence-builder', path: '/sentence-builder', load: sentenceBuilder, component: lazy(sentenceBuilder), emoji: '🔤', accent: 'sky' },
  { id: 'memory-match', path: '/memory-match', load: memoryMatch, component: lazy(memoryMatch), emoji: '🃏', accent: 'fuchsia' },
  { id: 'picture-match', path: '/picture-match', load: pictureMatch, component: lazy(pictureMatch), emoji: '🐱', accent: 'lime' },
  { id: 'word-dice', path: '/word-dice', load: wordDice, component: lazy(wordDice), emoji: '🎲', accent: 'teal' },
  { id: 'swipe-cards', path: '/swipe-cards', load: swipeCards, component: lazy(swipeCards), emoji: '👆', accent: 'orange' },
  { id: 'guess-the-word', path: '/guess-the-word', load: guessTheWord, component: lazy(guessTheWord), emoji: '🔠', accent: 'cyan' },
  { id: 'listen-and-type', path: '/listen-and-type', load: listenAndType, component: lazy(listenAndType), emoji: '🎧', accent: 'indigo' },
  { id: 'phrasal-verbs', path: '/phrasal-verbs', load: phrasalVerbs, component: lazy(phrasalVerbs), emoji: '🔗', accent: 'pink' },
  { id: 'irregular-verbs', path: '/irregular-verbs', load: irregularVerbs, component: lazy(irregularVerbs), emoji: '🕰️', accent: 'purple' },
  { id: 'word-groups', path: '/word-groups', load: wordGroups, component: lazy(wordGroups), emoji: '🗂️', accent: 'green' },
  { id: 'tense-detective', path: '/tense-detective', load: tenseDetective, component: lazy(tenseDetective), emoji: '🕵️', accent: 'red' },
  { id: 'verb-shuffle', path: '/verb-shuffle', load: verbShuffle, component: lazy(verbShuffle), emoji: '🔀', accent: 'yellow' },
  // Shown only to a signed-in player with mistakes to put right (`visibleGames`); the page itself always opens.
  { id: 'my-mistakes', path: '/my-mistakes', load: myMistakes, component: lazy(myMistakes), emoji: '🔁', accent: 'blue' },
] as const satisfies readonly Game[];

/** A registry entry with its literal id, so `game.${id}.title` is a checked locale key. */
export type GameEntry = (typeof GAMES)[number];
