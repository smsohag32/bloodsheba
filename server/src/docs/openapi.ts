import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';

export function buildOpenApiSpec(serverUrl: string) {
  return {
    openapi: '3.0.3',
    info: {
      title: 'BloodSheba API',
      version: '1.0.0',
      description: 'Smart blood donation, donor discovery, emergency response, and blood bank API.',
    },
    servers: [{ url: serverUrl }],
    tags: [
      { name: 'Health', description: 'Service liveness and readiness probes' },
      { name: 'Auth', description: 'Registration, sessions, token rotation, and OTP verification' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        refreshCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'bs_refresh_token',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'VALIDATION_ERROR' },
                message: { type: 'string', example: 'Validation failed' },
                requestId: { type: 'string' },
                details: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      field: { type: 'string' },
                      message: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
        AuthUser: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            uuid: { type: 'string', format: 'uuid' },
            fullName: { type: 'string' },
            phone: { type: 'string', example: '+8801712345678' },
            email: { type: 'string', nullable: true },
            role: { type: 'string', enum: ['user', 'moderator', 'super_admin'] },
            status: { type: 'string', enum: ['active', 'suspended', 'deactivated'] },
            preferredLanguage: { type: 'string', enum: ['en', 'bn'] },
            permissions: { type: 'array', items: { type: 'string' } },
          },
        },
        AuthSessionResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: {
              type: 'object',
              properties: {
                user: { $ref: '#/components/schemas/AuthUser' },
                accessToken: { type: 'string' },
              },
            },
          },
        },
      },
    },
    paths: {
      '/health/live': {
        get: {
          tags: ['Health'],
          summary: 'Liveness probe',
          responses: { '200': { description: 'Process is running' } },
        },
      },
      '/health/ready': {
        get: {
          tags: ['Health'],
          summary: 'Readiness probe (verifies database connectivity)',
          responses: {
            '200': { description: 'Dependencies are healthy' },
            '503': { description: 'One or more dependencies are degraded' },
          },
        },
      },
      '/api/v1/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register a new user account',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['fullName', 'phone', 'password'],
                  properties: {
                    fullName: { type: 'string', example: 'Rahim Uddin' },
                    phone: { type: 'string', example: '01712345678' },
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', minLength: 8 },
                    preferredLanguage: { type: 'string', enum: ['en', 'bn'] },
                  },
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'Account created and session issued',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthSessionResponse' } } },
            },
            '400': { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            '409': { description: 'Phone or email already registered' },
          },
        },
      },
      '/api/v1/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Sign in with phone or email and password',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['identifier', 'password'],
                  properties: {
                    identifier: { type: 'string', example: '01712345678' },
                    password: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Authenticated',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthSessionResponse' } } },
            },
            '401': { description: 'Invalid credentials' },
            '403': { description: 'Account suspended or deactivated' },
          },
        },
      },
      '/api/v1/auth/refresh': {
        post: {
          tags: ['Auth'],
          summary: 'Rotate HTTP-only refresh token and issue a new access token',
          security: [{ refreshCookie: [] }],
          responses: {
            '200': {
              description: 'Session rotated',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthSessionResponse' } } },
            },
            '401': { description: 'Missing, expired, or reused refresh token' },
          },
        },
      },
      '/api/v1/auth/logout': {
        post: {
          tags: ['Auth'],
          summary: 'Revoke current refresh session',
          security: [{ refreshCookie: [] }],
          responses: { '200': { description: 'Logged out' } },
        },
      },
      '/api/v1/auth/logout-all': {
        post: {
          tags: ['Auth'],
          summary: 'Revoke all active sessions for the signed-in user',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'All sessions revoked' } },
        },
      },
      '/api/v1/auth/me': {
        get: {
          tags: ['Auth'],
          summary: 'Get the authenticated user profile and permissions',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': { description: 'Current user' },
            '401': { description: 'Unauthorized' },
          },
        },
      },
      '/api/v1/auth/change-password': {
        post: {
          tags: ['Auth'],
          summary: 'Change password and revoke active refresh sessions',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Password updated' } },
        },
      },
      '/api/v1/auth/otp/request': {
        post: {
          tags: ['Auth'],
          summary: 'Request a 6-digit OTP for phone verification or password reset',
          responses: {
            '200': { description: 'OTP dispatched' },
            '429': { description: 'Resend cooldown active' },
          },
        },
      },
      '/api/v1/auth/otp/verify': {
        post: {
          tags: ['Auth'],
          summary: 'Verify a 6-digit OTP',
          responses: {
            '200': { description: 'OTP verified' },
            '400': { description: 'Invalid or expired OTP' },
          },
        },
      },
      '/api/v1/auth/password/reset': {
        post: {
          tags: ['Auth'],
          summary: 'Reset password using a verified OTP code',
          responses: { '200': { description: 'Password reset' } },
        },
      },
    },
  };
}

export function mountSwaggerDocs(app: Express, serverUrl: string): void {
  const spec = buildOpenApiSpec(serverUrl);
  app.get('/api/docs.json', (_req, res) => {
    res.json(spec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec));
}
