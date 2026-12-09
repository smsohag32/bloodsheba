import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { BadRequestError, ForbiddenError, UnauthorizedError } from '../common/errors.js';
import {
  hasOrgPermission,
  hasPlatformPermission,
  type OrgPermission,
  type PlatformPermission,
} from '../modules/auth/permissions.js';
import type { TokenService } from '../modules/auth/token.service.js';
import { OrganizationMember } from '../modules/organizations/organization-member.model.js';
import type { OrganizationMemberRole, PlatformRole } from '../shared/domain.js';

export type OrgMembershipLookup = (
  userId: number,
  organizationId: number,
) => Promise<OrganizationMemberRole | null>;

const defaultOrgLookup: OrgMembershipLookup = async (userId, organizationId) => {
  const membership = await OrganizationMember.findOne({
    where: { userId, organizationId, status: 'active' },
    attributes: ['role'],
  });
  return membership ? membership.role : null;
};

function extractBearerToken(req: Request): string | null {
  const header = req.header('authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

export function createAuthMiddleware(
  tokenService: TokenService,
  lookupOrgRole: OrgMembershipLookup = defaultOrgLookup,
) {
  const authenticate: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);
    if (!token) {
      next(new UnauthorizedError('Missing bearer access token', 'MISSING_TOKEN'));
      return;
    }

    try {
      const claims = tokenService.verifyAccessToken(token);
      req.auth = {
        userId: claims.uid,
        uuid: claims.sub,
        role: claims.role,
      };
      next();
    } catch (err) {
      next(err);
    }
  };

  const optionalAuth: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }

    try {
      const claims = tokenService.verifyAccessToken(token);
      req.auth = {
        userId: claims.uid,
        uuid: claims.sub,
        role: claims.role,
      };
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireRole = (...roles: PlatformRole[]): RequestHandler => {
    return (req: Request, _res: Response, next: NextFunction) => {
      if (!req.auth) {
        next(new UnauthorizedError());
        return;
      }
      if (!roles.includes(req.auth.role)) {
        next(new ForbiddenError('Insufficient role privileges'));
        return;
      }
      next();
    };
  };

  const requirePermission = (...permissions: PlatformPermission[]): RequestHandler => {
    return (req: Request, _res: Response, next: NextFunction) => {
      if (!req.auth) {
        next(new UnauthorizedError());
        return;
      }
      const allowed = permissions.every((perm) => hasPlatformPermission(req.auth!.role, perm));
      if (!allowed) {
        next(new ForbiddenError('Missing required permission'));
        return;
      }
      next();
    };
  };

  const requireOrgPermission = (
    permission: OrgPermission,
    getOrgId: (req: Request) => number | null = (req) => {
      const raw = req.params.organizationId ?? req.params.orgId;
      const parsed = Number(raw);
      return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    },
  ): RequestHandler => {
    return (req: Request, _res: Response, next: NextFunction) => {
      if (!req.auth) {
        next(new UnauthorizedError());
        return;
      }
      if (req.auth.role === 'super_admin') {
        next();
        return;
      }

      const orgId = getOrgId(req);
      if (!orgId) {
        next(new BadRequestError('Valid organization id is required'));
        return;
      }

      void lookupOrgRole(req.auth.userId, orgId)
        .then((memberRole) => {
          if (!memberRole || !hasOrgPermission(memberRole, permission)) {
            next(new ForbiddenError('Insufficient organization permissions'));
            return;
          }
          next();
        })
        .catch(next);
    };
  };

  return {
    authenticate,
    optionalAuth,
    requireRole,
    requirePermission,
    requireOrgPermission,
  };
}
