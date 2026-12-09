import { z } from 'zod';

/**
 * Environment variables are validated once at startup so misconfigured
 * deployments fail fast with a clear error message.
 */

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const DEV_ACCESS_SECRET = 'dev-only-access-secret-change-in-production-32chars';
const DEV_REFRESH_SECRET = 'dev-only-refresh-secret-change-in-production-32chars';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().min(1).default('0.0.0.0'),
  APP_URL: z.string().url().default('http://localhost:4000'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  TRUST_PROXY: booleanString.default(false),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'debug']).default('info'),
  SWAGGER_ENABLED: booleanString.optional(),

  DB_HOST: z.string().min(1).default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_NAME: z.string().min(1).default('bloodsheba'),
  DB_TEST_NAME: z.string().min(1).default('bloodsheba_test'),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().default(''),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  DB_LOGGING: booleanString.default(false),

  JWT_ACCESS_SECRET: z.string().min(32).optional(),
  JWT_REFRESH_SECRET: z.string().min(32).optional(),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(86400).default(900),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  BCRYPT_ROUNDS: z.coerce.number().int().min(8).max(14).default(12),

  COOKIE_SECURE: booleanString.optional(),
  COOKIE_DOMAIN: z.string().min(1).optional(),

  OTP_TTL_SECONDS: z.coerce.number().int().min(60).max(1800).default(300),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(10).max(600).default(60),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(5).default(20),

  REDIS_URL: z.string().min(1).optional(),

  COOLDOWN_WHOLE_BLOOD_DAYS: z.coerce.number().int().min(1).max(365).default(90),
  COOLDOWN_PACKED_RBC_DAYS: z.coerce.number().int().min(1).max(365).default(90),
  COOLDOWN_PLATELETS_DAYS: z.coerce.number().int().min(1).max(365).default(14),
  COOLDOWN_PLASMA_DAYS: z.coerce.number().int().min(1).max(365).default(28),

  ESCALATION_TIER1_RADIUS_KM: z.coerce.number().positive().max(100).default(5),
  ESCALATION_TIER2_DELAY_MINUTES: z.coerce.number().int().min(1).max(240).default(15),
  ESCALATION_TIER2_RADIUS_KM: z.coerce.number().positive().max(150).default(15),
  ESCALATION_TIER3_DELAY_MINUTES: z.coerce.number().int().min(2).max(360).default(30),
});

export type RawEnv = z.infer<typeof envSchema>;

export interface Env extends Omit<RawEnv, 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET' | 'SWAGGER_ENABLED' | 'COOKIE_SECURE'> {
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  SWAGGER_ENABLED: boolean;
  COOKIE_SECURE: boolean;
}

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  const raw = result.data;

  if (raw.NODE_ENV === 'test' && raw.DB_TEST_NAME === raw.DB_NAME) {
    throw new Error('DB_TEST_NAME must differ from DB_NAME so tests never touch development data.');
  }

  if (raw.NODE_ENV === 'production') {
    if (!raw.JWT_ACCESS_SECRET || !raw.JWT_REFRESH_SECRET) {
      throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required in production.');
    }
    if (raw.JWT_ACCESS_SECRET === raw.JWT_REFRESH_SECRET) {
      throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct.');
    }
  }

  return {
    ...raw,
    JWT_ACCESS_SECRET: raw.JWT_ACCESS_SECRET ?? DEV_ACCESS_SECRET,
    JWT_REFRESH_SECRET: raw.JWT_REFRESH_SECRET ?? DEV_REFRESH_SECRET,
    SWAGGER_ENABLED: raw.SWAGGER_ENABLED ?? raw.NODE_ENV !== 'production',
    COOKIE_SECURE: raw.COOKIE_SECURE ?? raw.NODE_ENV === 'production',
  };
}
