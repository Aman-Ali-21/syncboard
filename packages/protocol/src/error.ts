import { z } from 'zod';

/** Body of every failed request. `fields` names the inputs that were not valid. */
export const errorSchema = z.strictObject({
  error: z.strictObject({
    code: z.string(),
    message: z.string(),
    fields: z.array(z.string()).optional(),
  }),
});

export type ErrorBody = z.infer<typeof errorSchema>;
