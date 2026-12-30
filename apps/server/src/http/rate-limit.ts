import { createHash } from 'node:crypto';
import type { Redis } from 'ioredis';
import { HttpError } from './errors.js';

export interface RateLimit {
  name: string;
  max: number;
  windowSeconds: number;
}

/** Counts an attempt and refuses it once the limit for this window is used up. */
export async function countAttempt(redis: Redis, limit: RateLimit, subject: string): Promise<void> {
  // Hashed, so emails and addresses are not readable in Redis.
  const key = `rate:${limit.name}:${createHash('sha256').update(subject).digest('hex')}`;
  let count: unknown;
  try {
    // Together, so a counter can never exist without an expiry.
    const results = await redis
      .multi()
      .set(key, 0, 'EX', limit.windowSeconds, 'NX')
      .incr(key)
      .exec();
    count = results?.[1]?.[1];
  } catch {
    count = undefined;
  }
  // Without a count there is no protection against guessing, so refuse instead of letting it pass.
  if (typeof count !== 'number') {
    throw new HttpError(503, 'unavailable', 'Please try again in a moment.');
  }
  if (count > limit.max) {
    throw new HttpError(429, 'too_many_attempts', 'Too many attempts. Try again later.');
  }
}
