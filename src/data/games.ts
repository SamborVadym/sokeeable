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
] as const satisfies readonly Game[];

/** How many games the home page shows; the rest are on the Games page (`/games`). */
const HOME_GAME_COUNT = 3;

/** The first games of the registry, shown on the home page. Reorder `GAMES` to change which ones. */
export const HOME_GAMES = GAMES.slice(0, HOME_GAME_COUNT);

/** A registry entry with its literal id, so `game.${id}.title` is a checked locale key. */
export type GameEntry = (typeof GAMES)[number];
