import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

describe('parseEnv', () => {
  it('applies defaults when only required values are given', () => {
    const env = parseEnv({ DB_USER: 'app' });
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      DB_HOST: '127.0.0.1',
      DB_PORT: 3306,
      DB_NAME: 'bloodsheba',
      DB_LOGGING: false,
    });
  });

  it('coerces numeric and boolean strings', () => {
    const env = parseEnv({ DB_USER: 'app', DB_PORT: '3307', DB_POOL_MAX: '5', DB_LOGGING: 'true' });
    expect(env.DB_PORT).toBe(3307);
    expect(env.DB_POOL_MAX).toBe(5);
    expect(env.DB_LOGGING).toBe(true);
  });

  it('fails fast with a readable message when required values are missing', () => {
    expect(() => parseEnv({})).toThrow(/DB_USER/);
  });

  it('rejects invalid values', () => {
    expect(() => parseEnv({ DB_USER: 'app', DB_PORT: 'abc' })).toThrow(/DB_PORT/);
    expect(() => parseEnv({ DB_USER: 'app', NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('refuses to let tests share the development database', () => {
    expect(() =>
      parseEnv({ DB_USER: 'app', NODE_ENV: 'test', DB_NAME: 'same', DB_TEST_NAME: 'same' }),
    ).toThrow(/DB_TEST_NAME/);
  });
});
