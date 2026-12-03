/**
 * 「可见范围」 for an organization Skill shared with the team: all members, or chosen departments,
 * members and emails. The same editor and picker as organization plugins.
 */
import type { PublisherAudienceUnresolved } from '../../../../shared/pluginPublisher';
import { AudienceEditor } from '../../plugin/audience/AudienceEditor';
import type { AudienceDraft } from '../../plugin/audience/audienceDraft';

export function SkillAudienceField({
  draft,
  onChange,
  disabled = false,
  unresolved,
}: {
  draft: AudienceDraft;
  onChange: (draft: AudienceDraft) => void;
  disabled?: boolean;
  /** Names from the conversation that could not be matched to one department or member. */
  unresolved?: readonly PublisherAudienceUnresolved[];
}) {
  return (
    <AudienceEditor
      draft={draft}
      onChange={onChange}
      disabled={disabled}
      unresolved={unresolved}
      api={window.electronAPI.pluginAuthor}
    />
  );
}
