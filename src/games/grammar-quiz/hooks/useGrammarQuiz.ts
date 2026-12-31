import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel, useSignedOut } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { explainsInEnglish } from '../../../utils/learner';
import { toSeed } from '../../../utils/seededRandom';
import { answerQuestion, endRun, localQuestions, nextQuestions, startRun } from '../lib/questions';
import type { Question, QuizLevel, QuizQuestion } from '../types/quiz';
import { quizLevelFor } from '../utils/levels';
import { useI18n } from './useI18n';
import { initialQuizState, isChecking, isFinished, presentQuestion, QUESTION_COUNT, reduceQuiz, revealLocally, summarize } from '../utils/quiz';

/** The server takes an answer only a second after the question was handed out (or the last answer). */
const MIN_GAP_MS = 1100;

const wait = (ms: number) => new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

type Source = { kind: 'server'; client: SupabaseClient; run: string } | { kind: 'local'; questions: Map<string, Question> };

/**
 * The quiz's state and actions: sets of 10 questions for the profile's level, answers checked by the server in a run
 * that lasts while the player stays (the streak carries from set to set), or by the browser with the bundled questions
 * when the server can't be used. Leaving ends the run.
 */
export const useGrammarQuiz = () => {
  const client = useSupabase();
  const profileLevel = usePlayLevel();
  const { language } = useI18n();
  const ownLevel = !useSignedOut();
  const level = quizLevelFor(profileLevel);
  const [state, dispatch] = useReducer(reduceQuiz, initialQuizState);
  const source = useRef<Source | null>(null);
  const touched = useRef(0);
  const request = useRef(0);

  // Leaving ends the run (the next visit starts over), and a late reply must not change anything.
  useEffect(
    () => () => {
      request.current += 1;
      const current = source.current;
      if (current?.kind === 'server') void endRun(current.client, current.run);
    },
    [],
  );

  const serverSet = useCallback(
    async (forLevel: QuizLevel): Promise<QuizQuestion[] | null> => {
      if (!client) return null;
      const current = source.current;
      if (current?.kind === 'server') {
        const questions = await nextQuestions(client, current.run, forLevel, QUESTION_COUNT);
        if (questions) return questions;
      }
      // No run yet, it went quiet for too long, or it reached its length: a new run (and a new streak).
      const run = await startRun(client);
      const questions = run ? await nextQuestions(client, run, forLevel, QUESTION_COUNT) : null;
      if (!run || !questions) return null;
      if (current) dispatch({ type: 'restart' });
      source.current = { kind: 'server', client, run };
      return questions;
    },
    [client],
  );

  const start = useCallback(async () => {
    request.current += 1;
    const id = request.current;
    dispatch({ type: 'loading' });
    let questions: readonly QuizQuestion[] | null = source.current?.kind === 'local' ? null : await serverSet(level);
    if (!questions) {
      const local = localQuestions(level, QUESTION_COUNT, Math.random);
      source.current = { kind: 'local', questions: new Map(local.map((question) => [question.id, question])) };
      questions = local;
    }
    touched.current = Date.now();
    if (id === request.current) dispatch({ type: 'loaded', questions, seed: toSeed(Math.random()), now: Date.now() });
  }, [level, serverSet]);

  const finished = isFinished(state);
  const reveal = state.reveals[state.step] ?? null;
  const presented = useMemo(() => {
    const question = state.questions[state.step];
    return state.phase === 'playing' && question ? presentQuestion(question, state.seed, state.step, reveal) : null;
  }, [state.phase, state.questions, state.seed, state.step, reveal]);
  const summary = useMemo(() => (finished ? summarize(state) : null), [finished, state]);

  const pick = useCallback(
    async (index: number) => {
      const current = source.current;
      const option = presented?.options[index];
      if (!current || !presented || option === undefined || isChecking(state)) return;
      dispatch({ type: 'pick', index });
      if (current.kind === 'local') {
        const question = current.questions.get(presented.question.id) as Question;
        dispatch({ type: 'revealed', reveal: revealLocally(question, option, state.streak, state.best) });
        return;
      }
      const id = request.current;
      await wait(Math.max(0, touched.current + MIN_GAP_MS - Date.now()));
      const result = await answerQuestion(current.client, current.run, presented.question.id, option);
      touched.current = Date.now();
      if (id !== request.current) return;
      dispatch(result ? { type: 'revealed', reveal: result } : { type: 'failed' });
    },
    [presented, state],
  );

  /** End game: the run stops on the server (the next set starts a new one) and the end screen shows what was answered. */
  const endSet = useCallback(() => {
    request.current += 1;
    const current = source.current;
    if (current?.kind === 'server') {
      void endRun(current.client, current.run);
      source.current = null;
    }
    dispatch({ type: 'end', now: Date.now() });
  }, []);

  return {
    phase: state.phase,
    level,
    ownLevel,
    /** The rule's explanation follows the interface language at every level (`explainsInEnglish`). */
    explainIn: explainsInEnglish(language) ? ('en' as const) : ('uk' as const),
    step: state.step,
    total: state.questions.length || QUESTION_COUNT,
    presented,
    picked: state.picks[state.step] ?? null,
    checking: isChecking(state),
    failed: state.failed,
    streak: state.streak,
    best: state.best,
    summary,
    /** "End game": asks, then stops the run and shows the end screen (the set doesn't count). */
    end: useEndGame(endSet),
    start: () => void start(),
    pick: (index: number) => void pick(index),
    next: () => dispatch({ type: 'next', now: Date.now() }),
  };
};
