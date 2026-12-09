import type { OrganizationMemberRole, PlatformRole } from '../../shared/domain.js';

export const PLATFORM_PERMISSIONS = [
  'profile:manage_self',
  'donor:search',
  'donor:manage_self',
  'request:create',
  'request:respond',
  'chat:participate',
  'report:create',
  'moderation:review_reports',
  'moderation:verify_users',
  'moderation:suspend_users',
  'admin:manage_users',
  'admin:manage_organizations',
  'admin:manage_settings',
  'admin:view_audit_logs',
  'admin:view_analytics',
] as const;

export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];

export const ORG_PERMISSIONS = [
  'org:view',
  'org:manage_profile',
  'org:manage_members',
  'org:import_donors',
  'org:manage_camps',
  'org:checkin_camps',
  'org:manage_inventory',
  'org:verify_donations',
  'org:transfer_stock',
  'org:view_analytics',
] as const;

export type OrgPermission = (typeof ORG_PERMISSIONS)[number];

const USER_PERMISSIONS: readonly PlatformPermission[] = [
  'profile:manage_self',
  'donor:search',
  'donor:manage_self',
  'request:create',
  'request:respond',
  'chat:participate',
  'report:create',
];

const MODERATOR_PERMISSIONS: readonly PlatformPermission[] = [
  ...USER_PERMISSIONS,
  'moderation:review_reports',
  'moderation:verify_users',
  'moderation:suspend_users',
];

const PLATFORM_ROLE_MATRIX: Record<PlatformRole, ReadonlySet<PlatformPermission>> = {
  user: new Set(USER_PERMISSIONS),
  moderator: new Set(MODERATOR_PERMISSIONS),
  super_admin: new Set(PLATFORM_PERMISSIONS),
};

const ORG_ROLE_MATRIX: Record<OrganizationMemberRole, ReadonlySet<OrgPermission>> = {
  member: new Set(['org:view']),
  coordinator: new Set(['org:view', 'org:checkin_camps', 'org:verify_donations']),
  manager: new Set([
    'org:view',
    'org:manage_camps',
    'org:checkin_camps',
    'org:manage_inventory',
    'org:verify_donations',
    'org:transfer_stock',
    'org:view_analytics',
  ]),
  admin: new Set([
    'org:view',
    'org:manage_profile',
    'org:manage_members',
    'org:import_donors',
    'org:manage_camps',
    'org:checkin_camps',
    'org:manage_inventory',
    'org:verify_donations',
    'org:transfer_stock',
    'org:view_analytics',
  ]),
  owner: new Set(ORG_PERMISSIONS),
};

export function hasPlatformPermission(role: PlatformRole, permission: PlatformPermission): boolean {
  return PLATFORM_ROLE_MATRIX[role].has(permission);
}

export function getPlatformPermissions(role: PlatformRole): PlatformPermission[] {
  return Array.from(PLATFORM_ROLE_MATRIX[role]);
}

export function hasOrgPermission(
  memberRole: OrganizationMemberRole,
  permission: OrgPermission,
): boolean {
  return ORG_ROLE_MATRIX[memberRole].has(permission);
}
