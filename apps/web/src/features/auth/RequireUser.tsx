import type { User } from '@syncboard/protocol';
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router';
import { Button } from '../../components/Button';
import { Loading, Page } from '../../components/Page';
import { useSession } from './session';

/** Shows its child pages only to signed-in users. Others sign in first and then come back. */
export function RequireUser() {
  const { state, retry } = useSession();
  const { pathname, hash } = useLocation();

  switch (state.kind) {
    case 'loading':
      return <Loading />;
    case 'unavailable':
      return (
        <Page title="SyncBoard is not available">
          <p className="mb-4">The server did not answer. Your boards are safe.</p>
          <Button onClick={retry}>Try again</Button>
        </Page>
      );
    case 'signed-out':
      return (
        <Navigate
          to="/sign-in"
          replace
          state={state.byChoice ? null : { next: `${pathname}${hash}` }}
        />
      );
    case 'signed-in':
      return <Outlet context={state.user} />;
  }
}

export const useUser = () => useOutletContext<User>();
