/**
 * Position keys are base-62 fractions written without the leading "0.", so there is always room
 * for a new key between two others. They compare as plain strings and never end in "0".
 */
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const LAST = 'z';
const FIRST_KEY = 'V';

const isPositionKey = (key: string) => /^[0-9A-Za-z]*[1-9A-Za-z]$/.test(key);

const digitAt = (key: string, index: number) =>
  index < key.length ? DIGITS.indexOf(key.charAt(index)) : 0;

/** Steps the last useful digit up, so repeated appends add a character only every 61 keys. */
function keyAfter(key: string): string {
  if (key === '') return FIRST_KEY;
  const index = [...key].findIndex((digit) => digit !== LAST);
  if (index === -1) return `${key}1`;
  return key.slice(0, index) + DIGITS.charAt(digitAt(key, index) + 1);
}

function keyBefore(key: string): string {
  const index = [...key].findIndex((digit) => digit !== '0');
  const digit = digitAt(key, index);
  return key.slice(0, index) + (digit > 1 ? DIGITS.charAt(digit - 1) : `0${LAST}`);
}

/** Returns a key that sorts strictly between two others. `null` means the start or the end. */
export function keyBetween(lower: string | null, upper: string | null): string {
  if ((lower !== null && !isPositionKey(lower)) || (upper !== null && !isPositionKey(upper))) {
    throw new RangeError('Invalid position key');
  }
  if (upper === null) return keyAfter(lower ?? '');
  if (lower === null) return keyBefore(upper);
  if (lower >= upper) throw new RangeError('Position keys are out of order');

  let index = 0;
  while (digitAt(lower, index) === digitAt(upper, index)) index += 1;
  const low = digitAt(lower, index);
  const high = digitAt(upper, index);
  const prefix = upper.slice(0, index);
  if (high - low > 1) return prefix + DIGITS.charAt(Math.floor((low + high) / 2));
  // Neighbouring digits: keep the lower one and continue after the rest of the lower key.
  return prefix + DIGITS.charAt(low) + keyAfter(lower.slice(index + 1));
}

export interface Positioned {
  id: string;
  position: string;
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Sorts by position, then by id, so equal positions have the same order on every client. */
export const comparePositioned = (a: Positioned, b: Positioned) =>
  compare(a.position, b.position) || compare(a.id, b.id);

/**
 * Returns a position for placing an item at `index` among sorted siblings (without the item).
 * Two people can create equal positions. Nothing fits between those, so the item goes after them.
 */
export function positionAt(siblings: readonly Positioned[], index: number): string {
  const lower = siblings[index - 1]?.position ?? null;
  const upper = siblings.slice(index).find((item) => lower === null || item.position > lower);
  return keyBetween(lower, upper?.position ?? null);
}
