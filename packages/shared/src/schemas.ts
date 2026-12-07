import { z } from 'zod';
import { PREDEFINED_RESPONSES, ABUSE_REASONS } from './incident';
import { ADMIN_ROLES } from './permissions';

export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z.string().min(10, 'Use at least 10 characters').max(200);
export const phone = z.string().trim().min(6).max(24);

export const signUpSchema = z.object({
  email: email.optional(),
  phone: phone.optional(),
  password,
  displayName: z.string().trim().min(1).max(80),
  locale: z.enum(['en', 'ar']).default('en'),
  acceptTerms: z.literal(true),
  smsConsent: z.boolean().default(false),
}).refine((v) => v.email || v.phone, { message: 'email or phone required', path: ['email'] });

export const signInSchema = z.object({ identifier: z.string().trim().min(3).max(254), password: z.string().min(1).max(200), totp: z.string().regex(/^\d{6}$/).optional() });
export const verifyContactSchema = z.object({ channel: z.enum(['email', 'phone']), code: z.string().regex(/^\d{6}$/) });
export const resendContactSchema = z.object({ channel: z.enum(['email', 'phone']) });

export const addVehicleSchema = z.object({
  jurisdiction: z.string().min(2).max(10),
  plate: z.string().min(1).max(40),
  region: z.string().max(10).optional(),
  nickname: z.string().trim().max(40).optional(),
  relationship: z.enum(['owner', 'leased', 'company', 'rental', 'family']).default('owner'),
});

export const startVerificationSchema = z.object({ method: z.enum(['registry', 'document', 'manual', 'authorized_driver']) });

export const reportSchema = z.object({
  jurisdiction: z.string().min(2).max(10),
  plate: z.string().min(1).max(40),
  region: z.string().max(10).optional(),
  category: z.string().min(2).max(20),
  message: z.string().trim().max(240).optional(),
  premises: z.string().max(60).optional(),
  locale: z.enum(['en', 'ar']).default('en'),
  captchaToken: z.string().max(2000).optional(),
});

export const respondSchema = z.object({
  action: z.enum(['acknowledge', 'coming', 'resolve', 'predefined']),
  etaMinutes: z.number().int().min(1).max(240).optional(),
  predefined: z.enum(PREDEFINED_RESPONSES).optional(),
});

export const messageSchema = z.object({ body: z.string().trim().min(1).max(500) });
export const abuseReportSchema = z.object({ reason: z.enum(ABUSE_REASONS), details: z.string().trim().max(1000).optional(), block: z.boolean().default(false) });

export const preferencesSchema = z.object({
  vehicleId: z.string().uuid().nullable().optional(),
  channels: z.object({ push: z.boolean(), email: z.boolean(), sms: z.boolean() }),
  quietStart: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  quietEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  emergencyEscalation: z.boolean().default(false),
  language: z.enum(['en', 'ar']).default('en'),
  timezone: z.string().max(60).optional(),
});

export const orgCreateSchema = z.object({ name: z.string().trim().min(2).max(80), type: z.enum(['compound', 'parking', 'mall', 'office', 'fleet', 'property_manager']) });
export const orgMemberSchema = z.object({ email, role: z.enum(['admin', 'operator', 'viewer']) });
export const orgVehicleSchema = addVehicleSchema.pick({ jurisdiction: true, plate: true, nickname: true });
export const orgPolicySchema = z.object({ allowedCategories: z.array(z.string()).min(1).max(6), dailyCapPerPlate: z.number().int().min(1).max(20), showMaskedPlates: z.boolean() });

export const reviewDecisionSchema = z.object({ action: z.enum(['start_review', 'approve', 'reject', 'request_info', 'note']), note: z.string().trim().max(1000).optional(), replaceExisting: z.boolean().optional() });
export const adminRoleSchema = z.object({ userId: z.string().uuid(), role: z.enum(ADMIN_ROLES).nullable() });
export const appealSchema = z.object({ kind: z.enum(['account', 'vehicle']), subjectId: z.string().uuid().optional(), message: z.string().trim().min(10).max(2000) });
export const pushEndpointSchema = z.object({ platform: z.enum(['ios', 'android', 'web']), token: z.string().min(8).max(500) });

export type ReportInput = z.infer<typeof reportSchema>;

export const forgotPasswordSchema = z.object({ identifier: z.string().trim().min(3).max(254) });
export const resetPasswordSchema = z.object({ identifier: z.string().trim().min(3).max(254), code: z.string().regex(/^\d{6}$/), newPassword: password });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password });
export const profileSchema = z.object({ displayName: z.string().trim().min(1).max(80).optional(), locale: z.enum(['en', 'ar']).optional(), timezone: z.string().max(60).optional() });
export const supportSchema = z.object({
  category: z.enum(['help', 'verification', 'abuse', 'privacy', 'country', 'other']),
  message: z.string().trim().min(10).max(2000),
  replyTo: z.string().trim().email().max(254).optional(),
  locale: z.enum(['en', 'ar']).default('en'),
});
