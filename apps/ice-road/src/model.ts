import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type RollbackClass = 'none' | 'manual' | 'tested';
export type VoteChoice = 'approve' | 'reject' | 'abstain';
export type OutcomeResult = 'clean' | 'degraded' | 'incident' | 'rolled-back';

export const limits = {
  freezeName: { min: 3, max: 60 },
  title: { min: 5, max: 100 },
  service: { min: 2, max: 40 },
  dependsOn: { max: 200 },
  justification: { max: 500 },
  voterTeam: { min: 2, max: 40 },
  voteComment: { max: 200 },
  outcomeNote: { max: 300 },
} as const;

export interface Freeze {
  id: string;
  name: string;
  startsOn: string;
  endsOn: string;
  weeklyBudget: number;
  maxPerWeek: number;
  chairSub: string;
}

export interface FreezeException {
  id: string;
  freezeId: string;
  ownerSub: string;
  ownerName: string;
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
  createdAt: string;
}

export interface Vote {
  id: string;
  exceptionId: string;
  freezeId: string;
  voterSub: string;
  voterTeam: string;
  vote: VoteChoice;
  comment: string | null;
  at: string;
}

export interface Outcome {
  id: string;
  exceptionId: string;
  freezeId: string;
  ownerSub: string;
  result: OutcomeResult;
  note: string | null;
  at: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Freeze: Freeze;
  Exception: FreezeException;
  Vote: Vote;
  Outcome: Outcome;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Freeze: {
    name: 'Freeze',
    fields: {
      id: 'uuid',
      name: 'text',
      startsOn: 'date',
      endsOn: 'date',
      weeklyBudget: 'int',
      maxPerWeek: 'int',
      chairSub: 'text',
    },
  },
  Exception: {
    name: 'Exception',
    fields: {
      id: 'uuid',
      freezeId: 'uuid',
      ownerSub: 'text',
      ownerName: 'text',
      title: 'text',
      service: 'text',
      dependsOn: 'text',
      windowStart: 'date',
      windowEnd: 'date',
      blast: 'int',
      customerImpact: 'int',
      rollback: 'set',
      peerReviewed: 'bool',
      emergency: 'bool',
      justification: 'text',
      createdAt: 'date',
    },
  },
  Vote: {
    name: 'Vote',
    fields: {
      id: 'uuid',
      exceptionId: 'uuid',
      freezeId: 'uuid',
      voterSub: 'text',
      voterTeam: 'text',
      vote: 'set',
      comment: 'text',
      at: 'date',
    },
  },
  Outcome: {
    name: 'Outcome',
    fields: {
      id: 'uuid',
      exceptionId: 'uuid',
      freezeId: 'uuid',
      ownerSub: 'text',
      result: 'set',
      note: 'text',
      at: 'date',
    },
  },
};
