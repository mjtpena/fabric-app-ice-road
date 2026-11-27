import { boolean, date, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type RollbackClass = 'none' | 'manual' | 'tested';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub', 'createdAt'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Exception {
  @uuid() id!: string;
  @uuid() freezeId!: string;
  @text({ max: 120 }) ownerSub!: string;
  @text({ min: 2, max: 100 }) ownerName!: string;
  @text({ min: 5, max: 100 }) title!: string;
  @text({ min: 2, max: 40 }) service!: string;
  @text({ max: 200 }) dependsOn!: string;
  @date() windowStart!: Date;
  @date() windowEnd!: Date;
  @int() blast!: number;
  @int() customerImpact!: number;
  @set('none', 'manual', 'tested') rollback!: RollbackClass;
  @boolean() peerReviewed!: boolean;
  @boolean() emergency!: boolean;
  @text({ max: 500 }) justification!: string;
  @date() createdAt!: Date;
}
