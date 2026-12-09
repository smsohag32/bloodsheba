import 'dotenv/config';
import { parseEnv, type Env } from './env.js';

export const env: Env = parseEnv(process.env);

const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  http: {
    host: env.HOST,
    port: env.PORT,
    appUrl: env.APP_URL,
    corsOrigins,
    trustProxy: env.TRUST_PROXY,
    swaggerEnabled: env.SWAGGER_ENABLED,
  },
  logging: {
    level: env.LOG_LEVEL,
  },
  database: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    // The test suite always runs against its own database.
    name: env.NODE_ENV === 'test' ? env.DB_TEST_NAME : env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    poolMax: env.DB_POOL_MAX,
    logging: env.DB_LOGGING,
  },
  auth: {
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTtlSeconds: env.JWT_ACCESS_TTL_SECONDS,
    refreshTtlDays: env.JWT_REFRESH_TTL_DAYS,
    bcryptRounds: env.BCRYPT_ROUNDS,
    cookieSecure: env.COOKIE_SECURE,
    cookieDomain: env.COOKIE_DOMAIN,
    refreshCookieName: 'bs_refresh_token',
  },
  otp: {
    ttlSeconds: env.OTP_TTL_SECONDS,
    maxAttempts: env.OTP_MAX_ATTEMPTS,
    resendCooldownSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
  },
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    authMax: env.AUTH_RATE_LIMIT_MAX,
  },
  redis: {
    url: env.REDIS_URL,
  },
  donationCooldownDays: {
    whole_blood: env.COOLDOWN_WHOLE_BLOOD_DAYS,
    packed_rbc: env.COOLDOWN_PACKED_RBC_DAYS,
    platelets: env.COOLDOWN_PLATELETS_DAYS,
    plasma: env.COOLDOWN_PLASMA_DAYS,
  },
  escalation: {
    tier1RadiusKm: env.ESCALATION_TIER1_RADIUS_KM,
    tier2DelayMinutes: env.ESCALATION_TIER2_DELAY_MINUTES,
    tier2RadiusKm: env.ESCALATION_TIER2_RADIUS_KM,
    tier3DelayMinutes: env.ESCALATION_TIER3_DELAY_MINUTES,
  },
} as const;

export type AppConfig = typeof config;
