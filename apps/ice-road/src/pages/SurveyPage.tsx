import { useMemo, useState } from 'react';
import { AppShell } from '@x10/shared/runtime';
import { Card, Checkbox, Field, Input, PageHeader, Section, Select, Stat, StatStrip } from '@x10/shared/ui';

import { computeRiskScore, computeTimeFactor } from '../domain/rules';
import type { RollbackClass } from '../model';

export function SurveyPage() {
  const [blast, setBlast] = useState(4);
  const [customerImpact, setCustomerImpact] = useState(3);
  const [rollback, setRollback] = useState<RollbackClass>('none');
  const [windowStart, setWindowStart] = useState('2025-12-16T02:00');
  const [peerReviewed, setPeerReviewed] = useState(true);

  const score = useMemo(
    () =>
      computeRiskScore({
        blast,
        customerImpact,
        rollback,
        windowStart: `${windowStart}:00.000Z`,
        peerReviewed,
      }),
    [blast, customerImpact, rollback, windowStart, peerReviewed],
  );

  const tf = useMemo(() => computeTimeFactor(`${windowStart}:00.000Z`), [windowStart]);

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <PageHeader title="Ice survey" />

        <StatStrip>
          <Stat label="Simulated risk score" value={score} tone={score >= 60 ? 'bad' : score >= 30 ? 'warn' : 'ok'} />
          <Stat label="Time factor" value={`${tf}x`} tone={tf > 1 ? 'warn' : 'ok'} />
          <Stat label="Review penalty" value={peerReviewed ? '0' : '+10'} />
        </StatStrip>

        <Section title="What-if risk calculator">
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Blast radius (1–5)" htmlFor="surv-blast">
                <Input id="surv-blast" type="number" min={1} max={5} value={blast} onChange={(e) => setBlast(Number(e.target.value))} />
              </Field>
              <Field label="Customer impact (1–5)" htmlFor="surv-impact">
                <Input id="surv-impact" type="number" min={1} max={5} value={customerImpact} onChange={(e) => setCustomerImpact(Number(e.target.value))} />
              </Field>
              <Field label="Rollback class" htmlFor="surv-rb">
                <Select id="surv-rb" value={rollback} onChange={(e) => setRollback(e.target.value as RollbackClass)}>
                  <option value="tested">Tested (0.5x)</option>
                  <option value="manual">Manual (1.0x)</option>
                  <option value="none">None (2.0x)</option>
                </Select>
              </Field>
              <Field label="Window start (UTC)" htmlFor="surv-time">
                <Input id="surv-time" type="datetime-local" value={windowStart} onChange={(e) => setWindowStart(e.target.value)} />
              </Field>
            </div>
            <Checkbox label="Peer reviewed" checked={peerReviewed} onChange={setPeerReviewed} />
          </Card>
        </Section>
      </div>
    </AppShell>
  );
}
