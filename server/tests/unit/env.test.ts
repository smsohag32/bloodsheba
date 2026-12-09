import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

describe('parseEnv', () => {
  it('applies defaults when only required values are given', () => {
    const env = parseEnv({ DB_USER: 'app' });
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4000,
      DB_HOST: '127.0.0.1',
      DB_PORT: 3306,
      DB_NAME: 'bloodsheba',
      DB_LOGGING: false,
      SWAGGER_ENABLED: true,
      COOKIE_SECURE: false,
    });
  });

  it('coerces numeric and boolean strings', () => {
    const env = parseEnv({
      DB_USER: 'app',
      PORT: '5000',
      DB_PORT: '3307',
      DB_POOL_MAX: '5',
      DB_LOGGING: 'true',
      TRUST_PROXY: '1',
    });
    expect(env.PORT).toBe(5000);
    expect(env.DB_PORT).toBe(3307);
    expect(env.DB_POOL_MAX).toBe(5);
    expect(env.DB_LOGGING).toBe(true);
    expect(env.TRUST_PROXY).toBe(true);
  });

  it('fails fast with a readable message when required values are missing', () => {
    expect(() => parseEnv({})).toThrow(/DB_USER/);
  });

  it('rejects invalid values', () => {
    expect(() => parseEnv({ DB_USER: 'app', DB_PORT: 'abc' })).toThrow(/DB_PORT/);
    expect(() => parseEnv({ DB_USER: 'app', NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
    expect(() => parseEnv({ DB_USER: 'app', JWT_ACCESS_SECRET: 'too-short' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('refuses to let tests share the development database', () => {
    expect(() =>
      parseEnv({ DB_USER: 'app', NODE_ENV: 'test', DB_NAME: 'same', DB_TEST_NAME: 'same' }),
    ).toThrow(/DB_TEST_NAME/);
  });

  it('requires distinct strong JWT secrets in production', () => {
    expect(() => parseEnv({ DB_USER: 'app', NODE_ENV: 'production' })).toThrow(/JWT_ACCESS_SECRET/);

    const sameSecret = 'a'.repeat(40);
    expect(() =>
      parseEnv({
        DB_USER: 'app',
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: sameSecret,
        JWT_REFRESH_SECRET: sameSecret,
      }),
    ).toThrow(/distinct/);

    const prodEnv = parseEnv({
      DB_USER: 'app',
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 'a'.repeat(40),
      JWT_REFRESH_SECRET: 'b'.repeat(40),
    });
    expect(prodEnv.COOKIE_SECURE).toBe(true);
    expect(prodEnv.SWAGGER_ENABLED).toBe(false);
  });
});
