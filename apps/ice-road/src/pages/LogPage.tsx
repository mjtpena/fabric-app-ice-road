import { useMemo, useState } from 'react';
import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  InlineError,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { ROLLBACK_LABEL } from '../domain/config';
import { computeRollbackLearning, evaluateExceptionStatus } from '../domain/rules';
import { loadFreezeData, recordOutcome } from '../domain/store';
import type { OutcomeResult, Schema } from '../model';

export function LogPage() {
  const { store, me } = useApp<Schema>();
  const state = useAsync(() => loadFreezeData(store), [store]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const data = state.data;

  const learning = useMemo(() => {
    if (!data) return [];
    return computeRollbackLearning(data.exceptions, data.outcomes);
  }, [data]);

  const approvedNeedingOutcome = useMemo(() => {
    if (!data?.freeze) return [];
    return data.exceptions.filter(
      (ex) => evaluateExceptionStatus(ex, data.votes, data.outcomes, data.freeze!.chairSub).status === 'approved',
    );
  }, [data]);

  async function handleRecord(exceptionId: string, result: OutcomeResult) {
    setError(null);
    setBanner(null);
    setBusyId(exceptionId);
    try {
      await recordOutcome(store, me, exceptionId, result);
      setBanner(`Outcome recorded as ${result}.`);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record outcome.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <PageHeader title="Crossing log" />

        <DataState state={state}>
          {() => (
            <div className="space-y-6">
              {error && <InlineError error={error} />}
              {banner && <Callout tone="ok" title="Outcome saved">{banner}</Callout>}

              <Section title="Rollback learning (observed incident rate vs configured factor)">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Rollback class</Th>
                        <Th numeric>Configured factor</Th>
                        <Th numeric>Completed</Th>
                        <Th numeric>Incidents</Th>
                        <Th numeric>Observed rate</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {learning.map((row) => (
                        <Tr key={row.rollback}>
                          <Td className="font-medium">{ROLLBACK_LABEL[row.rollback]}</Td>
                          <Td numeric className="font-mono">{row.configuredFactor.toFixed(1)}x</Td>
                          <Td numeric className="font-mono">{row.totalOutcomes}</Td>
                          <Td numeric className="font-mono">{row.incidents}</Td>
                          <Td numeric className="font-mono">{Math.round(row.incidentRate * 100)}%</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>

              <Section title="Record crossing outcome">
                <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                  {approvedNeedingOutcome.map((ex) => (
                    <div key={ex.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-medium text-sm text-fg">{ex.title}</div>
                        <div className="text-xs text-muted">{ex.service} · {ex.ownerName}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" disabled={busyId === ex.id} onClick={() => handleRecord(ex.id, 'clean')}>
                          Clean
                        </Button>
                        <Button size="sm" variant="secondary" disabled={busyId === ex.id} onClick={() => handleRecord(ex.id, 'incident')}>
                          Incident
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Section>

              <Section title="Recorded outcomes">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Exception</Th>
                        <Th>Result</Th>
                        <Th>Note</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {(data?.outcomes ?? []).map((o) => {
                        const ex = data?.exceptions.find((e) => e.id === o.exceptionId);
                        return (
                          <Tr key={o.id}>
                            <Td className="font-medium">{ex?.title ?? o.exceptionId}</Td>
                            <Td>
                              <Badge tone={o.result === 'clean' ? 'ok' : o.result === 'degraded' ? 'warn' : 'bad'}>
                                {o.result}
                              </Badge>
                            </Td>
                            <Td className="text-muted">{o.note ?? '—'}</Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
