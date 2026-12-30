import { z } from 'zod';

/** Text people type. Postgres cannot store the null character, so it is refused here. */
export const text = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => !value.includes('\0'));

/** One line that must not be blank, such as a name or a title. */
export const label = (max: number) => z.string().trim().min(1).pipe(text(max));
