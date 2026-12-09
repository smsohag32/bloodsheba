import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

describe('Express app bootstrap & health endpoints', () => {
  it('returns 200 on /health/live with request id and security headers', async () => {
    const app = createApp();
    const res = await request(app).get('/health/live');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('returns 200 on /health/ready when database check succeeds', async () => {
    const app = createApp({ checkDatabase: async () => true });
    const res = await request(app).get('/health/ready');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: 'ready',
      checks: { database: 'up' },
    });
  });

  it('returns 503 on /health/ready when database check fails', async () => {
    const app = createApp({
      checkDatabase: async () => {
        throw new Error('connection refused');
      },
    });
    const res = await request(app).get('/health/ready');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toMatchObject({
      status: 'degraded',
      checks: { database: 'down' },
    });
  });

  it('returns version info on /api/v1 and structured 404 for unknown routes', async () => {
    const app = createApp();

    const v1 = await request(app).get('/api/v1');
    expect(v1.status).toBe(200);
    expect(v1.body.data).toEqual({ service: 'bloodsheba-api', version: 'v1' });

    const missing = await request(app).get('/api/v1/does-not-exist');
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
      },
    });
  });
});
