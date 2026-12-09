import rateLimit, { type RateLimitRequestHandler } from 'express-rate-limit';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
}

export function createRateLimiter(options: RateLimitOptions): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: options.message ?? 'Too many requests, please try again later',
          ...(req.requestId ? { requestId: req.requestId } : {}),
        },
      });
    },
  });
}
