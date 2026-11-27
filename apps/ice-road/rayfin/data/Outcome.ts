import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type OutcomeResult = 'clean' | 'degraded' | 'incident' | 'rolled-back';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Outcome {
  @uuid() id!: string;
  @uuid() exceptionId!: string;
  @uuid() freezeId!: string;
  @text({ max: 120 }) ownerSub!: string;
  @set('clean', 'degraded', 'incident', 'rolled-back') result!: OutcomeResult;
  @text({ max: 300, optional: true }) note?: string;
  @date() at!: Date;
}
