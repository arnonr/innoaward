import { t } from 'elysia';

export const registerSchema = t.Object({
  email: t.String({ format: 'email', minLength: 3, maxLength: 254 }),
  password: t.String({ minLength: 8, maxLength: 128 }),
  fullName: t.String({ minLength: 2, maxLength: 200 }),
  phone: t.Optional(t.String({ maxLength: 50 })),
  institution: t.Optional(t.String({ maxLength: 300 })),
  educationLevel: t.Optional(t.String({ maxLength: 100 })), // 'general_public' | 'higher_education' | 'below_higher' (or legacy 'higher_and_above' / ID)
});

export const loginSchema = t.Object({
  email: t.String({ minLength: 1, maxLength: 254 }),
  password: t.Optional(t.String({ maxLength: 128 })),
});

export const forgotPasswordSchema = t.Object({
  email: t.String({ format: 'email', minLength: 3, maxLength: 254 }),
});

export const resetPasswordSchema = t.Object({
  token: t.String({ minLength: 16, maxLength: 256 }),
  newPassword: t.String({ minLength: 8, maxLength: 128 }),
});

export const adminResetPasswordSchema = t.Object({
  email: t.String({ format: 'email', minLength: 3, maxLength: 254 }),
  newPassword: t.Optional(t.String({ minLength: 8, maxLength: 128 })),
});
