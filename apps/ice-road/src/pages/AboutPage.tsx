import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  DEFAULT_WEEKLY_BUDGET,
  DEPENDENCY_CONFLICT_HOURS,
  MAX_STANDARD_WINDOW_HOURS,
  QUORUM,
  ROLLBACK_FACTOR,
  UNREVIEWED_PENALTY,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <PageHeader title="About Ice Road" />

        <Section title="Purpose">
          <p className="text-sm text-muted leading-relaxed">
            Ice Road manages change-freeze exceptions with a deterministic risk score, a weekly risk
            budget visualised as ice thickness across a frozen lake, CAB quorum enforcement,
            dependency conflict blocking, and post-change outcome learning.
          </p>
        </Section>

        <Section title="Rules and thresholds">
          <TableWrap>
            <Table>
              <thead>
                <Tr>
                  <Th>Rule</Th>
                  <Th>Threshold</Th>
                </Tr>
              </thead>
              <tbody>
                <Tr>
                  <Td>Rollback factors</Td>
                  <Td className="font-mono">
                    tested {ROLLBACK_FACTOR.tested}x · manual {ROLLBACK_FACTOR.manual}x · none {ROLLBACK_FACTOR.none}x
                  </Td>
                </Tr>
                <Tr>
                  <Td>Un-reviewed penalty</Td>
                  <Td className="font-mono">+{UNREVIEWED_PENALTY} pts</Td>
                </Tr>
                <Tr>
                  <Td>Weekly risk budget</Td>
                  <Td className="font-mono">{DEFAULT_WEEKLY_BUDGET} pts / week</Td>
                </Tr>
                <Tr>
                  <Td>CAB quorum</Td>
                  <Td className="font-mono">
                    {QUORUM.standardApprovals} approvals incl. service team (owner cannot vote)
                  </Td>
                </Tr>
                <Tr>
                  <Td>Dependency buffer & max window</Td>
                  <Td className="font-mono">
                    {DEPENDENCY_CONFLICT_HOURS}h separation · &gt;{MAX_STANDARD_WINDOW_HOURS}h requires Chair
                  </Td>
                </Tr>
              </tbody>
            </Table>
          </TableWrap>
        </Section>

        <Callout tone="neutral" title="Process support">
          Ice Road supports internal change-advisory-board governance. It does not replace formal
          regulatory change-control sign-offs or incident management procedures.
        </Callout>
      </div>
    </AppShell>
  );
}
