import { transliterateUkrainian } from '../../../utils/transliterate';
import { variantLabel } from './text';
import type { TestResult } from '../types/results';
import type { CertificateData, CertificateNames } from '../types/certificate';
import type { Identity } from '../../../types/profile';

export const NAME_MAX_LENGTH = 40;

/** A4 landscape at 150 dpi. */
export const CERTIFICATE_WIDTH = 1754;
export const CERTIFICATE_HEIGHT = 1240;

/** Printed without https://, like the rest of Sokeeable's share texts. */
const SITE_URL = 'samborvadym.github.io/sokeeable';
const BRAND = 'Sokeeable';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const INK = '#1e293b';
const MUTED = '#64748b';
const ACCENT = '#b45309';

/** The curly apostrophes a phone types (O’Neil) and the Ukrainian one (ʼ), made straight. */
const straightApostrophes = (value: string): string => value.replace(/[‘’ʼ`´]/g, "'");

/** Trims a name, collapses inner spaces and straightens its apostrophes. */
export const normalizeName = (value: string): string => straightApostrophes(value).trim().replace(/\s+/g, ' ');

/** English letters, with spaces, hyphens and apostrophes inside (e.g. "Anna-Maria", "O'Neil"). */
const ENGLISH_NAME = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;

/** True when the text has a character that is not allowed in a name. */
export const hasInvalidNameCharacters = (value: string): boolean => /[^A-Za-z '-]/.test(straightApostrophes(value));

export const isValidName = (value: string): boolean => {
  const name = normalizeName(value);
  return name.length <= NAME_MAX_LENGTH && ENGLISH_NAME.test(name);
};

/**
 * The profile's name in English letters (Ukrainian is transliterated), ready for the certificate; the last name is
 * optional there. Null when there is no first name, or something can't be written in English letters: the form then
 * asks, starting from `profileNamesDraft`.
 */
export const certificateNamesFromProfile = ({ firstName, lastName }: Pick<Identity, 'firstName' | 'lastName'>): CertificateNames | null => {
  const names = profileNamesDraft({ firstName, lastName });
  const lastOk = names.lastName === '' || isValidName(names.lastName);
  return isValidName(names.firstName) && lastOk ? names : null;
};

/** The profile's name, transliterated, to start the form with when it can't go on the certificate as it is. */
export const profileNamesDraft = ({ firstName, lastName }: Pick<Identity, 'firstName' | 'lastName'>): CertificateNames => ({
  firstName: normalizeName(transliterateUkrainian(firstName ?? '')),
  lastName: normalizeName(transliterateUkrainian(lastName ?? '')),
});

export const isCertificateNames = (value: unknown): value is CertificateNames => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const { firstName, lastName } = value as Record<string, unknown>;
  return typeof firstName === 'string' && typeof lastName === 'string';
};

export const formatCertificateDate = (timestamp: number): string =>
  new Date(timestamp).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

export const buildCertificate = (names: CertificateNames, result: TestResult): CertificateData => ({
  // The last name may be missing (it is optional in the profile).
  fullName: [names.firstName, names.lastName].map(normalizeName).filter(Boolean).join(' '),
  wpm: result.wpm,
  rawWpm: result.rawWpm,
  accuracy: result.accuracy,
  mode: `${variantLabel(result.variant)}, ${result.duration} seconds`,
  date: formatCertificateDate(result.finishedAt),
});

/** File name with the person's name, e.g. "sokeeable-typing-certificate-vadym-sambor.pdf". */
export const certificateFileName = (fullName: string): string => {
  const slug = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return slug ? `sokeeable-typing-certificate-${slug}.pdf` : 'sokeeable-typing-certificate.pdf';
};

/** The largest font size, up to maxSize, at which the text fits in maxWidth. */
export const fitFontSize = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxSize: number,
  fontFamily: string,
  style = '',
): number => {
  let size = maxSize;
  ctx.font = `${style} ${size}px ${fontFamily}`.trim();

  while (size > 12 && ctx.measureText(text).width > maxWidth) {
    size -= 4;
    ctx.font = `${style} ${size}px ${fontFamily}`.trim();
  }

  return size;
};

const writeLine = (
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  font: string,
  color: string,
): void => {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, CERTIFICATE_WIDTH / 2, y);
};

/** Draws the certificate. Canvas text uses the browser's fonts, so names in any alphabet work. */
export const drawCertificate = (ctx: CanvasRenderingContext2D, data: CertificateData): void => {
  const width = CERTIFICATE_WIDTH;
  const height = CERTIFICATE_HEIGHT;

  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 10;
  ctx.strokeRect(50, 50, width - 100, height - 100);
  ctx.lineWidth = 2;
  ctx.strokeRect(80, 80, width - 160, height - 160);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  writeLine(ctx, BRAND.toUpperCase(), 170, `600 30px ${SANS}`, MUTED);
  writeLine(ctx, 'CERTIFICATE', 270, `bold 96px ${SERIF}`, INK);
  writeLine(ctx, 'OF TYPING SPEED', 340, `600 36px ${SANS}`, ACCENT);
  writeLine(ctx, 'This is to certify that', 470, `italic 36px ${SERIF}`, MUTED);

  fitFontSize(ctx, data.fullName, width - 400, 110, SERIF, 'bold');
  ctx.fillStyle = INK;
  ctx.fillText(data.fullName, width / 2, 610);
  ctx.fillRect(width / 2 - 450, 650, 900, 3);

  writeLine(ctx, 'typed at a speed of', 740, `italic 36px ${SERIF}`, MUTED);
  writeLine(ctx, `${data.wpm} WPM`, 870, `bold 120px ${SANS}`, ACCENT);
  writeLine(
    ctx,
    `with ${data.accuracy}% accuracy  ·  raw speed ${data.rawWpm} WPM`,
    950,
    `40px ${SANS}`,
    INK,
  );
  writeLine(ctx, data.mode, 1010, `32px ${SANS}`, MUTED);

  ctx.textAlign = 'left';
  ctx.font = `30px ${SANS}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(data.date, 150, 1110);

  ctx.textAlign = 'right';
  ctx.fillText(`${BRAND} Typing Speed Test  ·  ${SITE_URL}`, width - 150, 1110);
};
