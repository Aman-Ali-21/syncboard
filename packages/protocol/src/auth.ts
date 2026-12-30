import { z } from 'zod';
import { label } from './text.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const signUpSchema = z.strictObject({
  email,
  name: label(80),
  password: z.string().min(12).max(128),
});

export const signInSchema = z.strictObject({
  email,
  // Length rules belong to sign-up. Here a wrong length is just a wrong password.
  password: z.string().min(1).max(128),
});

export const userSchema = z.strictObject({ id: z.uuid(), email: z.string(), name: z.string() });

export type SignUp = z.infer<typeof signUpSchema>;
export type SignIn = z.infer<typeof signInSchema>;
export type User = z.infer<typeof userSchema>;
