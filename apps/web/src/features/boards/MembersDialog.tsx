import { inviteSchema, memberSchema, roleSchema, type BoardSummary } from '@syncboard/protocol';
import type { Member } from '@syncboard/protocol';
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { messageOf, request, send } from '../../api/client';
import { Button } from '../../components/Button';
import { ConfirmButton } from '../../components/ConfirmButton';
import { Dialog } from '../../components/Dialog';
import { formValue, Select, TextField } from '../../components/Field';
import { Notice } from '../../components/Notice';
import { useSubmit } from '../../components/useSubmit';
import { useUser } from '../auth/RequireUser';
import { ROLE_NAMES } from './roles';

function InviteForm({ boardId }: { boardId: string }) {
  const { busy, error, submit } = useSubmit();
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);

  const create = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const role = formValue(event.currentTarget, 'role');
    void submit(async () => {
      const invite = await request(inviteSchema, 'POST', `/boards/${boardId}/invites`, { role });
      // After "#", so the browser never sends the token to a server as part of an address.
      setLink(`${window.location.origin}/invite#${invite.token}`);
      setCopied(false);
    });
  };

  return (
    <form
      onSubmit={create}
      className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-700"
    >
      <h3 className="font-semibold">Invite someone</h3>
      {error && <Notice>{error.message}</Notice>}
      <Select label="They can join as" name="role" defaultValue="editor">
        <option value="editor">Editor: can change lists and cards</option>
        <option value="viewer">Viewer: can only look</option>
      </Select>
      <Button type="submit" variant="primary" disabled={busy}>
        Create invite link
      </Button>
      {link && (
        <div className="space-y-2">
          <TextField
            label="Invite link"
            value={link}
            readOnly
            hint="Works once, for 7 days. Send it only to the person you are inviting."
            onFocus={(event) => {
              event.target.select();
            }}
          />
          <Button
            onClick={() =>
              void navigator.clipboard.writeText(link).then(
                () => {
                  setCopied(true);
                },
                () => {
                  // The link stays visible, so it can still be copied by hand.
                  setCopied(false);
                },
              )
            }
          >
            Copy link
          </Button>{' '}
          <span role="status" className="text-sm">
            {copied && 'Copied.'}
          </span>
        </div>
      )}
    </form>
  );
}

interface MembersDialogProps {
  board: BoardSummary;
  onClose: () => void;
  /** Called after your own role changes, because the board page depends on it. */
  onOwnRoleChange: () => Promise<void>;
}

export function MembersDialog({ board, onClose, onOwnRoleChange }: MembersDialogProps) {
  const user = useUser();
  const navigate = useNavigate();
  const { busy, error, submit } = useSubmit();
  const [members, setMembers] = useState<Member[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const isOwner = board.role === 'owner';
  const path = `/boards/${board.id}/members`;

  const load = useCallback(async () => {
    try {
      setMembers(await request(z.array(memberSchema), 'GET', path));
      setLoadError(null);
    } catch (cause) {
      setLoadError(messageOf(cause));
    }
  }, [path]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const changeRole = (member: Member, value: string) =>
    submit(async () => {
      try {
        await send('PATCH', `${path}/${member.userId}`, { role: roleSchema.parse(value) });
      } finally {
        await load();
      }
      if (member.userId === user.id) await onOwnRoleChange();
    });

  const remove = (member: Member) =>
    submit(async () => {
      await send('DELETE', `${path}/${member.userId}`);
      if (member.userId === user.id) await navigate('/');
      else await load();
    });

  return (
    <Dialog title="Members" onClose={onClose}>
      <div className="space-y-4">
        {(error ?? loadError) && <Notice>{error?.message ?? loadError}</Notice>}
        <ul className="divide-y divide-stone-200 dark:divide-stone-700">
          {members.map((member) => {
            const isYou = member.userId === user.id;
            return (
              <li key={member.userId} className="space-y-2 py-3 first:pt-0">
                <div className="flex justify-between gap-4">
                  <span className="min-w-0 font-medium break-words">
                    {member.name}
                    {isYou && ' (you)'}
                  </span>
                  {!isOwner && <span>{ROLE_NAMES[member.role]}</span>}
                </div>
                {isOwner && (
                  <Select
                    label={`Role of ${member.name}`}
                    value={member.role}
                    disabled={busy}
                    onChange={(event) => void changeRole(member, event.target.value)}
                  >
                    {roleSchema.options.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_NAMES[role]}
                      </option>
                    ))}
                  </Select>
                )}
                {(isOwner || isYou) && (
                  <ConfirmButton
                    label={isYou ? 'Leave board' : `Remove ${member.name}`}
                    question={
                      isYou
                        ? 'Leave this board? You need a new invite to come back.'
                        : `Remove ${member.name} from this board?`
                    }
                    confirmLabel={isYou ? 'Leave board' : 'Remove'}
                    disabled={busy}
                    onConfirm={() => void remove(member)}
                  />
                )}
              </li>
            );
          })}
        </ul>
        {isOwner && <InviteForm boardId={board.id} />}
      </div>
    </Dialog>
  );
}
