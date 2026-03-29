import * as z from 'zod';

export const signUpSchema = z
  .object({
    email: z.email('Invalid email address.'),
    username: z.string().min(4, 'Username is required'),
    password: z.string().min(6, 'Password must be at least 6 characters long'),
    passwordConfirm: z.string().min(6, 'Password confirm must be at least 6 characters long'),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: "Passwords don't match",
    path: ['passwordConfirm'],
  });

export type ZodSignUp = z.infer<typeof signUpSchema>;

export const loginSchema = z
  .object({
    email: z.email('Invalid email address.').optional(),
    username: z.string().min(4, 'Username is required').optional(),
    password: z.string().min(6, 'Password is required'),
  })
  .refine(
    (data) => {
      return (data.email && !data.username) || (!data.email && data.username);
    },
    {
      message: 'You must provide either an email or a username, but not both.',
      path: ['username'],
    },
  );

export type ZodLogin = z.infer<typeof loginSchema>;

export const resendActivationSchema = z.object({
  email: z.email('Invalid email address.'),
});

export type ZodResendActivation = z.infer<typeof resendActivationSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(6, 'Current password is required.'),
    newPassword: z
      .string()
      .min(6, 'New password must be at least 6 characters long.')
      .refine((value) => value.trim().length > 0, {
        message: 'New password cannot be empty or just spaces.',
      }),
    newPasswordConfirm: z.string().min(6, 'New password confirm is required.'),
  })
  .refine((data) => data.newPassword === data.newPasswordConfirm, {
    message: "New passwords don't match.",
    path: ['newPasswordConfirm'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password cannot be the same as the current password.',
    path: ['newPassword'],
  });

export type ZodChangePassword = z.infer<typeof changePasswordSchema>;
