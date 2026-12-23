import type { LevelQuestion } from '../types/levelTest';

/**
 * The level test's questions, written for Sokeeable: four for each level, easy to hard, and the test takes two of each.
 * Each has one answer that fits and three that are plainly wrong in standard English (no "both are fine" cases).
 * The right answer is listed first.
 */
export const LEVEL_QUESTIONS: readonly LevelQuestion[] = [
  { id: 'a1-sister', level: 'beginner', text: 'My sister ___ a doctor.', options: ['is', 'are', 'am', 'be'] },
  { id: 'a1-cats', level: 'beginner', text: 'There ___ two cats in the garden.', options: ['are', 'is', 'am', 'be'] },
  { id: 'a1-coffee', level: 'beginner', text: 'I ___ coffee every morning.', options: ['drink', 'drinks', 'drinking', 'am drink'] },
  { id: 'a1-from', level: 'beginner', text: 'Where ___ you from?', options: ['are', 'is', 'do', 'does'] },

  { id: 'a2-beach', level: 'elementary', text: 'We ___ to the beach last weekend.', options: ['went', 'go', 'gone', 'goes'] },
  { id: 'a2-cooking', level: 'elementary', text: 'She can’t talk now. She ___ dinner.', options: ['is cooking', 'cooks', 'cook', 'cooking'] },
  { id: 'a2-box', level: 'elementary', text: 'This box is ___ than that one.', options: ['heavier', 'heavy', 'more heavy', 'heaviest'] },
  { id: 'a2-money', level: 'elementary', text: 'How ___ money do you need?', options: ['much', 'many', 'lot', 'few'] },

  { id: 'b0-since', level: 'pre-intermediate', text: 'I’ve lived in this town ___ 2019.', options: ['since', 'for', 'from', 'during'] },
  { id: 'b0-rain', level: 'pre-intermediate', text: 'If it rains tomorrow, we ___ at home.', options: ['will stay', 'stayed', 'would stay', 'staying'] },
  { id: 'b0-uniform', level: 'pre-intermediate', text: 'At my school we ___ wear a uniform. It’s the rule.', options: ['have to', 'don’t have to', 'mustn’t', 'can’t'] },
  { id: 'b0-boring', level: 'pre-intermediate', text: 'The film was so ___ that I fell asleep.', options: ['boring', 'bored', 'bore', 'boredom'] },

  { id: 'b1-train', level: 'intermediate', text: 'When I got to the station, the train ___.', options: ['had already left', 'has already left', 'is already leaving', 'already leaves'] },
  { id: 'b1-bridge', level: 'intermediate', text: 'This bridge ___ in 1890.', options: ['was built', 'built', 'has built', 'is building'] },
  { id: 'b1-forward', level: 'intermediate', text: 'I’m looking forward to ___ you again.', options: ['seeing', 'see', 'saw', 'have seen'] },
  { id: 'b1-piano', level: 'intermediate', text: 'If I ___ more free time, I would learn the piano.', options: ['had', 'have', 'will have', 'would have'] },

  { id: 'b2-party', level: 'upper-intermediate', text: 'If I had known about the party, I ___.', options: ['would have come', 'will come', 'had come', 'would came'] },
  { id: 'b2-taxi', level: 'upper-intermediate', text: 'She suggested ___ a taxi to the airport.', options: ['taking', 'to take', 'take', 'took'] },
  { id: 'b2-dinner', level: 'upper-intermediate', text: 'By the time you arrive, we ___ dinner.', options: ['will have finished', 'finished', 'have been finishing', 'would finish'] },
  { id: 'b2-noise', level: 'upper-intermediate', text: 'I can’t ___ up with this noise any longer.', options: ['put', 'get', 'keep', 'make'] },

  { id: 'c1-phone', level: 'advanced', text: '___ had I sat down than the phone rang.', options: ['No sooner', 'Hardly', 'As soon', 'Barely'] },
  { id: 'c1-time', level: 'advanced', text: 'It’s high time we ___ home.', options: ['went', 'go', 'will go', 'have gone'] },
  { id: 'c1-vote', level: 'advanced', text: 'Not until the results came out ___ how close the vote had been.', options: ['did we realise', 'we realised', 'we did realise', 'had realised we'] },
  { id: 'c1-water', level: 'advanced', text: 'His argument doesn’t hold ___: the figures say otherwise.', options: ['water', 'air', 'ground', 'weight'] },
];
