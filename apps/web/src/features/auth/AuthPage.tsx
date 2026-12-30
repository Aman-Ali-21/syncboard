import { userSchema } from '@syncboard/protocol';
import type { SubmitEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { request } from '../../api/client';
import { Button } from '../../components/Button';
import { formValue, TextField } from '../../components/Field';
import { Notice } from '../../components/Notice';
import { Page } from '../../components/Page';
import { useSubmit } from '../../components/useSubmit';
import { useSession } from './session';

/** The page to return to. It comes from our own redirect, never from the address bar. */
function nextPage(state: unknown): string {
  return typeof state === 'object' && state && 'next' in state && typeof state.next === 'string'
    ? state.next
    : '/';
}

export function AuthPage({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const { state, signedIn } = useSession();
  const location = useLocation();
  const { busy, error, submit } = useSubmit();
  const isNew = mode === 'sign-up';

  if (state.kind === 'signed-in') return <Navigate to={nextPage(location.state)} replace />;

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = {
      email: formValue(form, 'email'),
      password: formValue(form, 'password'),
      ...(isNew ? { name: formValue(form, 'name') } : {}),
    };
    void submit(async () => {
      signedIn(await request(userSchema, 'POST', `/auth/${mode}`, body));
    });
  };

  const errorFor = (field: string, message: string) =>
    error?.fields.includes(field) ? message : undefined;

  return (
    <Page title={isNew ? 'Create your account' : 'Sign in'}>
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <Notice>{error.message}</Notice>}
        {isNew && (
          <TextField
            label="Name"
            name="name"
            autoComplete="name"
            required
            maxLength={80}
            hint="Other people on your boards see this."
            error={errorFor('name', 'Enter your name.')}
          />
        )}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          error={errorFor('email', 'Enter a complete email address.')}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          required
          minLength={isNew ? 12 : undefined}
          maxLength={128}
          hint={isNew ? 'At least 12 characters. Keep it safe: it cannot be reset yet.' : undefined}
          error={errorFor('password', 'Use 12 to 128 characters.')}
        />
        <Button type="submit" variant="primary" disabled={busy} className="w-full">
          {isNew ? 'Create account' : 'Sign in'}
        </Button>
      </form>
      <p className="mt-6 text-sm">
        {isNew ? 'Already have an account?' : 'New to SyncBoard?'}{' '}
        <Link
          to={isNew ? '/sign-in' : '/sign-up'}
          state={location.state as unknown}
          className="font-medium underline underline-offset-4"
        >
          {isNew ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </Page>
  );
}
