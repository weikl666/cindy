/**
 * Confirmation card for a Skill's first publication from a conversation. Main pauses the Agent
 * until a trusted app window answers; the user chooses who can see the Skill there. Mirrors the
 * organization plugin publish confirmation (plugin-publisher/confirmBridge.ts).
 */
import { randomUUID } from 'node:crypto';

import {
  acceptedSkillPublishDecision,
  type SkillPublishConfirmDecision,
  type SkillPublishConfirmRequest,
  type SkillPublishVisibilityChoice,
} from '../../shared/skillhubPublishConfirm.js';

/** A card nobody answers (the window was closed and reopened elsewhere) must not hold the Agent forever. */
const CONFIRM_TIMEOUT_MS = 30 * 60_000;

interface Pending {
  allowed: readonly SkillPublishVisibilityChoice[];
  resolve: (decision: SkillPublishConfirmDecision) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class SkillPublishConfirmBridge {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly timeoutMs = CONFIRM_TIMEOUT_MS) {}

  request(
    request: Omit<SkillPublishConfirmRequest, 'requestId'>,
    send: (request: SkillPublishConfirmRequest) => boolean,
  ): Promise<SkillPublishConfirmDecision> {
    const requestId = randomUUID();
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.settle(requestId, { confirmed: false }), this.timeoutMs);
      timer.unref?.();
      this.pending.set(requestId, { allowed: request.allowed, resolve, timer });
      let delivered = false;
      try {
        delivered = send({ ...request, requestId });
      } finally {
        if (!delivered) this.settle(requestId, { confirmed: false });
      }
    });
  }

  /** Any trusted window may answer (the Agent's card is broadcast). False when nothing was waiting. */
  resolve(requestId: string, raw: { confirmed: unknown; visibility?: unknown; audience?: unknown }): boolean {
    const pending = this.pending.get(requestId);
    if (!pending) return false;
    this.settle(requestId, acceptedSkillPublishDecision(pending.allowed, raw));
    return true;
  }

  cancelAll(): void {
    for (const requestId of [...this.pending.keys()]) this.settle(requestId, { confirmed: false });
  }

  private settle(requestId: string, decision: SkillPublishConfirmDecision): void {
    const pending = this.pending.get(requestId);
    if (!pending) return;
    this.pending.delete(requestId);
    clearTimeout(pending.timer);
    pending.resolve(decision);
  }
}
