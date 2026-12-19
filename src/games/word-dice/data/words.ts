let dictionary: Promise<ReadonlySet<string>> | null = null;

/**
 * The bundled dictionary, only for playing without the database (no Supabase): a separate chunk, loaded the first
 * time it is needed. The database has the same words (`dice_words`).
 */
export const loadDictionary = (): Promise<ReadonlySet<string>> => {
  dictionary ??= import('./dice-words.json').then(({ default: words }): ReadonlySet<string> => new Set<string>(words));
  return dictionary;
};
