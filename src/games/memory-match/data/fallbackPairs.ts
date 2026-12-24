import type { FallbackPair } from '../types/memory';

/**
 * Pairs for playing without the database (no Supabase, offline, development). The real words come from Word Builder's
 * dictionary in the `words` table; this small set is not meant to grow into a copy of it. Each Ukrainian text differs,
 * each Spanish one too, and no Spanish text is spelled like its English word.
 */
export const FALLBACK_PAIRS: readonly FallbackPair[] = [
  { en: 'cat', uk: 'кіт', es: 'gato' },
  { en: 'dog', uk: 'собака', es: 'perro' },
  { en: 'sun', uk: 'сонце', es: 'sol' },
  { en: 'tea', uk: 'чай', es: 'té' },
  { en: 'egg', uk: 'яйце', es: 'huevo' },
  { en: 'box', uk: 'коробка', es: 'caja' },
  { en: 'pen', uk: 'ручка', es: 'bolígrafo' },
  { en: 'hat', uk: 'капелюх', es: 'sombrero' },
  { en: 'cup', uk: 'чашка', es: 'taza' },
  { en: 'milk', uk: 'молоко', es: 'leche' },
  { en: 'house', uk: 'будинок', es: 'casa' },
  { en: 'river', uk: 'річка', es: 'río' },
  { en: 'apple', uk: 'яблуко', es: 'manzana' },
  { en: 'chair', uk: 'стілець', es: 'silla' },
  { en: 'water', uk: 'вода', es: 'agua' },
  { en: 'green', uk: 'зелений', es: 'verde' },
  { en: 'happy', uk: 'щасливий', es: 'feliz' },
  { en: 'friend', uk: 'друг', es: 'amigo' },
  { en: 'window', uk: 'вікно', es: 'ventana' },
  { en: 'garden', uk: 'сад', es: 'jardín' },
  { en: 'winter', uk: 'зима', es: 'invierno' },
  { en: 'kitchen', uk: 'кухня', es: 'cocina' },
  { en: 'morning', uk: 'ранок', es: 'mañana' },
  { en: 'teacher', uk: 'вчитель', es: 'maestro' },
];
