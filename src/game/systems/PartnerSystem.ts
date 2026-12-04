/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PartnerRelationshipState, PartnerSummary } from '../types';

export type PartnerActionType = 'invite' | 'accept' | 'reject' | 'unlink';

export interface PartnerActionValidation {
  ok: boolean;
  code?: string;
  reason?: string;
}

export interface PartnerMutationResult {
  ok: boolean;
  state: PartnerRelationshipState | null;
  reason?: string;
}

/**
 * Modular Couple / Partner System Foundation (Step 62):
 * - Default state is strictly null / 'none' (never auto-pairs players).
 * - Ready for future server-authoritative Invite / Accept / Reject / Unlink flows.
 */
export class PartnerSystem {
  public static createEmptyState(): PartnerRelationshipState {
    return {
      status: 'none',
      partner: null,
      pendingInvite: null,
    };
  }

  public static normalizePartnerSummary(raw: unknown): PartnerSummary | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const partnerUid = typeof obj.partnerUid === 'string' ? obj.partnerUid.trim() : '';
    const partnerName = typeof obj.partnerName === 'string' ? obj.partnerName.trim() : '';
    if (!partnerUid || !partnerName) return null;

    const partnerGender = obj.partnerGender === 'female' ? 'female' : 'male';
    const pairedAt =
      typeof obj.pairedAt === 'number' && Number.isFinite(obj.pairedAt) && obj.pairedAt > 0
        ? obj.pairedAt
        : Date.now();

    return {
      partnerUid,
      partnerName,
      partnerGender,
      pairedAt,
    };
  }

  public static normalizePartnerState(raw: unknown): PartnerRelationshipState | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const partner = this.normalizePartnerSummary(obj.partner ?? obj);
    if (partner) {
      return {
        status: 'partnered',
        partner,
        pendingInvite: null,
      };
    }

    const status = obj.status;
    if (status === 'pending_outgoing' || status === 'pending_incoming') {
      const inv = obj.pendingInvite;
      if (inv && typeof inv === 'object') {
        const invObj = inv as Record<string, unknown>;
        const targetUid = typeof invObj.targetUid === 'string' ? invObj.targetUid.trim() : '';
        const targetName = typeof invObj.targetName === 'string' ? invObj.targetName.trim() : '';
        if (targetUid && targetName) {
          return {
            status,
            partner: null,
            pendingInvite: {
              targetUid,
              targetName,
              sentAt:
                typeof invObj.sentAt === 'number' && Number.isFinite(invObj.sentAt)
                  ? invObj.sentAt
                  : Date.now(),
            },
          };
        }
      }
    }

    return null;
  }

  public static validatePartnerAction(params: {
    actorUid?: string | null;
    targetUid?: string | null;
    action: PartnerActionType;
    currentState: PartnerRelationshipState | null | undefined;
    serverVerified?: boolean;
  }): PartnerActionValidation {
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const targetUid = typeof params.targetUid === 'string' ? params.targetUid.trim() : '';
    if (!actorUid) {
      return {
        ok: false,
        code: 'AUTH_REQUIRED',
        reason: 'Partner စနစ်အသုံးပြုရန် အကောင့်ဝင်ရောက်ထားရန် လိုအပ်ပါသည်',
      };
    }

    if (params.serverVerified === false) {
      return {
        ok: false,
        code: 'SERVER_REQUIRED',
        reason: 'Partner စနစ်သည် ဆာဗာအတည်ပြုချက်ဖြင့်သာ လုပ်ဆောင်နိုင်ပါသည်',
      };
    }

    const state = params.currentState ?? this.createEmptyState();

    if (params.action === 'invite') {
      if (state.partner || state.status === 'partnered') {
        return {
          ok: false,
          code: 'ALREADY_PARTNERED',
          reason: 'လက်ရှိတွင် Partner ရှိပြီးဖြစ်ပါသည်',
        };
      }
      if (!targetUid || targetUid === actorUid) {
        return {
          ok: false,
          code: 'INVALID_TARGET',
          reason: 'မှန်ကန်သော ကစားသမားကို ရွေးချယ်ပါ',
        };
      }
      return { ok: true };
    }

    if (params.action === 'accept' || params.action === 'reject') {
      if (state.status !== 'pending_incoming' || !state.pendingInvite) {
        return {
          ok: false,
          code: 'NO_INCOMING_INVITE',
          reason: 'လက်ခံရန် Partner ဖိတ်ခေါ်ချက် မရှိပါ',
        };
      }
      return { ok: true };
    }

    if (params.action === 'unlink') {
      if (!state.partner && state.status !== 'partnered') {
        return {
          ok: false,
          code: 'NOT_PARTNERED',
          reason: 'လက်ရှိတွင် Partner မရှိသေးပါ',
        };
      }
      return { ok: true };
    }

    return { ok: false, code: 'UNKNOWN_ACTION', reason: 'မမှန်ကန်သော လုပ်ဆောင်ချက်ဖြစ်သည်' };
  }
}
