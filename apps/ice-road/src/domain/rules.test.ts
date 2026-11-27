import { describe, expect, it } from 'vitest';

import type { Freeze, FreezeException, Outcome, Vote } from '../model';
import {
  checkWeeklyBudget,
  computeRiskScore,
  computeRollbackLearning,
  detectConflict,
  evaluateExceptionStatus,
} from './rules';

const FREEZE: Freeze = {
  id: 'f-1',
  name: 'Winter Change Freeze',
  startsOn: '2025-12-15T00:00:00.000Z',
  endsOn: '2026-01-05T23:59:59.000Z',
  weeklyBudget: 120,
  maxPerWeek: 8,
  chairSub: 'chair-1',
};

function makeEx(overrides: Partial<FreezeException> = {}): FreezeException {
  return {
    id: 'ex-1',
    freezeId: 'f-1',
    ownerSub: 'req-1',
    ownerName: 'Sam Taylor',
    title: 'Checkout TLS rotation',
    service: 'checkout',
    dependsOn: 'payments, auth',
    windowStart: '2025-12-16T11:00:00.000Z', // Tue 11:00 (safe)
    windowEnd: '2025-12-16T13:00:00.000Z',
    blast: 3,
    customerImpact: 3,
    rollback: 'tested',
    peerReviewed: true,
    emergency: false,
    justification: 'Cert expires before freeze ends',
    createdAt: '2025-12-14T10:00:00.000Z',
    ...overrides,
  };
}

describe('Rule 1: Risk score', () => {
  it('scores high-risk change at 02:00 high (and clamps at 100) while tested rollback in window scores much lower', () => {
    const high = computeRiskScore({
      blast: 4,
      customerImpact: 3,
      rollback: 'none',
      windowStart: '2025-12-16T02:00:00.000Z',
      peerReviewed: true,
    });
    expect(high).toBe(72);

    const clamped = computeRiskScore({
      blast: 5,
      customerImpact: 4,
      rollback: 'none',
      windowStart: '2025-12-16T02:00:00.000Z',
      peerReviewed: true,
    });
    expect(clamped).toBe(100);

    const low = computeRiskScore({
      blast: 4,
      customerImpact: 3,
      rollback: 'tested',
      windowStart: '2025-12-16T11:00:00.000Z', // Tue 11:00 safe window
      peerReviewed: true,
    });
    expect(low).toBe(12);
    expect(low).toBeLessThan(high);
  });

  it('adds +10 when not peer-reviewed', () => {
    const reviewed = computeRiskScore({
      blast: 2,
      customerImpact: 2,
      rollback: 'manual',
      windowStart: '2025-12-16T11:00:00.000Z',
      peerReviewed: true,
    });
    const unreviewed = computeRiskScore({
      blast: 2,
      customerImpact: 2,
      rollback: 'manual',
      windowStart: '2025-12-16T11:00:00.000Z',
      peerReviewed: false,
    });
    expect(unreviewed - reviewed).toBe(10);
  });
});

describe('Rule 2: Weekly risk budget', () => {
  it('blocks a request that overdraws remaining budget unless marked emergency', () => {
    const approved = makeEx({
      id: 'ex-big',
      blast: 5,
      customerImpact: 5,
      rollback: 'manual',
      windowStart: '2025-12-16T11:00:00.000Z', // score = 50
    });
    const approved2 = makeEx({
      id: 'ex-big-2',
      blast: 5,
      customerImpact: 5,
      rollback: 'manual',
      windowStart: '2025-12-17T11:00:00.000Z', // score = 50 -> 100 used, 20 remaining
    });
    const votes: Vote[] = [
      { id: 'v1', exceptionId: 'ex-big', freezeId: 'f-1', voterSub: 'c1', voterTeam: 'checkout', vote: 'approve', comment: null, at: '2025-12-15T10:00:00Z' },
      { id: 'v2', exceptionId: 'ex-big', freezeId: 'f-1', voterSub: 'c2', voterTeam: 'platform', vote: 'approve', comment: null, at: '2025-12-15T10:05:00Z' },
      { id: 'v3', exceptionId: 'ex-big-2', freezeId: 'f-1', voterSub: 'c1', voterTeam: 'checkout', vote: 'approve', comment: null, at: '2025-12-15T10:10:00Z' },
      { id: 'v4', exceptionId: 'ex-big-2', freezeId: 'f-1', voterSub: 'c2', voterTeam: 'platform', vote: 'approve', comment: null, at: '2025-12-15T10:15:00Z' },
    ];

    const blocked = checkWeeklyBudget(
      FREEZE,
      { blast: 4, customerImpact: 4, rollback: 'manual', windowStart: '2025-12-18T11:00:00Z', peerReviewed: true, emergency: false },
      [approved, approved2],
      votes,
      [],
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.remaining).toBe(20);

    const emergencyOk = checkWeeklyBudget(
      FREEZE,
      { blast: 4, customerImpact: 4, rollback: 'manual', windowStart: '2025-12-18T11:00:00Z', peerReviewed: true, emergency: true },
      [approved, approved2],
      votes,
      [],
    );
    expect(emergencyOk.ok).toBe(true);
  });
});

describe('Rule 3: Quorum', () => {
  it('ignores owner votes and requires 2 approvals including service team', () => {
    const ex = makeEx({ id: 'ex-q', ownerSub: 'owner-1', service: 'payments' });
    const ownerSelfVote: Vote = {
      id: 'v0', exceptionId: 'ex-q', freezeId: 'f-1', voterSub: 'owner-1', voterTeam: 'payments', vote: 'approve', comment: null, at: '2025-12-15T10:00:00Z',
    };
    const otherVote: Vote = {
      id: 'v1', exceptionId: 'ex-q', freezeId: 'f-1', voterSub: 'cab-1', voterTeam: 'platform', vote: 'approve', comment: null, at: '2025-12-15T10:05:00Z',
    };
    expect(evaluateExceptionStatus(ex, [ownerSelfVote, otherVote], [], FREEZE.chairSub).status).toBe('pending');

    const teamVote: Vote = {
      id: 'v2', exceptionId: 'ex-q', freezeId: 'f-1', voterSub: 'cab-2', voterTeam: 'payments', vote: 'approve', comment: null, at: '2025-12-15T10:10:00Z',
    };
    expect(evaluateExceptionStatus(ex, [ownerSelfVote, otherVote, teamVote], [], FREEZE.chairSub).status).toBe('approved');
  });
});

describe('Rule 4: Dependency conflicts', () => {
  it('blocks a window within 4 hours of an approved dependency exception and names it', () => {
    const approved = makeEx({
      id: 'ex-pay',
      title: 'Payments gateway failover',
      service: 'payments',
      dependsOn: '',
      windowStart: '2025-12-18T10:00:00.000Z',
      windowEnd: '2025-12-18T12:00:00.000Z',
    });
    const votes: Vote[] = [
      { id: 'v1', exceptionId: 'ex-pay', freezeId: 'f-1', voterSub: 'c1', voterTeam: 'payments', vote: 'approve', comment: null, at: '2025-12-15T10:00:00Z' },
      { id: 'v2', exceptionId: 'ex-pay', freezeId: 'f-1', voterSub: 'c2', voterTeam: 'platform', vote: 'approve', comment: null, at: '2025-12-15T10:05:00Z' },
    ];

    const conflict = detectConflict(
      {
        service: 'checkout',
        dependsOn: 'payments',
        windowStart: '2025-12-18T14:00:00.000Z', // 2h after payments ends (< 4h)
        windowEnd: '2025-12-18T15:00:00.000Z',
      },
      [approved],
      votes,
      [],
      FREEZE.chairSub,
    );
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.reason).toContain('Payments gateway failover');
  });
});

describe('Rule 5: Learning', () => {
  it('computes rolling incident rate per rollback class', () => {
    const ex1 = makeEx({ id: 'e1', rollback: 'manual' });
    const ex2 = makeEx({ id: 'e2', rollback: 'manual' });
    const outcomes: Outcome[] = [
      { id: 'o1', exceptionId: 'e1', freezeId: 'f-1', ownerSub: 'req-1', result: 'incident', note: null, at: '2025-12-16T15:00:00Z' },
      { id: 'o2', exceptionId: 'e2', freezeId: 'f-1', ownerSub: 'req-1', result: 'clean', note: null, at: '2025-12-16T16:00:00Z' },
    ];
    const rows = computeRollbackLearning([ex1, ex2], outcomes);
    const manual = rows.find((r) => r.rollback === 'manual')!;
    expect(manual.incidentRate).toBeCloseTo(0.5);
  });
});
