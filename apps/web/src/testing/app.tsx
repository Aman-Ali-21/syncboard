import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { routes } from '../routes';

export const ANN = {
  id: '0198a000-0000-7000-8000-00000000000a',
  email: 'ann@example.com',
  name: 'Ann',
};

export const failure = (status: number, code: string, message: string, fields?: string[]) =>
  Response.json({ error: { code, message, ...(fields ? { fields } : {}) } }, { status });
export const signedOut = () => failure(401, 'signed_out', 'Sign in to continue.');
export const noContent = () => new Response(null, { status: 204 });

type Handler = (body: unknown) => Response | Promise<Response>;

/**
 * Shows the whole app at an address, with a stand-in for the server.
 * A request without a handler fails the test.
 */
export function openApp(address: string, handlers: Record<string, Handler>) {
  const server = new Map(Object.entries(handlers));
  const requests: { route: string; body: unknown }[] = [];

  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    const route = `${init.method ?? 'GET'} ${path}`;
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    requests.push({ route, body });
    const handler = server.get(route);
    if (!handler) throw new Error(`No handler for ${route}`);
    return handler(body);
  });

  const router = createMemoryRouter(routes, { initialEntries: [address] });
  render(<RouterProvider router={router} />);
  return {
    user: userEvent.setup(),
    router,
    server,
    bodiesOf: (route: string) =>
      requests.filter((request) => request.route === route).map((request) => request.body),
  };
}

export function closeApp() {
  cleanup();
  vi.unstubAllGlobals();
}
