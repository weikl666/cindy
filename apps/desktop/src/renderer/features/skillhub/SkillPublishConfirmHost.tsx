/**
 * Confirmation card for a Skill's first publication from a conversation, laid out like the
 * organization plugin publish confirmation: the facts, then — for the team — who can see it (all
 * members, or chosen departments, members and emails). Where to publish is asked in the
 * conversation first, as for plugins; only when the Agent did not ask does the card offer the
 * choice, so the Agent never decides it.
 */
import * as Dialog from '@radix-ui/react-dialog';
import { Globe, Lock, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { isDataOwnerPushStampCurrent } from '@/contexts/dataOwnerGeneration';
import { isDataOwnerPushStamp } from '../../../shared/dataOwnerPush';
import { parseSkillAudience } from '../../../shared/skillhubAudience';
import {
  isSkillPublishVisibilityChoice,
  type SkillPublishConfirmRequest,
  type SkillPublishVisibilityChoice,
} from '../../../shared/skillhubPublishConfirm';
import { ALL_MEMBERS_DRAFT, type AudienceDraft } from '../plugin/audience/audienceDraft';
import { SkillAudienceField } from './components/SkillAudienceField';
import { draftOfSkillAudience, skillAudienceOfDraft } from './lib/skillAudienceDraft';
import { VisibilityCard } from './PublishDialog';
import type { PublishVisibility } from './lib/publishForm';

const copy = 'skillhub.publishConfirm';
const dialogCopy = 'skillhub.publishDialog';

const CARD: Record<SkillPublishVisibilityChoice, { wire: PublishVisibility; title: string; desc: string; icon: React.ReactNode }> = {
  public: { wire: 'PUBLIC', title: 'visibilityPublicTitle', desc: 'visibilityPublicDesc', icon: <Globe size={14} strokeWidth={1.75} /> },
  shared: { wire: 'DEPARTMENT_SCOPED', title: 'visibilityTeamTitle', desc: 'visibilityTeamDesc', icon: <Users size={14} strokeWidth={1.75} /> },
  private: { wire: 'PRIVATE', title: 'visibilityPrivateTitle', desc: 'visibilityPrivateDesc', icon: <Lock size={14} strokeWidth={1.75} /> },
};

function isConfirmRequest(value: unknown): value is SkillPublishConfirmRequest {
  if (!value || typeof value !== 'object') return false;
  const raw = value as Record<string, unknown>;
  const facts = raw.facts as Record<string, unknown> | undefined;
  return typeof raw.requestId === 'string' &&
    isDataOwnerPushStamp(raw.ownerStamp) &&
    !!facts && typeof facts.name === 'string' &&
    (facts.displayName === null || typeof facts.displayName === 'string') &&
    (facts.orgName === null || typeof facts.orgName === 'string') &&
    Array.isArray(raw.allowed) && raw.allowed.length > 0 && raw.allowed.every(isSkillPublishVisibilityChoice) &&
    (raw.initialVisibility === null || isSkillPublishVisibilityChoice(raw.initialVisibility)) &&
    parseSkillAudience(raw.initialAudience) !== null &&
    Array.isArray(raw.members) &&
    Array.isArray(raw.unresolved);
}

/** One confirmation at a time; later requests wait in arrival order. */
export function SkillPublishConfirmHost() {
  const [queue, setQueue] = useState<SkillPublishConfirmRequest[]>([]);

  useEffect(() => {
    return window.electronAPI.skillhub.onPublishConfirm((raw) => {
      if (!isConfirmRequest(raw)) return;
      if (!isDataOwnerPushStampCurrent(raw.ownerStamp)) {
        void window.electronAPI.skillhub.resolvePublishConfirm(raw.requestId, { confirmed: false }).catch(() => undefined);
        return;
      }
      setQueue((current) => [...current, raw]);
    });
  }, []);

  const finish = useCallback((requestId: string) => {
    setQueue((current) => current.filter((item) => item.requestId !== requestId));
  }, []);

  const head = queue[0];
  return head ? <SkillPublishConfirmDialog key={head.requestId} request={head} onFinished={finish} /> : null;
}

function SkillPublishConfirmDialog({
  request,
  onFinished,
}: {
  request: SkillPublishConfirmRequest;
  onFinished: (requestId: string) => void;
}) {
  const { t } = useTranslation();
  const { facts, allowed, unresolved } = request;
  const [visibility, setVisibility] = useState<SkillPublishVisibilityChoice | null>(request.initialVisibility);
  const choosesTarget = request.initialVisibility === null;
  // Names the user gave that matched nothing keep 「指定部门和成员」 open, so they read next to the picker.
  const [draft, setDraft] = useState<AudienceDraft>(() => {
    const initial = draftOfSkillAudience(request.initialAudience, request.members);
    return unresolved.length > 0 ? { ...ALL_MEMBERS_DRAFT, ...initial, mode: 'matchAny' } : initial;
  });
  const audience = useMemo(() => (visibility === 'shared' ? skillAudienceOfDraft(draft) : null), [visibility, draft]);
  const settled = useRef(false);

  const answer = useCallback((confirmed: boolean) => {
    if (settled.current) return;
    settled.current = true;
    void window.electronAPI.skillhub
      .resolvePublishConfirm(request.requestId, confirmed && visibility
        ? { confirmed: true, visibility, ...(visibility === 'shared' && audience ? { audience } : {}) }
        : { confirmed: false })
      .catch(() => undefined) // Main settles a card nobody answers.
      .finally(() => onFinished(request.requestId));
  }, [audience, onFinished, request.requestId, visibility]);

  // A different account or data owner must never confirm this publication.
  useEffect(() => {
    if (!isDataOwnerPushStampCurrent(request.ownerStamp)) answer(false);
    return window.electronAPI.onAuthStateChange((state) => {
      if (state.dataOwnerId !== request.ownerStamp.dataOwnerId || state.ownerGeneration !== request.ownerStamp.ownerGeneration) {
        answer(false);
      }
    });
  }, [answer, request.ownerStamp]);

  const canConfirm = visibility !== null && (visibility !== 'shared' || audience !== null);
  const factRows = [
    ...(facts.orgName ? [[t(`${copy}.org`), facts.orgName] as const] : []),
    [t(`${dialogCopy}.skillNameLabel`), facts.name] as const,
    ...(facts.displayName && facts.displayName !== facts.name ? [[t(`${dialogCopy}.displayNameLabel`), facts.displayName] as const] : []),
    ...(!choosesTarget && visibility ? [[t(`${dialogCopy}.visibilityLabel`), t(`${dialogCopy}.${CARD[visibility].title}`)] as const] : []),
  ];

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) answer(false); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-scrim fixed inset-0 z-modal" />
        <Dialog.Content
          onInteractOutside={(event) => event.preventDefault()}
          className="modal-panel fixed left-1/2 top-1/2 z-modal-raised flex max-h-[85vh] w-[calc(100vw-32px)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 flex-col p-6">
          <Dialog.Title className="text-18 font-medium text-[var(--confirm-title)]">
            {t(`${copy}.title`, { name: facts.displayName || facts.name })}
          </Dialog.Title>
          {/* As on the plugin confirmation, the facts sit right under the title; the sentence stays for screen readers. */}
          <Dialog.Description className="sr-only">{t(`${copy}.description`)}</Dialog.Description>
          <div className="my-4 min-h-0 space-y-4 overflow-y-auto">
            <dl className="space-y-2 text-13 text-[var(--text-secondary)]">
              {factRows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt>{label}</dt>
                  <dd className="min-w-0 break-all text-right text-[var(--text-primary)]">{value}</dd>
                </div>
              ))}
            </dl>
            {choosesTarget ? <fieldset className="min-w-0 space-y-2">
              <legend className="mb-2 text-13 text-[var(--text-secondary)]">{t(`${dialogCopy}.visibilityLabel`)}</legend>
              <div className="grid grid-cols-2 gap-2">
                {allowed.map((choice) => (
                  <VisibilityCard
                    key={choice}
                    value={CARD[choice].wire}
                    label={t(`${dialogCopy}.${CARD[choice].title}`)}
                    description={t(`${dialogCopy}.${CARD[choice].desc}`)}
                    icon={CARD[choice].icon}
                    selected={visibility === choice}
                    onSelect={() => setVisibility(choice)}
                  />
                ))}
              </div>
              {visibility === null ? (
                <p role="status" className="text-12 leading-[1.667] text-[var(--text-secondary)]">{t(`${copy}.chooseVisibility`)}</p>
              ) : null}
            </fieldset> : null}
            {visibility === 'public' ? (
              <p className="text-13 leading-[1.54] text-[var(--text-secondary)]">{t(`${copy}.publicReviewNote`)}</p>
            ) : null}
            {visibility === 'shared' ? (
              <section aria-label={t('settings.ghosts.audience.title')}>
                <SkillAudienceField draft={draft} onChange={setDraft} unresolved={unresolved} />
              </section>
            ) : null}
          </div>
          <div className="flex shrink-0 justify-end gap-2">
            <Button variant="secondary" palette="confirmation" size="lg" onClick={() => answer(false)}>{t(`${copy}.cancel`)}</Button>
            <Button variant="primary" palette="confirmation" size="lg" disabled={!canConfirm} onClick={() => answer(true)}>
              {t(`${copy}.confirm`)}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
