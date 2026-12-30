import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { request } from '../../api/client';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { Page } from '../../components/Page';
import { useSubmit } from '../../components/useSubmit';
import { useUser } from '../auth/RequireUser';

/** Joining takes a click, so opening the link by accident does not use it up. */
export function InvitePage() {
  const user = useUser();
  const navigate = useNavigate();
  const token = useLocation().hash.slice(1);
  const { busy, error, submit } = useSubmit();

  if (!token) {
    return (
      <Page title="This invite link is incomplete">
        <p>Ask the board owner to send it again.</p>
      </Page>
    );
  }

  const joinBoard = () =>
    submit(async () => {
      const answer = z.strictObject({ boardId: z.uuid() });
      const { boardId } = await request(answer, 'POST', '/invites/accept', { token });
      await navigate(`/b/${boardId}`, { replace: true });
    });

  return (
    <Page title="Join a board">
      <div className="space-y-4">
        {error && <Notice>{error.message}</Notice>}
        <p>You were invited to a SyncBoard board. You will join as {user.name}.</p>
        <Button variant="primary" disabled={busy} onClick={() => void joinBoard()}>
          Join board
        </Button>
      </div>
    </Page>
  );
}
