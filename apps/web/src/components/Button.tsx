import type { ComponentProps } from 'react';

const VARIANTS = {
  primary:
    'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-300 dark:text-stone-950 dark:hover:bg-teal-200',
  secondary:
    'border border-stone-300 bg-white hover:bg-stone-100 dark:border-stone-600 dark:bg-stone-900 dark:hover:bg-stone-800',
  quiet: 'hover:bg-stone-200 dark:hover:bg-stone-800',
  danger: 'bg-red-700 text-white hover:bg-red-800 dark:bg-red-300 dark:text-stone-950',
} as const;

export const buttonStyle = (variant: keyof typeof VARIANTS) =>
  `inline-flex min-h-10 cursor-pointer items-center justify-center rounded-md px-3 text-sm font-medium disabled:cursor-default disabled:opacity-60 ${VARIANTS[variant]}`;

interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof VARIANTS;
}

export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  return <button type="button" className={`${buttonStyle(variant)} ${className}`} {...props} />;
}
