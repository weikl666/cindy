/**
 * Publishing a new Skill to the team from a conversation, like organization plugin publishing:
 * where to publish is asked in the conversation, and a team publication then waits for the user to
 * confirm on a card where they choose who can see it (all members, or chosen departments, members
 * and emails). Public and private publications follow the task's permission mode without a card,
 * like public plugin contributions. Renderer only returns the user's choice; Main checks it again.
 */
import type { DataOwnerPushStamp } from './dataOwnerPush';
import type { AuthorMemberReference } from './pluginAuthor';
import type { PublisherAudienceUnresolved } from './pluginPublisher';
import { parseSkillAudience, type SkillAudience } from './skillhubAudience';

export const SKILLHUB_PUBLISH_CONFIRM_CHANNEL = 'skillhub:publish-confirm';

export type SkillPublishVisibilityChoice = 'public' | 'shared' | 'private';

export interface SkillPublishConfirmRequest {
  requestId: string;
  ownerStamp: DataOwnerPushStamp;
  facts: {
    name: string;
    displayName: string | null;
    /** The organization the Skill is published in. */
    orgName: string | null;
  };
  /** Preselected audience: departments, members and emails the user named in the conversation. */
  initialAudience: SkillAudience;
  /** Display names for the member IDs in `initialAudience`. */
  members: AuthorMemberReference[];
  /** Names from the conversation that could not be matched to one department or member. */
  unresolved: PublisherAudienceUnresolved[];
}

export interface SkillPublishConfirmDecision {
  confirmed: boolean;
  /** Who can see the Skill; present whenever `confirmed`. */
  audience?: SkillAudience;
}

/** The user's answer as Main accepts it: a confirmation needs a valid audience; anything else is a refusal. */
export function acceptedSkillPublishDecision(raw: { confirmed: unknown; audience?: unknown }): SkillPublishConfirmDecision {
  if (raw.confirmed !== true) return { confirmed: false };
  const audience = parseSkillAudience(raw.audience);
  return audience ? { confirmed: true, audience } : { confirmed: false };
}
