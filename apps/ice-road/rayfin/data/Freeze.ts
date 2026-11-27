import { date, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.chairSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.chairSub),
  exclude: ['chairSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.chairSub) })
export class Freeze {
  @uuid() id!: string;
  @text({ min: 3, max: 60 }) name!: string;
  @date() startsOn!: Date;
  @date() endsOn!: Date;
  @int() weeklyBudget!: number;
  @int() maxPerWeek!: number;
  @text({ max: 120 }) chairSub!: string;
}
