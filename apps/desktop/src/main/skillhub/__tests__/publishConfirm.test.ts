/**
 * Entry: SkillPublishConfirmBridge (what `skillhub:resolve-publish-confirm` calls).
 * Basis: the user, not the Agent or a forged renderer answer, decides a first publication's
 * visibility; a card nobody receives must not hold the Agent.
 * Tier: unit, no I/O.
 */
import { describe, expect, it } from 'vitest';

import type { SkillPublishConfirmRequest } from '../../../shared/skillhubPublishConfirm';
import { SkillPublishConfirmBridge } from '../publishConfirm';

const base: Omit<SkillPublishConfirmRequest, 'requestId'> = {
  ownerStamp: { dataOwnerId: 'owner-1', ownerGeneration: 1 },
  facts: { name: 'release-notes', displayName: null, orgName: 'Acme' },
  allowed: ['public', 'shared'],
  initialVisibility: null,
  initialAudience: { type: 'all' },
  members: [],
  unresolved: [],
};

function open(bridge: SkillPublishConfirmBridge) {
  let requestId = '';
  const decision = bridge.request(base, (request) => { requestId = request.requestId; return true; });
  return { decision, requestId: () => requestId };
}

describe('SkillPublishConfirmBridge', () => {
  it('accepts the user’s allowed choice with departments, members and emails, normalized', async () => {
    const bridge = new SkillPublishConfirmBridge();
    const card = open(bridge);
    expect(bridge.resolve(card.requestId(), {
      confirmed: true, visibility: 'shared',
      audience: { type: 'matchAny', departmentIds: ['d-1'], membershipIds: ['m-2', 'm-1'], emails: ['New@Example.com'] },
    })).toBe(true);
    await expect(card.decision).resolves.toEqual({
      confirmed: true, visibility: 'shared',
      audience: { type: 'matchAny', departmentIds: ['d-1'], membershipIds: ['m-1', 'm-2'], emails: ['new@example.com'] },
    });
  });

  it.each([
    { confirmed: true, visibility: 'private' },
    { confirmed: true, visibility: 'shared' },
    { confirmed: true, visibility: 'shared', audience: { type: 'matchAny' } },
    { confirmed: true, visibility: 'shared', audience: { type: 'matchAny', roles: ['admin'] } },
    { confirmed: 'yes', visibility: 'public' },
  ])('treats an answer outside what was allowed as a refusal: %j', async (answer) => {
    const bridge = new SkillPublishConfirmBridge();
    const card = open(bridge);
    bridge.resolve(card.requestId(), answer);
    await expect(card.decision).resolves.toEqual({ confirmed: false });
  });

  it('refuses at once when no window received the card, and after the timeout', async () => {
    await expect(new SkillPublishConfirmBridge().request(base, () => false)).resolves.toEqual({ confirmed: false });
    await expect(new SkillPublishConfirmBridge(5).request(base, () => true)).resolves.toEqual({ confirmed: false });
  });

  it('answers each card once', async () => {
    const bridge = new SkillPublishConfirmBridge();
    const card = open(bridge);
    expect(bridge.resolve(card.requestId(), { confirmed: true, visibility: 'public' })).toBe(true);
    expect(bridge.resolve(card.requestId(), { confirmed: false })).toBe(false);
    await expect(card.decision).resolves.toEqual({ confirmed: true, visibility: 'public' });
  });
});
