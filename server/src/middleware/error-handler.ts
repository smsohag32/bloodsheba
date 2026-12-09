import type { NextFunction, Request, Response } from 'express';
import {
  ForeignKeyConstraintError,
  UniqueConstraintError,
  ValidationError as SequelizeValidationError,
} from 'sequelize';
import { ZodError } from 'zod';
import { AppError, NotFoundError } from '../common/errors.js';
import { logger } from '../common/logger.js';
import { formatZodError } from './validate.js';

interface ErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; message: string }>;
    requestId?: string;
  };
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`, 'ROUTE_NOT_FOUND'));
}

function normalizeError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  if (err instanceof ZodError) {
    return new AppError(400, 'VALIDATION_ERROR', 'Validation failed', {
      details: formatZodError(err),
    });
  }

  if (err instanceof UniqueConstraintError) {
    const details = err.errors.map((item) => ({
      field: item.path ?? undefined,
      message: `${item.path ?? 'value'} is already in use`,
    }));
    return new AppError(409, 'DUPLICATE_ENTRY', 'A record with this value already exists', {
      details,
    });
  }

  if (err instanceof SequelizeValidationError) {
    const details = err.errors.map((item) => ({
      field: item.path ?? undefined,
      message: item.message,
    }));
    return new AppError(400, 'VALIDATION_ERROR', 'Validation failed', { details });
  }

  if (err instanceof ForeignKeyConstraintError) {
    return new AppError(400, 'INVALID_REFERENCE', 'Referenced record does not exist');
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    return new AppError(400, 'INVALID_JSON', 'Malformed JSON request body');
  }

  return new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred', {
    isOperational: false,
    cause: err,
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const normalized = normalizeError(err);

  if (!normalized.isOperational || normalized.statusCode >= 500) {
    logger.error('Unhandled request error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: normalized.statusCode,
      code: normalized.code,
      err: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : err,
    });
  } else {
    logger.warn('Operational request error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: normalized.statusCode,
      code: normalized.code,
    });
  }

  const body: ErrorEnvelope = {
    success: false,
    error: {
      code: normalized.code,
      message: normalized.message,
      ...(normalized.details && normalized.details.length > 0 ? { details: normalized.details } : {}),
      ...(req.requestId ? { requestId: req.requestId } : {}),
    },
  };

  res.status(normalized.statusCode).json(body);
}
