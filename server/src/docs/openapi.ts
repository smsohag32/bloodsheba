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
      { name: 'Donors', description: 'Privacy-preserving donor discovery, compatibility, and profiles' },
      { name: 'Donations', description: 'Donation history logging, verification, and cooldown tracking' },
      { name: 'Requests', description: 'Emergency SOS creation, live tracking, and donor responses' },
      { name: 'Chat', description: 'Participant-scoped masked chat for emergency requests' },
      { name: 'Blood Banks', description: 'Facility discovery, aggregate public availability, FEFO inventory, and transfers' },
      { name: 'Organizations', description: 'University clubs, NGOs, donor rosters, endorsements, and CSV bulk import' },
      { name: 'Camps', description: 'Blood donation campaigns, donor registration, and QR check-in' },
      { name: 'Documents', description: 'Digital donor ID cards and verifiable PDF donation certificates' },
      { name: 'Moderation', description: 'Abuse reports, ID verification, and account suspension' },
      { name: 'Admin', description: 'Platform-wide analytics and append-only audit logs' },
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
      '/api/v1/donors/search': {
        get: {
          tags: ['Donors'],
          summary: 'Search eligible donors by blood group, component, location, or GPS radius (5/10/25/50km)',
          responses: { '200': { description: 'Paginated sanitized donor cards with masked contact and coarse location' } },
        },
      },
      '/api/v1/donors/compatibility': {
        get: {
          tags: ['Donors'],
          summary: 'Look up component-specific compatible donor blood groups',
          responses: { '200': { description: 'Compatible donor blood groups with medical disclaimer' } },
        },
      },
      '/api/v1/donors/me': {
        get: {
          tags: ['Donors'],
          summary: 'Get authenticated user donor profile and live eligibility status',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Self donor profile' } },
        },
        put: {
          tags: ['Donors'],
          summary: 'Create or update authenticated user donor profile',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Saved donor profile' } },
        },
      },
      '/api/v1/donors/me/availability': {
        patch: {
          tags: ['Donors'],
          summary: 'Update availability, privacy flags, or temporary deferral',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Updated donor availability' } },
        },
      },
      '/api/v1/donations/me': {
        get: {
          tags: ['Donations'],
          summary: 'List authenticated donor donation history',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Donation history' } },
        },
      },
      '/api/v1/donations': {
        post: {
          tags: ['Donations'],
          summary: 'Log a completed donation (pending verification)',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Donation logged' } },
        },
      },
      '/api/v1/donations/{id}/verify': {
        post: {
          tags: ['Donations'],
          summary: 'Verify or reject a donation log and activate donor cooldown',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Donation verified' } },
        },
      },
      '/api/v1/requests': {
        get: {
          tags: ['Requests'],
          summary: 'List active emergency blood requests',
          responses: { '200': { description: 'Paginated blood requests with masked contact phones' } },
        },
        post: {
          tags: ['Requests'],
          summary: 'Create an emergency SOS blood request and schedule multi-tier escalation',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Emergency request created' } },
        },
      },
      '/api/v1/requests/{uuid}': {
        get: {
          tags: ['Requests'],
          summary: 'Get request details (contact revealed only to requester and accepted donors)',
          responses: { '200': { description: 'Blood request details' } },
        },
      },
      '/api/v1/requests/{uuid}/respond': {
        post: {
          tags: ['Requests'],
          summary: 'Accept or decline an emergency blood request as a donor',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Response recorded' } },
        },
      },
      '/api/v1/requests/{uuid}/responses/{responseId}': {
        patch: {
          tags: ['Requests'],
          summary: 'Update donor travel/arrival status or confirm donation completion',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Response status updated' } },
        },
      },
      '/api/v1/requests/{uuid}/cancel': {
        post: {
          tags: ['Requests'],
          summary: 'Cancel an open blood request and archive its chat',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Request cancelled' } },
        },
      },
      '/api/v1/chat/responses/{responseId}/messages': {
        get: {
          tags: ['Chat'],
          summary: 'List masked chat messages for an accepted request response',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Message history' } },
        },
        post: {
          tags: ['Chat'],
          summary: 'Send a text or quick-action message in a request-scoped chat room',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Message sent' } },
        },
      },
      '/api/v1/blood-banks': {
        get: {
          tags: ['Blood Banks'],
          summary: 'Search active hospital and blood bank facilities',
          responses: { '200': { description: 'Facility list' } },
        },
        post: {
          tags: ['Blood Banks'],
          summary: 'Register a blood bank facility under an organization',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Facility created' } },
        },
      },
      '/api/v1/blood-banks/{id}/availability': {
        get: {
          tags: ['Blood Banks'],
          summary: 'Public aggregate blood availability (in_stock / low_stock / out_of_stock only)',
          responses: { '200': { description: 'Aggregate availability' } },
        },
      },
      '/api/v1/blood-banks/{id}/inventory': {
        get: {
          tags: ['Blood Banks'],
          summary: 'List confidential batch inventory for authorized facility managers',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Inventory units' } },
        },
        post: {
          tags: ['Blood Banks'],
          summary: 'Add blood stock unit to facility inventory',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Unit added' } },
        },
      },
      '/api/v1/blood-banks/{id}/inventory/issue-fefo': {
        post: {
          tags: ['Blood Banks'],
          summary: 'Issue blood units in First-Expiry-First-Out (FEFO) order',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Units issued' } },
        },
      },
      '/api/v1/blood-banks/{id}/inventory/alerts': {
        get: {
          tags: ['Blood Banks'],
          summary: 'Retrieve low-stock and expiring-soon alerts and mark expired units',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Inventory alerts' } },
        },
      },
      '/api/v1/blood-banks/{id}/inventory/transfer': {
        post: {
          tags: ['Blood Banks'],
          summary: 'Transfer available stock units to another blood bank facility',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Units transferred' } },
        },
      },
      '/api/v1/organizations': {
        get: {
          tags: ['Organizations'],
          summary: 'List active organizations and university clubs',
          responses: { '200': { description: 'Organization list' } },
        },
        post: {
          tags: ['Organizations'],
          summary: 'Create a new organization or club',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Organization created' } },
        },
      },
      '/api/v1/organizations/{slug}': {
        get: {
          tags: ['Organizations'],
          summary: 'Get organization profile by custom URL slug',
          responses: { '200': { description: 'Organization details' } },
        },
      },
      '/api/v1/organizations/{organizationId}/donors/import': {
        post: {
          tags: ['Organizations'],
          summary: 'Bulk import donors from CSV with duplicate detection and row-level error reporting',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Import summary' } },
        },
      },
      '/api/v1/camps': {
        get: {
          tags: ['Camps'],
          summary: 'List published and ongoing blood donation camps',
          responses: { '200': { description: 'Camp list' } },
        },
        post: {
          tags: ['Camps'],
          summary: 'Create a blood donation campaign',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Camp created' } },
        },
      },
      '/api/v1/camps/{uuid}/register': {
        post: {
          tags: ['Camps'],
          summary: 'Register for a camp and receive an opaque QR check-in code',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Registered with QR data URL' } },
        },
      },
      '/api/v1/camps/{uuid}/checkin': {
        post: {
          tags: ['Camps'],
          summary: 'Check in a registered donor by QR token',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Attendee checked in' } },
        },
      },
      '/api/v1/documents/donor-card/me': {
        get: {
          tags: ['Documents'],
          summary: 'Get authenticated donor digital ID card with QR verification code',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Digital donor card' } },
        },
      },
      '/api/v1/documents/certificates/{donationUuid}.pdf': {
        get: {
          tags: ['Documents'],
          summary: 'Download verifiable PDF certificate for a verified donation',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'PDF binary stream' } },
        },
      },
      '/api/v1/moderation/reports': {
        post: {
          tags: ['Moderation'],
          summary: 'Submit an abuse, fake-number, or broker report',
          security: [{ bearerAuth: [] }],
          responses: { '201': { description: 'Report submitted' } },
        },
        get: {
          tags: ['Moderation'],
          summary: 'List moderation report queue',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Report queue' } },
        },
      },
      '/api/v1/admin/analytics': {
        get: {
          tags: ['Admin'],
          summary: 'Platform-wide donor, request, inventory, and notification analytics',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Analytics snapshot' } },
        },
      },
      '/api/v1/admin/audit-logs': {
        get: {
          tags: ['Admin'],
          summary: 'Query append-only administrative audit logs',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Audit logs' } },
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
