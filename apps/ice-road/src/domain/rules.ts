import type { Freeze, FreezeException, Outcome, RollbackClass, Vote } from '../model';
import {
  DEPENDENCY_CONFLICT_HOURS,
  MAX_STANDARD_WINDOW_HOURS,
  PEAK_TRADING_MMDD,
  QUORUM,
  ROLLBACK_FACTOR,
  SAFE_WINDOW,
  UNREVIEWED_PENALTY,
} from './config';

// ── Rule 1: Risk score ────────────────────────────────────────────────────────

export interface RiskInput {
  blast: number;
  customerImpact: number;
  rollback: RollbackClass;
  windowStart: string | Date;
  peerReviewed: boolean;
}

export function isPeakTradingDay(dt: Date): boolean {
  const mmdd = dt.toISOString().slice(5, 10);
  return PEAK_TRADING_MMDD.includes(mmdd);
}

export function computeTimeFactor(windowStart: string | Date): number {
  const dt = typeof windowStart === 'string' ? new Date(windowStart) : windowStart;
  const dow = dt.getUTCDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  const hour = dt.getUTCHours();
  const inSafeDay = SAFE_WINDOW.days.includes(dow);
  const inSafeHour = hour >= SAFE_WINDOW.startHour && hour < SAFE_WINDOW.endHour;
  if (!inSafeDay || !inSafeHour || isPeakTradingDay(dt)) {
    return SAFE_WINDOW.outsideMultiplier;
  }
  return 1.0;
}

/**
 * Rule 1: round(blast * customerImpact * rollbackFactor * timeFactor * 100 / 50)
 * + 10 if un-reviewed, clamped to [0, 100].
 */
export function computeRiskScore(input: RiskInput): number {
  const rb = ROLLBACK_FACTOR[input.rollback];
  const tf = computeTimeFactor(input.windowStart);
  const raw = Math.round((input.blast * input.customerImpact * rb * tf * 100) / 50);
  const withReview = raw + (input.peerReviewed ? 0 : UNREVIEWED_PENALTY);
  return Math.max(0, Math.min(100, withReview));
}

// ── Rule 3: Quorum & status ───────────────────────────────────────────────────

export type ExceptionStatus = 'pending' | 'approved' | 'rejected' | 'done';

export function evaluateExceptionStatus(
  ex: FreezeException,
  votes: readonly Vote[],
  outcomes: readonly Outcome[],
  chairSub: string,
): {
  status: ExceptionStatus;
  approvals: number;
  hasServiceTeamApproval: boolean;
  chairRejected: boolean;
  outcome: Outcome | null;
} {
  const exOutcome = outcomes.find((o) => o.exceptionId === ex.id) ?? null;
  const exVotes = votes.filter((v) => v.exceptionId === ex.id && v.voterSub !== ex.ownerSub);

  const chairRejected = exVotes.some((v) => v.voterSub === chairSub && v.vote === 'reject');
  const anyRejected = exVotes.some((v) => v.vote === 'reject');
  const approvals = exVotes.filter((v) => v.vote === 'approve');
  const hasServiceTeamApproval = approvals.some(
    (v) => v.voterTeam.trim().toLowerCase() === ex.service.trim().toLowerCase(),
  );

  if (exOutcome) {
    return {
      status: 'done',
      approvals: approvals.length,
      hasServiceTeamApproval,
      chairRejected,
      outcome: exOutcome,
    };
  }

  if (chairRejected || anyRejected) {
    return {
      status: 'rejected',
      approvals: approvals.length,
      hasServiceTeamApproval,
      chairRejected,
      outcome: null,
    };
  }

  const quorumMet = ex.emergency
    ? approvals.length >= QUORUM.emergencyApprovals
    : approvals.length >= QUORUM.standardApprovals && hasServiceTeamApproval;

  return {
    status: quorumMet ? 'approved' : 'pending',
    approvals: approvals.length,
    hasServiceTeamApproval,
    chairRejected: false,
    outcome: null,
  };
}

// ── Rule 2: Weekly risk budget ────────────────────────────────────────────────

export function freezeWeekIndex(freeze: Freeze, isoDate: string | Date): number {
  const startMs = new Date(freeze.startsOn).getTime();
  const dtMs = (typeof isoDate === 'string' ? new Date(isoDate) : isoDate).getTime();
  return Math.max(0, Math.floor((dtMs - startMs) / (7 * 86_400_000)));
}

export interface WeekBudget {
  weekIndex: number;
  label: string;
  budget: number;
  used: number;
  remaining: number;
  overBudget: boolean;
  exceptionCount: number;
}

export function computeWeeklyBudgets(
  freeze: Freeze,
  exceptions: readonly FreezeException[],
  votes: readonly Vote[],
  outcomes: readonly Outcome[],
): WeekBudget[] {
  const startMs = new Date(freeze.startsOn).getTime();
  const endMs = new Date(freeze.endsOn).getTime();
  const totalWeeks = Math.max(1, Math.ceil((endMs - startMs) / (7 * 86_400_000)));

  const weeks: WeekBudget[] = Array.from({ length: totalWeeks }, (_, i) => ({
    weekIndex: i,
    label: `Week ${i + 1}`,
    budget: freeze.weeklyBudget,
    used: 0,
    remaining: freeze.weeklyBudget,
    overBudget: false,
    exceptionCount: 0,
  }));

  for (const ex of exceptions) {
    const evalRes = evaluateExceptionStatus(ex, votes, outcomes, freeze.chairSub);
    if (evalRes.status !== 'approved' && evalRes.status !== 'done') continue;
    const idx = Math.min(totalWeeks - 1, freezeWeekIndex(freeze, ex.windowStart));
    const score = computeRiskScore(ex);
    weeks[idx].used += score;
    weeks[idx].exceptionCount += 1;
  }

  for (const w of weeks) {
    w.remaining = w.budget - w.used;
    w.overBudget = w.remaining < 0;
  }

  return weeks;
}

export function checkWeeklyBudget(
  freeze: Freeze,
  candidate: RiskInput & { emergency: boolean },
  exceptions: readonly FreezeException[],
  votes: readonly Vote[],
  outcomes: readonly Outcome[],
): { ok: boolean; remaining: number; score: number; reason?: string } {
  const weeks = computeWeeklyBudgets(freeze, exceptions, votes, outcomes);
  const idx = Math.min(weeks.length - 1, freezeWeekIndex(freeze, candidate.windowStart));
  const w = weeks[idx];
  const score = computeRiskScore(candidate);
  const remaining = w.remaining;

  if (score > remaining && !candidate.emergency) {
    return {
      ok: false,
      remaining,
      score,
      reason: `Risk score ${score} exceeds Week ${idx + 1} remaining budget (${remaining} pts left). Mark as emergency (chair) or lower risk.`,
    };
  }
  return { ok: true, remaining, score };
}

// ── Rule 4: Conflicts ─────────────────────────────────────────────────────────

export function parseDeps(dependsOn: string): string[] {
  return dependsOn
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export interface ConflictResult {
  hasConflict: boolean;
  conflictingException: FreezeException | null;
  reason?: string;
}

export function windowHours(start: string, end: string): number {
  return (new Date(end).getTime() - new Date(start).getTime()) / 3_600_000;
}

export function detectConflict(
  candidate: Pick<FreezeException, 'service' | 'dependsOn' | 'windowStart' | 'windowEnd'> & { id?: string },
  existing: readonly FreezeException[],
  votes: readonly Vote[],
  outcomes: readonly Outcome[],
  chairSub: string,
): ConflictResult {
  const cStart = new Date(candidate.windowStart).getTime();
  const cEnd = new Date(candidate.windowEnd).getTime();
  const cSvc = candidate.service.trim().toLowerCase();
  const cDeps = new Set(parseDeps(candidate.dependsOn));
  const sepMs = DEPENDENCY_CONFLICT_HOURS * 3_600_000;

  for (const other of existing) {
    if (candidate.id && other.id === candidate.id) continue;
    const st = evaluateExceptionStatus(other, votes, outcomes, chairSub).status;
    if (st !== 'approved' && st !== 'done') continue;

    const oStart = new Date(other.windowStart).getTime();
    const oEnd = new Date(other.windowEnd).getTime();
    const oSvc = other.service.trim().toLowerCase();
    const oDeps = new Set(parseDeps(other.dependsOn));

    // Same service overlap
    if (cSvc === oSvc && cStart < oEnd && cEnd > oStart) {
      return {
        hasConflict: true,
        conflictingException: other,
        reason: `Overlaps approved exception "${other.title}" on ${other.service}.`,
      };
    }

    // Dependency within 4 hours
    const related = cDeps.has(oSvc) || oDeps.has(cSvc);
    if (related && cStart < oEnd + sepMs && cEnd + sepMs > oStart) {
      return {
        hasConflict: true,
        conflictingException: other,
        reason: `Within ${DEPENDENCY_CONFLICT_HOURS}h of approved dependency exception "${other.title}" (${other.service}).`,
      };
    }
  }

  return { hasConflict: false, conflictingException: null };
}

export function requiresChairForWindow(start: string, end: string): boolean {
  return windowHours(start, end) > MAX_STANDARD_WINDOW_HOURS;
}

// ── Rule 5: Learning (incident rate per rollback class) ───────────────────────

export interface RollbackLearningRow {
  rollback: RollbackClass;
  configuredFactor: number;
  totalOutcomes: number;
  incidents: number;
  incidentRate: number;
}

export function computeRollbackLearning(
  exceptions: readonly FreezeException[],
  outcomes: readonly Outcome[],
): RollbackLearningRow[] {
  const classes: RollbackClass[] = ['tested', 'manual', 'none'];
  const exById = new Map(exceptions.map((e) => [e.id, e]));

  return classes.map((rb) => {
    const matching = outcomes.filter((o) => exById.get(o.exceptionId)?.rollback === rb);
    const incidents = matching.filter((o) => o.result === 'incident' || o.result === 'rolled-back').length;
    return {
      rollback: rb,
      configuredFactor: ROLLBACK_FACTOR[rb],
      totalOutcomes: matching.length,
      incidents,
      incidentRate: matching.length > 0 ? incidents / matching.length : 0,
    };
  });
}
