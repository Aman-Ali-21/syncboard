import { z } from 'zod';

const dependencyStatus = z.enum(['up', 'down']);

/** Body of GET /health/ready, sent with status 200 or 503. */
export const readinessSchema = z.strictObject({
  status: z.enum(['ok', 'unavailable']),
  checks: z.strictObject({ postgres: dependencyStatus, redis: dependencyStatus }),
});

export type Readiness = z.infer<typeof readinessSchema>;
