/**
 * Whether a typed answer has a letter that isn't English, such as a Ukrainian "е" or "С" that looks like an English one
 * (the keyboard was left on another layout). Such an answer is never right, so games ask for English letters first
 * instead of marking it wrong.
 */
export const hasNonEnglishLetters = (text: string): boolean => /[^\P{L}A-Za-z]/u.test(text);
