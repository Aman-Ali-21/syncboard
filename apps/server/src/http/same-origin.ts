import type { FastifyInstance } from 'fastify';
import { HttpError } from './errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection. Browsers always send Origin with requests that change data, and other sites
 * cannot fake it. SameSite cookies are the second layer.
 */
export function requireSameOrigin(app: FastifyInstance, origin: string): void {
  app.addHook('onRequest', (request, _reply, done) => {
    if (SAFE_METHODS.has(request.method) || request.headers.origin === origin) {
      done();
      return;
    }
    done(new HttpError(403, 'wrong_origin', 'This request came from another site.'));
  });
}
