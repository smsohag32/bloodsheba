import { z } from 'zod';
import { normalizePhone } from '../../common/phone.js';
import { LANGUAGES, OTP_CHANNELS, OTP_PURPOSES } from '../../shared/domain.js';

const phoneSchema = z
  .string()
  .trim()
  .min(8, 'Phone number is required')
  .transform((val, ctx) => {
    const normalized = normalizePhone(val);
    if (!normalized) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter a valid Bangladesh or E.164 phone number',
      });
      return z.NEVER;
    }
    return normalized;
  });

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
    message: 'Password must include at least one letter and one number',
  });

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: phoneSchema,
  email: z.string().trim().toLowerCase().email('Invalid email address').max(191).optional(),
  password: passwordSchema,
  preferredLanguage: z.enum(LANGUAGES).default('en'),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Phone number or email is required').max(191),
  password: z.string().min(1, 'Password is required').max(128),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: passwordSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ['newPassword'],
    message: 'New password must differ from the current password',
  });

export const requestOtpSchema = z.object({
  target: z.string().trim().min(5, 'Phone or email target is required').max(191),
  channel: z.enum(OTP_CHANNELS).default('sms'),
  purpose: z.enum(OTP_PURPOSES),
});

export const verifyOtpSchema = z.object({
  target: z.string().trim().min(5).max(191),
  purpose: z.enum(OTP_PURPOSES),
  code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

export const resetPasswordSchema = z.object({
  target: z.string().trim().min(5).max(191),
  code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
  newPassword: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
