/**
 * First publication of a Skill from a conversation: Main pauses the Agent's `publish_skill` until
 * the user confirms on a card where they choose who can see the Skill (public, or the
 * organization — all members, or chosen departments, members and emails; personal identities
 * choose public or private). The Agent's choice only preselects. Main decides what may be chosen; Renderer only
 * returns the user's choice, which Main checks again.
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
    /** The organization the Skill is published in; null for personal identities. */
    orgName: string | null;
  };
  /** Choices the signed-in identity allows, in display order. */
  allowed: SkillPublishVisibilityChoice[];
  /**
   * Where the user said to publish (asked in the conversation, as for plugins): the card only
   * confirms it. Null when the Agent did not ask; the card then lets the user choose.
   */
  initialVisibility: SkillPublishVisibilityChoice | null;
  /** Preselected audience for `shared`: departments, members and emails the user named. */
  initialAudience: SkillAudience;
  /** Display names for the member IDs in `initialAudience`. */
  members: AuthorMemberReference[];
  /** Names from the conversation that could not be matched to one department or member. */
  unresolved: PublisherAudienceUnresolved[];
}

export interface SkillPublishConfirmDecision {
  confirmed: boolean;
  visibility?: SkillPublishVisibilityChoice;
  /** Only for `shared`. */
  audience?: SkillAudience;
}

const CHOICES: readonly SkillPublishVisibilityChoice[] = ['public', 'shared', 'private'];

export function isSkillPublishVisibilityChoice(value: unknown): value is SkillPublishVisibilityChoice {
  return typeof value === 'string' && (CHOICES as readonly string[]).includes(value);
}

/**
 * The user's answer as Main accepts it: a confirmation must name an allowed visibility, and a
 * `shared` one a valid audience. Anything else is a refusal.
 */
export function acceptedSkillPublishDecision(
  allowed: readonly SkillPublishVisibilityChoice[],
  raw: { confirmed: unknown; visibility?: unknown; audience?: unknown },
): SkillPublishConfirmDecision {
  if (raw.confirmed !== true) return { confirmed: false };
  if (!isSkillPublishVisibilityChoice(raw.visibility) || !allowed.includes(raw.visibility)) return { confirmed: false };
  if (raw.visibility !== 'shared') return { confirmed: true, visibility: raw.visibility };
  const audience = parseSkillAudience(raw.audience);
  return audience ? { confirmed: true, visibility: 'shared', audience } : { confirmed: false };
}
