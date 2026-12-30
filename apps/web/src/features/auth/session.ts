import type { User } from '@syncboard/protocol';
import { createContext, useContext } from 'react';

export type SessionState =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  /** `byChoice` is false when the session ended by itself, so the page can be reopened later. */
  | { kind: 'signed-out'; byChoice: boolean }
  | { kind: 'signed-in'; user: User };

export interface Session {
  state: SessionState;
  signedIn: (user: User) => void;
  signOut: () => Promise<void>;
  retry: () => void;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs a SessionProvider');
  return session;
}
