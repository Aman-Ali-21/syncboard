import type { ErrorBody } from '@syncboard/protocol';
import type { FastifyError, FastifyInstance } from 'fastify';
import { ZodError } from 'zod';

/** An expected failure that is safe to describe to the client. */
export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const body = (code: string, message: string, fields?: string[]): ErrorBody => ({
  error: { code, message, ...(fields ? { fields } : {}) },
});

export function useErrorResponses(app: FastifyInstance): void {
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(body('not_found', 'Not found.')),
  );

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error instanceof ZodError) {
      const fields = [...new Set(error.issues.map((issue) => issue.path.join('.')))];
      return reply.code(400).send(body('invalid_input', 'Some fields are not valid.', fields));
    }
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send(body(error.code, error.message));
    }
    // Fastify's own client errors, such as malformed JSON or a body that is too large.
    if (error.statusCode !== undefined && error.statusCode < 500) {
      return reply
        .code(error.statusCode)
        .send(body('bad_request', 'The request could not be read.'));
    }
    request.log.error(error);
    return reply.code(500).send(body('internal', 'Something went wrong. Try again.'));
  });
}
