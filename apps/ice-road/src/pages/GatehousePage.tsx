import { useMemo, useState } from 'react';
import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  EmptyState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Stat,
  StatStrip,
} from '@x10/shared/ui';

import { computeRiskScore, evaluateExceptionStatus } from '../domain/rules';
import { castVote, loadFreezeData } from '../domain/store';
import type { Schema, VoteChoice } from '../model';

export function GatehousePage() {
  const { store, me } = useApp<Schema>();
  const state = useAsync(() => loadFreezeData(store), [store]);
  usePolling(state.reload, 5000);

  const [voterTeam, setVoterTeam] = useState('checkout');
  const [comment, setComment] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const data = state.data;

  const pending = useMemo(() => {
    if (!data?.freeze) return [];
    return data.exceptions
      .map((ex) => ({
        ex,
        score: computeRiskScore(ex),
        evalRes: evaluateExceptionStatus(ex, data.votes, data.outcomes, data.freeze!.chairSub),
      }))
      .filter((x) => x.evalRes.status === 'pending');
  }, [data]);

  async function handleVote(exceptionId: string, vote: VoteChoice) {
    setError(null);
    setBanner(null);
    setBusyId(exceptionId);
    try {
      await castVote(store, me, exceptionId, voterTeam, vote, comment);
      setBanner(`Recorded ${vote} vote as ${voterTeam}.`);
      setComment('');
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vote failed.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <PageHeader title="Gatehouse" />

        <DataState state={state}>
          {() => (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Pending CAB vote" value={pending.length} tone={pending.length > 0 ? 'warn' : 'ok'} />
                <Stat label="Quorum" value="2 approvals (incl. service team)" />
                <Stat label="Signed in as" value={me.displayName} />
              </StatStrip>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Your team (for service-team quorum)" htmlFor="gh-team">
                  <Input id="gh-team" value={voterTeam} onChange={(e) => setVoterTeam(e.target.value)} maxLength={40} />
                </Field>
                <Field label="Vote comment (optional)" htmlFor="gh-comment">
                  <Input id="gh-comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={200} />
                </Field>
              </div>

              {error && <InlineError error={error} />}
              {banner && <Callout tone="ok" title="Vote recorded">{banner}</Callout>}

              <Section title="Pending exceptions">
                {pending.length === 0 ? (
                  <EmptyState title="Gatehouse clear">No pending exceptions waiting for CAB votes.</EmptyState>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                    {pending.map(({ ex, score, evalRes }) => {
                      const isOwner = ex.ownerSub === me.sub;
                      return (
                        <div key={ex.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-fg">{ex.title}</span>
                              <Badge tone="warn">Risk {score}</Badge>
                              <Badge tone="neutral">{ex.service}</Badge>
                            </div>
                            <div className="text-xs text-muted mt-0.5">
                              Owner: {ex.ownerName} · Approvals: {evalRes.approvals}/2 · Service team:{' '}
                              {evalRes.hasServiceTeamApproval ? 'Yes' : 'Needed'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              disabled={busyId === ex.id}
                              onClick={() => handleVote(ex.id, 'approve')}
                            >
                              {isOwner ? 'Approve (owner blocked)' : 'Approve'}
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busyId === ex.id}
                              onClick={() => handleVote(ex.id, 'reject')}
                            >
                              Reject
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
