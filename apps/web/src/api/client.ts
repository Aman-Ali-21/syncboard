import { errorSchema } from '@syncboard/protocol';
import type { z } from 'zod';

/** A failed request, with a message that can be shown as it is. */
export class ApiError extends Error {
  readonly code: string;
  readonly fields: readonly string[];

  constructor(code: string, message: string, fields: readonly string[] = []) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

let signedOutListener: () => void = () => undefined;

/** Called when the server says the session is over. */
export function onSignedOut(listener: () => void): () => void {
  signedOutListener = listener;
  return () => {
    signedOutListener = () => undefined;
  };
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const { error } = errorSchema.parse(await response.json());
    return new ApiError(error.code, error.message, error.fields);
  } catch {
    return new ApiError('unavailable', 'SyncBoard is not available right now. Try again soon.');
  }
}

/** Sends a request whose answer has no body. */
export async function send(method: Method, path: string, body?: object): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      ...(body
        ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }
        : {}),
    });
  } catch {
    throw new ApiError(
      'offline',
      'Could not reach SyncBoard. Check your connection and try again.',
    );
  }
  if (response.ok) return response;
  const error = await toApiError(response);
  if (error.code === 'signed_out') signedOutListener();
  throw error;
}

/** Sends a request and checks that the answer has the expected shape. */
export async function request<Schema extends z.ZodType>(
  schema: Schema,
  method: Method,
  path: string,
  body?: object,
): Promise<z.infer<Schema>> {
  const response = await send(method, path, body);
  return schema.parse(await response.json());
}

export const messageOf = (error: unknown): string =>
  error instanceof ApiError ? error.message : 'Something went wrong. Reload the page.';
