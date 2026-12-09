import 'dotenv/config';
import { parseEnv, type Env } from './env.js';

export const env: Env = parseEnv(process.env);

export const config = {
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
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
} as const;

export type AppConfig = typeof config;
