import { useMemo } from 'react';
import { SimpleBarChart } from '@x10/shared/charts';
import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import { Button, Card, DataState, PageHeader, Section, Stat, StatStrip } from '@x10/shared/ui';

import { computeWeeklyBudgets } from '../domain/rules';
import { loadFreezeData } from '../domain/store';
import type { Schema } from '../model';

export function ThawPage() {
  const { store } = useApp<Schema>();
  const state = useAsync(() => loadFreezeData(store), [store]);
  const data = state.data;

  const weeks = useMemo(() => {
    if (!data?.freeze) return [];
    return computeWeeklyBudgets(data.freeze, data.exceptions, data.votes, data.outcomes);
  }, [data]);

  const chartData = useMemo(
    () => weeks.map((w) => ({ label: w.label, used: w.used, remaining: Math.max(0, w.remaining) })),
    [weeks],
  );

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <PageHeader
          title="Thaw report"
          actions={
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              Print report
            </Button>
          }
        />

        <DataState state={state}>
          {() => (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Freeze" value={data?.freeze?.name ?? '—'} />
                <Stat label="Total exceptions" value={data?.exceptions.length ?? 0} />
                <Stat label="Outcomes logged" value={data?.outcomes.length ?? 0} />
              </StatStrip>

              <Section title="Weekly risk budget draw">
                <Card className="p-4">
                  <SimpleBarChart
                    title="Weekly risk points used"
                    summary={`Weekly risk budget is ${data?.freeze?.weeklyBudget ?? 120} points per week.`}
                    data={chartData}
                    xKey="label"
                    series={[{ key: 'used', label: 'Risk points used' }]}
                    height={220}
                  />
                </Card>
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
