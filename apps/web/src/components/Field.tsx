import { useId, type ComponentProps, type ReactNode } from 'react';

export const inputStyle =
  'min-h-10 w-full rounded-md border border-stone-400 bg-white px-3 py-2 text-base dark:border-stone-600 dark:bg-stone-950';

interface FieldProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

function Labelled({
  label,
  hint,
  error,
  children,
}: FieldProps & { children: (id: string, describedBy: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children(id, `${id}-note`)}
      <p
        id={`${id}-note`}
        className={`text-sm ${error ? 'text-red-700 dark:text-red-300' : 'text-stone-600 dark:text-stone-400'}`}
      >
        {error ?? hint}
      </p>
    </div>
  );
}

export function TextField({ label, hint, error, ...input }: FieldProps & ComponentProps<'input'>) {
  return (
    <Labelled label={label} hint={hint} error={error}>
      {(id, describedBy) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={inputStyle}
          {...input}
        />
      )}
    </Labelled>
  );
}

export function TextArea({ label, hint, error, ...area }: FieldProps & ComponentProps<'textarea'>) {
  return (
    <Labelled label={label} hint={hint} error={error}>
      {(id, describedBy) => (
        <textarea id={id} aria-describedby={describedBy} className={inputStyle} {...area} />
      )}
    </Labelled>
  );
}

export function Select({ label, hint, error, ...select }: FieldProps & ComponentProps<'select'>) {
  return (
    <Labelled label={label} hint={hint} error={error}>
      {(id, describedBy) => (
        <select id={id} aria-describedby={describedBy} className={inputStyle} {...select} />
      )}
    </Labelled>
  );
}

/** Reads a text input from a submitted form. */
export function formValue(form: HTMLFormElement, name: string): string {
  const value = new FormData(form).get(name);
  return typeof value === 'string' ? value : '';
}
