import type { PlatformRole } from '../shared/domain.js';

export interface AuthContext {
  userId: number;
  uuid: string;
  role: PlatformRole;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthContext;
    }
  }
}
