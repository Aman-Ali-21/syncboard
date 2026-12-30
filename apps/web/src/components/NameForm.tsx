import type { SubmitEvent } from 'react';
import { Button } from './Button';
import { formValue, TextField } from './Field';

interface NameFormProps {
  label: string;
  initial?: string;
  submitLabel: string;
  maxLength: number;
  busy: boolean;
  autoFocus?: boolean;
  onSubmit: (name: string) => Promise<void>;
}

/** One required line of text and a button. Clears itself when it is used to add things. */
export function NameForm({
  label,
  initial,
  submitLabel,
  maxLength,
  busy,
  autoFocus,
  onSubmit,
}: NameFormProps) {
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSubmit(formValue(event.currentTarget, 'name'));
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <TextField
        label={label}
        name="name"
        defaultValue={initial}
        required
        maxLength={maxLength}
        autoFocus={autoFocus}
      />
      <Button type="submit" variant="primary" disabled={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
