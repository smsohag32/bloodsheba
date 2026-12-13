import { AuditLog } from './audit-log.model.js';

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'refreshToken',
  'accessToken',
  'tokenHash',
  'codeHash',
  'secret',
]);

export interface AuditEntryInput {
  actorId: number | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  changes?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  correlationId?: string | null;
}

export interface AuditStore {
  append(entry: AuditEntryInput): Promise<void>;
}

export function scrubSecrets(
  input: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!input) return null;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEYS.has(key)) {
      clean[key] = '[redacted]';
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      clean[key] = scrubSecrets(value as Record<string, unknown>);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export class SequelizeAuditStore implements AuditStore {
  async append(entry: AuditEntryInput): Promise<void> {
    await AuditLog.create({
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      changes: scrubSecrets(entry.changes),
      ipAddress: entry.ipAddress ?? null,
      userAgent: entry.userAgent?.slice(0, 255) ?? null,
      correlationId: entry.correlationId ?? null,
    });
  }
}

export class AuditService {
  constructor(private readonly store: AuditStore = new SequelizeAuditStore()) {}

  async record(entry: AuditEntryInput): Promise<void> {
    await this.store.append({
      ...entry,
      changes: scrubSecrets(entry.changes),
    });
  }
}
