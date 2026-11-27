import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { OutcomeResult, RollbackClass, Schema } from './model';

function addHours(base: Date, hours: number): string {
  return new Date(base.getTime() + hours * 3_600_000).toISOString();
}

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const chair = ctx.people[0] ?? { sub: 'demo-chair', displayName: 'Alex Rivera' };
  const cab = ctx.people[1] ?? { sub: 'demo-cab', displayName: 'Jordan Chen' };
  const req = ctx.people[2] ?? { sub: 'demo-req', displayName: 'Sam Taylor' };

  // Place today in Week 2 of a 3-week freeze (freeze starts 9 days before ctx.now, ends 12 days after)
  const freezeStart = new Date(Date.UTC(ctx.now.getUTCFullYear(), ctx.now.getUTCMonth(), ctx.now.getUTCDate() - 9, 0, 0, 0));
  const freezeEnd = new Date(freezeStart.getTime() + 21 * 86_400_000);

  const freeze = await store.repo('Freeze').create({
    name: 'Winter Holiday Change Freeze',
    startsOn: freezeStart.toISOString(),
    endsOn: freezeEnd.toISOString(),
    weeklyBudget: 120,
    maxPerWeek: 8,
    chairSub: chair.sub,
  });

  const dayAt = (dayOffsetFromStart: number, hourUtc: number) =>
    new Date(freezeStart.getTime() + dayOffsetFromStart * 86_400_000 + hourUtc * 3_600_000);

  interface ExSpec {
    title: string;
    service: string;
    dependsOn: string;
    day: number;
    hour: number;
    durH: number;
    blast: number;
    impact: number;
    rollback: RollbackClass;
    reviewed: boolean;
    emergency?: boolean;
    ownerIdx: 0 | 1 | 2;
    status: 'done' | 'approved' | 'pending' | 'rejected';
    outcome?: OutcomeResult;
  }

  // 16 exceptions: 4 done (1 incident), 6 approved (week 2 ~85% of 120 = ~102 pts), 3 pending (1 conflicting), 2 rejected + 1 more approved = 16
  const specs: ExSpec[] = [
    // Week 1 — 4 done (1 incident)
    { title: 'CDN edge cache rule refresh', service: 'edge-cdn', dependsOn: 'catalog', day: 1, hour: 11, durH: 2, blast: 2, impact: 2, rollback: 'tested', reviewed: true, ownerIdx: 2, status: 'done', outcome: 'clean' },
    { title: 'Auth token signing key rollover', service: 'auth', dependsOn: '', day: 2, hour: 12, durH: 2, blast: 3, impact: 3, rollback: 'tested', reviewed: true, ownerIdx: 1, status: 'done', outcome: 'clean' },
    { title: 'Warehouse webhook retry patch', service: 'fulfilment', dependsOn: 'orders', day: 4, hour: 11, durH: 2, blast: 3, impact: 3, rollback: 'manual', reviewed: true, ownerIdx: 2, status: 'done', outcome: 'incident' },
    { title: 'Search synonym dictionary update', service: 'search', dependsOn: 'catalog', day: 5, hour: 13, durH: 1, blast: 2, impact: 2, rollback: 'tested', reviewed: true, ownerIdx: 2, status: 'done', outcome: 'clean' },

    // Week 2 — 4 approved totalling ~102 pts (~85% of 120 budget)
    { title: 'Payments gateway TLS failover', service: 'payments', dependsOn: 'auth', day: 8, hour: 11, durH: 2, blast: 4, impact: 4, rollback: 'manual', reviewed: true, ownerIdx: 2, status: 'approved' }, // 32 pts
    { title: 'Checkout tax table hotfix', service: 'checkout', dependsOn: 'payments', day: 9, hour: 12, durH: 2, blast: 3, impact: 4, rollback: 'manual', reviewed: true, ownerIdx: 1, status: 'approved' }, // 24 pts
    { title: 'Inventory reservation lock fix', service: 'inventory', dependsOn: 'orders', day: 10, hour: 11, durH: 2, blast: 4, impact: 3, rollback: 'manual', reviewed: true, ownerIdx: 2, status: 'approved' }, // 24 pts
    { title: 'Mobile API rate-limit tune', service: 'mobile-api', dependsOn: 'auth', day: 11, hour: 13, durH: 2, blast: 3, impact: 3, rollback: 'manual', reviewed: true, ownerIdx: 2, status: 'approved' }, // 18 pts (or 27 if Fri)

    // Week 3 — 3 approved
    { title: 'Loyalty points batch reconcile', service: 'loyalty', dependsOn: 'orders', day: 15, hour: 11, durH: 2, blast: 2, impact: 3, rollback: 'tested', reviewed: true, ownerIdx: 2, status: 'approved' },
    { title: 'Email receipt template patch', service: 'notifications', dependsOn: '', day: 16, hour: 12, durH: 1, blast: 2, impact: 2, rollback: 'tested', reviewed: true, ownerIdx: 1, status: 'approved' },
    { title: 'Analytics warehouse partition', service: 'analytics', dependsOn: '', day: 17, hour: 11, durH: 2, blast: 2, impact: 1, rollback: 'tested', reviewed: true, ownerIdx: 2, status: 'approved' },

    // 3 Pending (first one conflicts with Payments gateway TLS failover on day 8!)
    { title: 'Checkout promo banner deploy', service: 'checkout', dependsOn: 'payments', day: 8, hour: 13, durH: 2, blast: 3, impact: 3, rollback: 'manual', reviewed: true, ownerIdx: 2, status: 'pending' },
    { title: 'Fraud scoring threshold tweak', service: 'fraud', dependsOn: 'payments', day: 12, hour: 11, durH: 2, blast: 3, impact: 4, rollback: 'tested', reviewed: true, ownerIdx: 2, status: 'pending' },
    { title: 'Gift card balance cache warm', service: 'gift-cards', dependsOn: 'payments', day: 13, hour: 14, durH: 2, blast: 2, impact: 3, rollback: 'tested', reviewed: false, ownerIdx: 1, status: 'pending' },

    // 2 Rejected
    { title: 'Core DB major version upgrade', service: 'orders', dependsOn: 'payments, inventory', day: 10, hour: 2, durH: 4, blast: 5, impact: 5, rollback: 'none', reviewed: false, ownerIdx: 2, status: 'rejected' },
    { title: 'Legacy billing schema drop', service: 'billing', dependsOn: 'payments', day: 11, hour: 22, durH: 3, blast: 4, impact: 4, rollback: 'none', reviewed: true, ownerIdx: 2, status: 'rejected' },
  ];

  const people = [chair, cab, req];

  for (const s of specs) {
    const owner = people[s.ownerIdx];
    const start = dayAt(s.day, s.hour);
    const end = new Date(start.getTime() + s.durH * 3_600_000);

    const ex = await store.repo('Exception').create({
      freezeId: freeze.id,
      ownerSub: owner.sub,
      ownerName: owner.displayName,
      title: s.title,
      service: s.service,
      dependsOn: s.dependsOn,
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
      blast: s.blast,
      customerImpact: s.impact,
      rollback: s.rollback,
      peerReviewed: s.reviewed,
      emergency: !!s.emergency,
      justification: `Operational change for ${s.service} during winter freeze.`,
      createdAt: addHours(start, -48),
    });

    if (s.status === 'approved' || s.status === 'done') {
      // Two approvals including service team (neither from owner)
      const voters = people.filter((p) => p.sub !== owner.sub);
      await store.repo('Vote').create({
        exceptionId: ex.id,
        freezeId: freeze.id,
        voterSub: voters[0].sub,
        voterTeam: s.service,
        vote: 'approve',
        comment: 'Service team verified rollback plan.',
        at: addHours(start, -24),
      });
      await store.repo('Vote').create({
        exceptionId: ex.id,
        freezeId: freeze.id,
        voterSub: voters[1].sub,
        voterTeam: 'cab-platform',
        vote: 'approve',
        comment: 'Within weekly risk budget.',
        at: addHours(start, -20),
      });
    } else if (s.status === 'rejected') {
      await store.repo('Vote').create({
        exceptionId: ex.id,
        freezeId: freeze.id,
        voterSub: chair.sub,
        voterTeam: 'cab-chair',
        vote: 'reject',
        comment: 'Risk too high during holiday freeze; defer until thaw.',
        at: addHours(start, -24),
      });
    }

    if (s.status === 'done' && s.outcome) {
      await store.repo('Outcome').create({
        exceptionId: ex.id,
        freezeId: freeze.id,
        ownerSub: owner.sub,
        result: s.outcome,
        note: s.outcome === 'incident' ? 'Webhook retry storm required 18-minute rollback.' : 'Completed cleanly within window.',
        at: addHours(end, 1),
      });
    }
  }
}
