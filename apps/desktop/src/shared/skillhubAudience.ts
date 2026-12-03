/**
 * Who can see an organization Skill shared with the team: all members, or anyone matching the
 * chosen departments (sub-departments included), members or emails — the same audience as
 * organization plugins (`@cindy/plugin-protocol` VisibilityAudience, without legacy roles).
 *
 * Wire forms:
 * - Departments only (or all members): `audienceMode` + `visibilityDepartmentIds` on the `/v2`
 *   SkillHub routes, which current servers apply (`validateAudience`).
 * - With members or emails: `visibilityAudience` on the `/v3` routes. A server that cannot store
 *   members or emails does not serve them, so such a choice fails instead of silently widening to
 *   the whole organization.
 */
import { parseVisibilityAudience } from '@cindy/plugin-protocol';

export type SkillAudience =
  | { type: 'all' }
  | { type: 'matchAny'; departmentIds?: string[]; membershipIds?: string[]; emails?: string[] };

export const ALL_MEMBERS_SKILL_AUDIENCE: SkillAudience = { type: 'all' };

/** A well-formed audience (normalized like the plugin server), or null. Roles are not allowed. */
export function parseSkillAudience(value: unknown): SkillAudience | null {
  try {
    const audience = parseVisibilityAudience(value, 'visibilityAudience', { existingRoles: [] });
    if (audience.type === 'all') return { type: 'all' };
    const { roles: _roles, ...rest } = audience;
    return { ...rest, type: 'matchAny' };
  } catch {
    return null;
  }
}

/** All members, or departments only: what servers without member audiences can store. */
export function isDepartmentOnlyAudience(audience: SkillAudience): boolean {
  return audience.type === 'all' || (!audience.membershipIds?.length && !audience.emails?.length);
}

/** Request fields and route version for an audience (see the file comment). */
export function skillAudienceRequest(audience: SkillAudience): {
  version: 'v2' | 'v3';
  body: Record<string, unknown>;
} {
  if (!isDepartmentOnlyAudience(audience)) return { version: 'v3', body: { visibilityAudience: audience } };
  const departmentIds = audience.type === 'matchAny' ? audience.departmentIds ?? [] : [];
  return {
    version: 'v2',
    body: { audienceMode: departmentIds.length ? 'departments' : 'all', visibilityDepartmentIds: departmentIds },
  };
}

/**
 * The audience a server reports for a Skill: `visibilityAudience` from servers with member
 * audiences, else the departments (`audienceMode` + department IDs). Null when it reports neither.
 */
export function skillAudienceFromServer(raw: {
  visibilityAudience?: unknown;
  audienceMode?: unknown;
  visibleDepts?: unknown;
}): SkillAudience | null {
  if (raw.visibilityAudience !== undefined) return parseSkillAudience(raw.visibilityAudience);
  if (raw.audienceMode === 'all') return { type: 'all' };
  if (raw.audienceMode === 'departments' && Array.isArray(raw.visibleDepts)) {
    return parseSkillAudience({ type: 'matchAny', departmentIds: raw.visibleDepts });
  }
  return null;
}
