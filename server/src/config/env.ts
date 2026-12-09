import { z } from 'zod';

/**
 * Environment variables are validated once, at startup. A misconfigured
 * deployment fails fast with a readable message instead of failing later
 * on the first database query.
 */

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  DB_HOST: z.string().min(1).default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_NAME: z.string().min(1).default('bloodsheba'),
  DB_TEST_NAME: z.string().min(1).default('bloodsheba_test'),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().default(''),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  DB_LOGGING: booleanString.default(false),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  const env = result.data;
  if (env.NODE_ENV === 'test' && env.DB_TEST_NAME === env.DB_NAME) {
    throw new Error('DB_TEST_NAME must differ from DB_NAME so tests never touch development data.');
  }
  return env;
}
