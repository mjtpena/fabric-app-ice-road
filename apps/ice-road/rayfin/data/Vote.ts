import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type VoteChoice = 'approve' | 'reject' | 'abstain';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.voterSub) })
export class Vote {
  @uuid() id!: string;
  @uuid() exceptionId!: string;
  @uuid() freezeId!: string;
  @text({ max: 120 }) voterSub!: string;
  @text({ min: 2, max: 40 }) voterTeam!: string;
  @set('approve', 'reject', 'abstain') vote!: VoteChoice;
  @text({ max: 200, optional: true }) comment?: string;
  @date() at!: Date;
}
