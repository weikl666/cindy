/**
 * Between the shared audience editor's draft (plugin audience shape) and an organization Skill's
 * audience: all members, or departments, members and emails (no legacy roles).
 */
import { parseSkillAudience, type SkillAudience } from '../../../../shared/skillhubAudience';
import {
  audienceOf,
  audienceOverLimit,
  draftOf,
  type AudienceDraft,
  type AudienceMember,
} from '../../plugin/audience/audienceDraft';

export function draftOfSkillAudience(audience: SkillAudience, members: readonly AudienceMember[] = []): AudienceDraft {
  return draftOf(audience, members);
}

/** Null while "specified" has nothing chosen or too many: saving and publishing stay disabled. */
export function skillAudienceOfDraft(draft: AudienceDraft): SkillAudience | null {
  if (audienceOverLimit(draft)) return null;
  const audience = audienceOf(draft);
  return audience ? parseSkillAudience(audience) : null;
}
