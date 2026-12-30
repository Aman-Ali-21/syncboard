import { userSchema } from '@syncboard/protocol';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, onSignedOut, request, send } from '../../api/client';
import { SessionContext, type Session, type SessionState } from './session';

async function loadSession(): Promise<SessionState> {
  try {
    return { kind: 'signed-in', user: await request(userSchema, 'GET', '/auth/me') };
  } catch (error) {
    return error instanceof ApiError && error.code === 'signed_out'
      ? { kind: 'signed-out', byChoice: false }
      : { kind: 'unavailable' };
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    void loadSession().then((next) => {
      if (active) setState(next);
    });
    const stopListening = onSignedOut(() => {
      setState({ kind: 'signed-out', byChoice: false });
    });
    return () => {
      active = false;
      stopListening();
    };
  }, []);

  const session = useMemo<Session>(
    () => ({
      state,
      signedIn: (user) => {
        setState({ kind: 'signed-in', user });
      },
      signOut: async () => {
        await send('POST', '/auth/sign-out');
        setState({ kind: 'signed-out', byChoice: true });
      },
      retry: () => {
        setState({ kind: 'loading' });
        void loadSession().then(setState);
      },
    }),
    [state],
  );

  return <SessionContext value={session}>{children}</SessionContext>;
}
