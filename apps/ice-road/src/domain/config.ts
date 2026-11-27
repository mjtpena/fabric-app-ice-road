import type { RollbackClass } from '../model';

/** Rollback multiplier in the risk score formula. */
export const ROLLBACK_FACTOR: Record<RollbackClass, number> = {
  tested: 0.5,
  manual: 1.0,
  none: 2.0,
};

/** Safe maintenance window: Tue–Thu (days 2, 3, 4 UTC) between 10:00 and 15:00 UTC. */
export const SAFE_WINDOW = {
  days: [2, 3, 4] as readonly number[],
  startHour: 10,
  endHour: 15,
  outsideMultiplier: 1.5,
} as const;

/** Penalty added when a change has not been peer-reviewed. */
export const UNREVIEWED_PENALTY = 10;

/** Minimum separation in hours between changes on dependent services. */
export const DEPENDENCY_CONFLICT_HOURS = 4;

/** Maximum window length in hours before chair approval is required. */
export const MAX_STANDARD_WINDOW_HOURS = 4;

/** Quorum: approvals needed for standard vs emergency exceptions. */
export const QUORUM = {
  standardApprovals: 2,
  emergencyApprovals: 1,
  emergencyReviewHours: 24,
} as const;

/** Default weekly risk budget points. */
export const DEFAULT_WEEKLY_BUDGET = 120;

/** Peak trading days (month-day) that trigger the 1.5x timeFactor. */
export const PEAK_TRADING_MMDD: readonly string[] = ['12-23', '12-24', '12-26', '12-31'];

export const ROLLBACK_LABEL: Record<RollbackClass, string> = {
  tested: 'Tested rollback',
  manual: 'Manual rollback',
  none: 'No rollback',
};
