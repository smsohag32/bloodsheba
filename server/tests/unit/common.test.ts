import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { BadRequestError, ConflictError } from '../../src/common/errors.js';
import { maskPhone, normalizePhone } from '../../src/common/phone.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { validate } from '../../src/middleware/validate.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    payload: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: unknown) {
      this.payload = data;
      return this;
    },
  };
  return res;
}

describe('phone helpers', () => {
  it('normalizes Bangladesh local and E.164 formats', () => {
    expect(normalizePhone('01712345678')).toBe('+8801712345678');
    expect(normalizePhone('01712-345 678')).toBe('+8801712345678');
    expect(normalizePhone('8801812345678')).toBe('+8801812345678');
    expect(normalizePhone('+8801912345678')).toBe('+8801912345678');
  });

  it('rejects malformed numbers', () => {
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone('01212345678')).toBeNull();
    expect(normalizePhone('abc')).toBeNull();
  });

  it('masks middle digits for privacy', () => {
    expect(maskPhone('+8801712345678')).toBe('+88017****5678');
    expect(maskPhone('12345')).toBe('****');
  });
});

describe('validate middleware', () => {
  it('parses valid body and forwards to next', () => {
    const middleware = validate({
      body: z.object({ name: z.string().trim().min(2) }),
    });
    const req = { body: { name: '  Sohag  ' } } as Request;
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, {} as Response, next);

    expect(req.body).toEqual({ name: 'Sohag' });
    expect(next).toHaveBeenCalledWith();
  });

  it('forwards BadRequestError with field details on invalid input', () => {
    const middleware = validate({
      body: z.object({ email: z.string().email() }),
    });
    const req = { body: { email: 'not-an-email' } } as Request;
    const next = vi.fn();

    middleware(req, {} as Response, next as unknown as NextFunction);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(BadRequestError);
    expect((err as BadRequestError).code).toBe('VALIDATION_ERROR');
    expect((err as BadRequestError).details?.[0]?.field).toBe('email');
  });
});

describe('errorHandler', () => {
  it('formats operational AppError consistently', () => {
    const req = { requestId: 'req-12345', method: 'POST', originalUrl: '/api/v1/auth/register' } as Request;
    const res = createMockRes();

    errorHandler(new ConflictError('Phone already registered', 'PHONE_EXISTS'), req, res as unknown as Response, vi.fn());

    expect(res.statusCode).toBe(409);
    expect(res.payload).toEqual({
      success: false,
      error: {
        code: 'PHONE_EXISTS',
        message: 'Phone already registered',
        requestId: 'req-12345',
      },
    });
  });

  it('hides internal details for unknown errors', () => {
    const req = { requestId: 'req-99999', method: 'GET', originalUrl: '/api/v1/boom' } as Request;
    const res = createMockRes();

    errorHandler(new Error('sensitive db password'), req, res as unknown as Response, vi.fn());

    expect(res.statusCode).toBe(500);
    expect(res.payload).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        requestId: 'req-99999',
      },
    });
  });
});
