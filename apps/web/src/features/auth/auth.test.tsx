import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ANN, closeApp, failure, noContent, openApp, signedOut } from '../../testing/app';

afterEach(closeApp);

const signIn = async (user: ReturnType<typeof openApp>['user']) => {
  await user.type(await screen.findByLabelText('Email'), ANN.email);
  await user.type(screen.getByLabelText('Password'), 'correct horse');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
};

describe('signing in', () => {
  it('asks visitors to sign in, then returns to the page they wanted', async () => {
    const { user, router } = openApp('/invite#secret-token', {
      'GET /auth/me': signedOut,
      'POST /auth/sign-in': () => Response.json(ANN),
    });
    await signIn(user);
    expect(await screen.findByRole('heading', { name: 'Join a board' })).toBeTruthy();
    expect(router.state.location.hash).toBe('#secret-token');
  });

  it('keeps that page when a visitor creates an account instead', async () => {
    const { user } = openApp('/invite#secret-token', {
      'GET /auth/me': signedOut,
      'POST /auth/sign-up': () => Response.json(ANN, { status: 201 }),
    });
    await user.click(await screen.findByRole('link', { name: 'Create an account' }));
    await user.type(screen.getByLabelText('Name'), 'Ann');
    await user.type(screen.getByLabelText('Email'), ANN.email);
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Join a board' })).toBeTruthy();
  });

  it('shows why signing in failed and lets you try again', async () => {
    const { user } = openApp('/sign-in', {
      'GET /auth/me': signedOut,
      'POST /auth/sign-in': () =>
        failure(401, 'wrong_credentials', 'The email or password is wrong.'),
    });
    await signIn(user);
    expect((await screen.findByRole('alert')).textContent).toBe('The email or password is wrong.');
    expect(screen.getByRole('button', { name: 'Sign in' })).toHaveProperty('disabled', false);
  });

  it('marks the field the server refused', async () => {
    const { user } = openApp('/sign-in', {
      'GET /auth/me': signedOut,
      'POST /auth/sign-in': () =>
        failure(400, 'invalid_input', 'Some fields are not valid.', ['email']),
    });
    await signIn(user);
    await screen.findByText('Enter a complete email address.');
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
  });
});

describe('session', () => {
  it('offers a retry when the server does not answer', async () => {
    const { user, server } = openApp('/', {
      'GET /auth/me': () => new Response('', { status: 502 }),
      'GET /boards': () => Response.json([]),
    });
    await screen.findByRole('heading', { name: 'SyncBoard is not available' });
    server.set('GET /auth/me', () => Response.json(ANN));
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Your boards' })).toBeTruthy();
  });

  it('asks to sign in again when the session ends', async () => {
    openApp('/', { 'GET /auth/me': () => Response.json(ANN), 'GET /boards': signedOut });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  });

  it('does not send the next person to the page you signed out from', async () => {
    const { user, router } = openApp('/', {
      'GET /auth/me': () => Response.json(ANN),
      'GET /boards': () => Response.json([]),
      'POST /auth/sign-out': noContent,
    });
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(router.state.location.state).toBe(null);
  });
});
