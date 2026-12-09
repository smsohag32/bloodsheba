import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { UnauthorizedError } from '../../common/errors.js';
import type { PlatformRole } from '../../shared/domain.js';

export interface AccessTokenClaims {
  sub: string;
  uid: number;
  role: PlatformRole;
}

export interface TokenServiceConfig {
  accessSecret: string;
  accessTtlSeconds: number;
  refreshTtlDays: number;
}

export interface GeneratedRefreshToken {
  rawToken: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
}

export class TokenService {
  constructor(private readonly cfg: TokenServiceConfig) {}

  signAccessToken(claims: AccessTokenClaims): string {
    return jwt.sign(
      { uid: claims.uid, role: claims.role },
      this.cfg.accessSecret,
      {
        subject: claims.sub,
        expiresIn: this.cfg.accessTtlSeconds,
        issuer: 'bloodsheba',
        audience: 'bloodsheba-api',
      },
    );
  }

  verifyAccessToken(token: string): AccessTokenClaims {
    try {
      const decoded = jwt.verify(token, this.cfg.accessSecret, {
        issuer: 'bloodsheba',
        audience: 'bloodsheba-api',
      }) as JwtPayload & { uid?: unknown; role?: unknown };

      if (
        typeof decoded.sub !== 'string' ||
        typeof decoded.uid !== 'number' ||
        typeof decoded.role !== 'string'
      ) {
        throw new UnauthorizedError('Invalid access token payload', 'INVALID_TOKEN');
      }

      return {
        sub: decoded.sub,
        uid: decoded.uid,
        role: decoded.role as PlatformRole,
      };
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      if (err instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('Access token has expired', 'TOKEN_EXPIRED');
      }
      throw new UnauthorizedError('Invalid access token', 'INVALID_TOKEN');
    }
  }

  generateRefreshToken(familyId?: string): GeneratedRefreshToken {
    const rawToken = randomBytes(48).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + this.cfg.refreshTtlDays * 24 * 60 * 60 * 1000);
    return {
      rawToken,
      tokenHash,
      familyId: familyId ?? randomUUID(),
      expiresAt,
    };
  }

  hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  hashesMatch(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }
}
