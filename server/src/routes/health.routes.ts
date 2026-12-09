import { Router } from 'express';
import { asyncHandler, sendOk } from '../common/http.js';

export type ReadinessCheck = () => Promise<boolean>;

export function createHealthRouter(checkDatabase: ReadinessCheck): Router {
  const router = Router();

  router.get('/live', (_req, res) => {
    sendOk(res, {
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  router.get(
    '/ready',
    asyncHandler(async (_req, res) => {
      let dbOk = false;
      try {
        dbOk = await checkDatabase();
      } catch {
        dbOk = false;
      }

      const payload = {
        status: dbOk ? 'ready' : 'degraded',
        checks: {
          database: dbOk ? 'up' : 'down',
        },
        timestamp: new Date().toISOString(),
      };

      if (!dbOk) {
        return res.status(503).json({ success: false, data: payload });
      }
      return sendOk(res, payload);
    }),
  );

  return router;
}
