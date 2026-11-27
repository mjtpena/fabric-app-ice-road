import { useMemo, useState } from 'react';
import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Button,
  Callout,
  Card,
  Checkbox,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  TextArea,
} from '@x10/shared/ui';

import { checkWeeklyBudget, computeRiskScore, detectConflict } from '../domain/rules';
import { loadFreezeData, requestException } from '../domain/store';
import type { RollbackClass, Schema } from '../model';

export function PermitPage() {
  const { store, me } = useApp<Schema>();
  const state = useAsync(() => loadFreezeData(store), [store]);

  const data = state.data;
  const defaultStart = useMemo(() => {
    if (!data?.freeze) return new Date().toISOString().slice(0, 16);
    const d = new Date(new Date(data.freeze.startsOn).getTime() + 9 * 86_400_000 + 11 * 3_600_000);
    return d.toISOString().slice(0, 16);
  }, [data]);
  const defaultEnd = useMemo(() => {
    if (!data?.freeze) return new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 16);
    const d = new Date(new Date(data.freeze.startsOn).getTime() + 9 * 86_400_000 + 13 * 3_600_000);
    return d.toISOString().slice(0, 16);
  }, [data]);

  const [title, setTitle] = useState('');
  const [service, setService] = useState('checkout');
  const [dependsOn, setDependsOn] = useState('payments');
  const [windowStart, setWindowStart] = useState('');
  const [windowEnd, setWindowEnd] = useState('');
  const [blast, setBlast] = useState(3);
  const [customerImpact, setCustomerImpact] = useState(3);
  const [rollback, setRollback] = useState<RollbackClass>('tested');
  const [peerReviewed, setPeerReviewed] = useState(true);
  const [emergency, setEmergency] = useState(false);
  const [justification, setJustification] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const effectiveStart = windowStart || defaultStart;
  const effectiveEnd = windowEnd || defaultEnd;

  const liveScore = useMemo(
    () =>
      computeRiskScore({
        blast,
        customerImpact,
        rollback,
        windowStart: `${effectiveStart}:00.000Z`,
        peerReviewed,
      }),
    [blast, customerImpact, rollback, effectiveStart, peerReviewed],
  );

  const liveBudget = useMemo(() => {
    if (!data?.freeze) return null;
    return checkWeeklyBudget(
      data.freeze,
      {
        blast,
        customerImpact,
        rollback,
        windowStart: `${effectiveStart}:00.000Z`,
        peerReviewed,
        emergency,
      },
      data.exceptions,
      data.votes,
      data.outcomes,
    );
  }, [data, blast, customerImpact, rollback, effectiveStart, peerReviewed, emergency]);

  const liveConflict = useMemo(() => {
    if (!data?.freeze) return null;
    return detectConflict(
      {
        service,
        dependsOn,
        windowStart: `${effectiveStart}:00.000Z`,
        windowEnd: `${effectiveEnd}:00.000Z`,
      },
      data.exceptions,
      data.votes,
      data.outcomes,
      data.freeze.chairSub,
    );
  }, [data, service, dependsOn, effectiveStart, effectiveEnd]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const created = await requestException(store, me, {
        title,
        service,
        dependsOn,
        windowStart: `${effectiveStart}:00.000Z`,
        windowEnd: `${effectiveEnd}:00.000Z`,
        blast,
        customerImpact,
        rollback,
        peerReviewed,
        emergency,
        justification,
      });
      setSuccess(`Permit submitted for "${created.title}" (risk ${liveScore}).`);
      setTitle('');
      setJustification('');
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Permit request failed.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <PageHeader title="Permit" />

        <DataState state={state}>
          {() => (
            <div className="space-y-6">
              <StatStrip>
                <Stat
                  label="Live risk score"
                  value={liveScore}
                  tone={liveScore >= 60 ? 'bad' : liveScore >= 30 ? 'warn' : 'ok'}
                />
                <Stat
                  label="Week budget remaining"
                  value={liveBudget ? `${liveBudget.remaining} pts` : '—'}
                  tone={liveBudget && !liveBudget.ok ? 'bad' : 'info'}
                />
                <Stat
                  label="Dependency check"
                  value={liveConflict?.hasConflict ? 'Conflict' : 'Clear'}
                  tone={liveConflict?.hasConflict ? 'bad' : 'ok'}
                />
              </StatStrip>

              <Section title="Change-freeze exception request">
                <Card className="p-5">
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="Title" htmlFor="perm-title">
                        <Input
                          id="perm-title"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Checkout TLS certificate rotation"
                          minLength={5}
                          maxLength={100}
                          required
                        />
                      </Field>

                      <Field label="Service" htmlFor="perm-service">
                        <Input
                          id="perm-service"
                          value={service}
                          onChange={(e) => setService(e.target.value)}
                          maxLength={40}
                          required
                        />
                      </Field>

                      <Field label="Depends on (comma-separated)" htmlFor="perm-deps">
                        <Input
                          id="perm-deps"
                          value={dependsOn}
                          onChange={(e) => setDependsOn(e.target.value)}
                          placeholder="payments, auth"
                          maxLength={200}
                        />
                      </Field>

                      <Field label="Rollback class" htmlFor="perm-rb">
                        <Select
                          id="perm-rb"
                          value={rollback}
                          onChange={(e) => setRollback(e.target.value as RollbackClass)}
                        >
                          <option value="tested">Tested rollback (0.5x)</option>
                          <option value="manual">Manual rollback (1.0x)</option>
                          <option value="none">No rollback (2.0x)</option>
                        </Select>
                      </Field>

                      <Field label="Window start (UTC)" htmlFor="perm-start">
                        <Input
                          id="perm-start"
                          type="datetime-local"
                          value={effectiveStart}
                          onChange={(e) => setWindowStart(e.target.value)}
                          required
                        />
                      </Field>

                      <Field label="Window end (UTC)" htmlFor="perm-end">
                        <Input
                          id="perm-end"
                          type="datetime-local"
                          value={effectiveEnd}
                          onChange={(e) => setWindowEnd(e.target.value)}
                          required
                        />
                      </Field>

                      <Field label="Blast radius (1–5)" htmlFor="perm-blast">
                        <Input
                          id="perm-blast"
                          type="number"
                          min={1}
                          max={5}
                          value={blast}
                          onChange={(e) => setBlast(Number(e.target.value))}
                        />
                      </Field>

                      <Field label="Customer impact (1–5)" htmlFor="perm-impact">
                        <Input
                          id="perm-impact"
                          type="number"
                          min={1}
                          max={5}
                          value={customerImpact}
                          onChange={(e) => setCustomerImpact(Number(e.target.value))}
                        />
                      </Field>
                    </div>

                    <div className="flex flex-wrap gap-6">
                      <Checkbox
                        label="Peer reviewed (avoids +10 penalty)"
                        checked={peerReviewed}
                        onChange={setPeerReviewed}
                      />
                      {me.isAdmin && (
                        <Checkbox
                          label="Emergency override (Chair only)"
                          checked={emergency}
                          onChange={setEmergency}
                        />
                      )}
                    </div>

                    <Field label="Justification" htmlFor="perm-just">
                      <TextArea
                        id="perm-just"
                        value={justification}
                        onChange={(e) => setJustification(e.target.value)}
                        rows={3}
                        maxLength={500}
                        required
                      />
                    </Field>

                    {liveConflict?.hasConflict && (
                      <Callout tone="bad" title="Dependency conflict">
                        {liveConflict.reason}
                      </Callout>
                    )}

                    {liveBudget && !liveBudget.ok && (
                      <Callout tone="warn" title="Weekly budget exceeded">
                        {liveBudget.reason}
                      </Callout>
                    )}

                    {error && <InlineError error={error} />}
                    {success && <Callout tone="ok" title="Submitted">{success}</Callout>}

                    <div className="flex justify-end">
                      <Button type="submit" disabled={saving}>
                        {saving ? 'Submitting…' : 'Submit permit request'}
                      </Button>
                    </div>
                  </form>
                </Card>
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
