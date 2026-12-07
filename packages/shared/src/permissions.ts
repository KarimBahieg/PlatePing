export const ADMIN_ROLES = ['super_admin', 'verification_reviewer', 'trust_safety', 'support_agent', 'analyst'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const PERMISSIONS = [
  'verification:review',
  'verification:evidence',
  'abuse:handle',
  'appeal:decide',
  'user:view_basic',
  'user:view_full',
  'user:suspend',
  'incident:view',
  'delivery:view',
  'jurisdiction:manage',
  'provider:view',
  'audit:view',
  'privacy:handle',
  'analytics:view',
  'system:health',
  'role:manage',
  'support_grant:create',
  'support:handle',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Least privilege: each role receives only what its job needs. */
export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  super_admin: [...PERMISSIONS],
  verification_reviewer: ['verification:review', 'verification:evidence', 'user:view_basic', 'analytics:view'],
  trust_safety: ['abuse:handle', 'appeal:decide', 'user:view_basic', 'user:suspend', 'incident:view', 'delivery:view', 'analytics:view', 'audit:view'],
  support_agent: ['user:view_basic', 'incident:view', 'delivery:view', 'privacy:handle', 'support:handle'],
  analyst: ['analytics:view', 'system:health', 'delivery:view'],
};

export function can(role: AdminRole | null | undefined, perm: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role]?.includes(perm);
}

export const ORG_ROLES = ['owner', 'admin', 'operator', 'viewer'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];
export const ORG_PERMISSIONS: Record<OrgRole, string[]> = {
  owner: ['org:manage', 'members:manage', 'fleet:manage', 'incidents:view', 'policy:manage', 'billing:manage', 'audit:view'],
  admin: ['members:manage', 'fleet:manage', 'incidents:view', 'policy:manage', 'audit:view'],
  operator: ['fleet:manage', 'incidents:view'],
  viewer: ['incidents:view'],
};
export function orgCan(role: OrgRole | null | undefined, perm: string): boolean {
  return !!role && ORG_PERMISSIONS[role]?.includes(perm);
}
