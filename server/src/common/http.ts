import type { NextFunction, Request, RequestHandler, Response } from 'express';

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export function sendOk<T>(res: Response, data: T, meta?: Record<string, unknown>): Response {
  const payload: ApiSuccess<T> = meta ? { success: true, data, meta } : { success: true, data };
  return res.status(200).json(payload);
}

export function sendCreated<T>(res: Response, data: T, meta?: Record<string, unknown>): Response {
  const payload: ApiSuccess<T> = meta ? { success: true, data, meta } : { success: true, data };
  return res.status(201).json(payload);
}

export function sendNoContent(res: Response): Response {
  return res.status(204).send();
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch(next);
  };
}
