import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type {
  Freeze,
  FreezeException,
  Outcome,
  OutcomeResult,
  RollbackClass,
  Schema,
  Vote,
  VoteChoice,
} from '../model';
import {
  checkWeeklyBudget,
  detectConflict,
  requiresChairForWindow,
  windowHours,
} from './rules';

export interface FreezeData {
  freeze: Freeze | null;
  exceptions: FreezeException[];
  votes: Vote[];
  outcomes: Outcome[];
}

export async function loadFreezeData(store: DataStore<Schema>): Promise<FreezeData> {
  const [freezes, exceptions, votes, outcomes] = await Promise.all([
    store.repo('Freeze').list(),
    store.repo('Exception').list(),
    store.repo('Vote').list(),
    store.repo('Outcome').list(),
  ]);
  return {
    freeze: freezes[0] ?? null,
    exceptions: [...exceptions].sort((a, b) => a.windowStart.localeCompare(b.windowStart)),
    votes: [...votes].sort((a, b) => a.at.localeCompare(b.at)),
    outcomes: [...outcomes].sort((a, b) => a.at.localeCompare(b.at)),
  };
}

export interface PermitInput {
  title: string;
  service: string;
  dependsOn: string;
  windowStart: string;
  windowEnd: string;
  blast: number;
  customerImpact: number;
  rollback: RollbackClass;
  peerReviewed: boolean;
  emergency: boolean;
  justification: string;
}

export async function requestException(
  store: DataStore<Schema>,
  actor: Person,
  input: PermitInput,
  now: Date = new Date(),
): Promise<FreezeException> {
  const data = await loadFreezeData(store);
  if (!data.freeze) throw new RuleError('No active change freeze found.');

  if (input.emergency && !actor.isAdmin) {
    throw new PermissionError('Only the CAB Chair can mark an exception as emergency.');
  }

  const hrs = windowHours(input.windowStart, input.windowEnd);
  if (hrs <= 0) throw new RuleError('Window end must be after window start.');
  if (requiresChairForWindow(input.windowStart, input.windowEnd) && !actor.isAdmin) {
    throw new PermissionError('Windows longer than 4 hours require the CAB Chair.');
  }

  const conflict = detectConflict(
    input,
    data.exceptions,
    data.votes,
    data.outcomes,
    data.freeze.chairSub,
  );
  if (conflict.hasConflict) {
    throw new RuleError(conflict.reason ?? 'Window conflicts with an approved exception.');
  }

  const budget = checkWeeklyBudget(
    data.freeze,
    input,
    data.exceptions,
    data.votes,
    data.outcomes,
  );
  if (!budget.ok) {
    throw new RuleError(budget.reason ?? 'Weekly risk budget exceeded.');
  }

  return store.repo('Exception').create({
    freezeId: data.freeze.id,
    ownerSub: actor.sub,
    ownerName: actor.displayName,
    title: input.title.trim(),
    service: input.service.trim(),
    dependsOn: input.dependsOn.trim(),
    windowStart: new Date(input.windowStart).toISOString(),
    windowEnd: new Date(input.windowEnd).toISOString(),
    blast: input.blast,
    customerImpact: input.customerImpact,
    rollback: input.rollback,
    peerReviewed: input.peerReviewed,
    emergency: input.emergency,
    justification: input.justification.trim(),
    createdAt: now.toISOString(),
  });
}

export async function castVote(
  store: DataStore<Schema>,
  actor: Person,
  exceptionId: string,
  voterTeam: string,
  vote: VoteChoice,
  comment?: string,
  now: Date = new Date(),
): Promise<Vote> {
  const data = await loadFreezeData(store);
  if (!data.freeze) throw new RuleError('No active change freeze found.');
  const ex = data.exceptions.find((e) => e.id === exceptionId);
  if (!ex) throw new RuleError('Exception not found.');

  if (ex.ownerSub === actor.sub) {
    throw new PermissionError('The exception owner cannot vote on their own request.');
  }

  const alreadyVoted = data.votes.some(
    (v) => v.exceptionId === exceptionId && v.voterSub === actor.sub,
  );
  if (alreadyVoted) {
    throw new RuleError('You have already voted on this exception.');
  }

  return store.repo('Vote').create({
    exceptionId: ex.id,
    freezeId: data.freeze.id,
    voterSub: actor.sub,
    voterTeam: voterTeam.trim(),
    vote,
    comment: comment?.trim() || null,
    at: now.toISOString(),
  });
}

export async function recordOutcome(
  store: DataStore<Schema>,
  actor: Person,
  exceptionId: string,
  result: OutcomeResult,
  note?: string,
  now: Date = new Date(),
): Promise<Outcome> {
  const data = await loadFreezeData(store);
  if (!data.freeze) throw new RuleError('No active change freeze found.');
  const ex = data.exceptions.find((e) => e.id === exceptionId);
  if (!ex) throw new RuleError('Exception not found.');
  if (ex.ownerSub !== actor.sub && !actor.isAdmin) {
    throw new PermissionError('Only the exception owner or chair can record the outcome.');
  }

  return store.repo('Outcome').create({
    exceptionId: ex.id,
    freezeId: data.freeze.id,
    ownerSub: actor.sub,
    result,
    note: note?.trim() || null,
    at: now.toISOString(),
  });
}
