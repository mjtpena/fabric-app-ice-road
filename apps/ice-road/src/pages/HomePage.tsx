import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  FloatingPanel,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  type LensOption,
  type TodayItem,
} from '@x10/shared/ui';

import { IceRoadSvg, type IceLens, type RoadExceptionItem } from '../centrepiece/IceRoadSvg';
import {
  computeRiskScore,
  computeWeeklyBudgets,
  detectConflict,
  evaluateExceptionStatus,
  freezeWeekIndex,
  type ExceptionStatus,
} from '../domain/rules';
import { loadFreezeData } from '../domain/store';
import type { Schema } from '../model';

const LENSES: LensOption<IceLens>[] = [
  { value: 'risk', label: 'Risk score' },
  { value: 'status', label: 'Status' },
  { value: 'service', label: 'Service' },
  { value: 'team', label: 'Team' },
  { value: 'hour', label: 'Window hour' },
];

const STATUS_TONE: Record<ExceptionStatus, 'ok' | 'info' | 'warn' | 'bad'> = {
  done: 'ok',
  approved: 'info',
  pending: 'warn',
  rejected: 'bad',
};

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<IceLens>('status');
  const [roleView, setRoleView] = useState<'chair' | 'cab' | 'requester'>(me.isAdmin ? 'chair' : 'cab');
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const state = useAsync(() => loadFreezeData(store), [store]);
  usePolling(state.reload, 5000);

  useHotkeys({
    '1': () => setLens('risk'),
    '2': () => setLens('status'),
    '3': () => setLens('service'),
    '4': () => setLens('team'),
    '5': () => setLens('hour'),
    v: () => setRoleView((r) => (r === 'chair' ? 'cab' : r === 'cab' ? 'requester' : 'chair')),
    Escape: () => setFocusedId(null),
  });

  const data = state.data;

  const { weeks, items } = useMemo(() => {
    if (!data?.freeze) return { weeks: [], items: [] as RoadExceptionItem[] };
    const wks = computeWeeklyBudgets(data.freeze, data.exceptions, data.votes, data.outcomes);
    const list: RoadExceptionItem[] = data.exceptions.map((ex) => {
      const ev = evaluateExceptionStatus(ex, data.votes, data.outcomes, data.freeze!.chairSub);
      const conflict = detectConflict(ex, data.exceptions, data.votes, data.outcomes, data.freeze!.chairSub);
      return {
        ex,
        score: computeRiskScore(ex),
        status: ev.status,
        weekIndex: freezeWeekIndex(data.freeze!, ex.windowStart),
        hasConflict: conflict.hasConflict,
      };
    });
    return { weeks: wks, items: list };
  }, [data]);

  const todayItems: TodayItem[] = useMemo(() => {
    if (!data?.freeze) return [];
    const list: TodayItem[] = [];

    const pending = items.filter((i) => i.status === 'pending');
    if (pending[0]) {
      list.push({
        id: `pending:${pending[0].ex.id}`,
        severity: 'warn',
        title: `${pending.length} waiting for CAB vote — ${pending[0].ex.title}`,
        meta: `Risk ${pending[0].score} · ${pending[0].ex.service}`,
      });
    }

    const conflicting = items.find((i) => i.status === 'pending' && i.hasConflict);
    if (conflicting) {
      list.push({
        id: `conflict:${conflicting.ex.id}`,
        severity: 'bad',
        title: `Conflict on ${conflicting.ex.service} — ${conflicting.ex.title}`,
        meta: 'Within 4h of approved dependency',
      });
    }

    const week2 = weeks[1] ?? weeks[0];
    if (week2) {
      list.push({
        id: `budget:${items.find((i) => i.weekIndex === week2.weekIndex)?.ex.id ?? 'week-budget'}`,
        severity: week2.remaining < 25 ? 'warn' : 'info',
        title: `${week2.label} budget: ${week2.remaining} of ${week2.budget} pts left`,
        meta: `${week2.exceptionCount} approved changes`,
      });
    }

    const approved = items.filter((i) => i.status === 'approved');
    if (approved[0]) {
      list.push({
        id: `next:${approved[0].ex.id}`,
        severity: 'ok',
        title: `Next crossing: ${approved[0].ex.title}`,
        meta: `${approved[0].ex.windowStart.slice(0, 16).replace('T', ' ')} UTC`,
      });
    }

    return list.slice(0, 5);
  }, [data, items, weeks]);

  const focusedItem = useMemo(
    () => items.find((i) => i.ex.id === focusedId) ?? null,
    [items, focusedId],
  );

  const legendItems = [
    { label: `Approved (${items.filter((i) => i.status === 'approved').length})`, swatch: 'var(--accent-9)' },
    { label: `Pending (${items.filter((i) => i.status === 'pending').length})`, swatch: 'var(--warn)' },
    { label: `Done (${items.filter((i) => i.status === 'done').length})`, swatch: 'var(--ok)' },
    { label: `Rejected (${items.filter((i) => i.status === 'rejected').length})`, swatch: 'var(--bad)' },
  ];

  return (
    <AppShell immersive>
      <DataState state={state} empty={!data?.freeze}>
        {() => (
          <StagePage
            label="Frozen lake cross-section"
            view={view}
            title="Ice Road"
            meta={`${data!.freeze!.name} · ${items.length} exceptions · ${data!.freeze!.weeklyBudget} pts/wk budget`}
            breadcrumb={
              focusedItem
                ? [
                    { label: 'Road', onClick: () => setFocusedId(null) },
                    { label: focusedItem.ex.service },
                  ]
                : [{ label: 'Road' }]
            }
            topRight={
              <ViewToggle value={view} onChange={setView} stageLabel="Road" glass={view === 'stage'} />
            }
            lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
            legend={<Legend title="Key" items={legendItems} collapsible />}
            bottomRight={
              <ViewAsSwitch
                options={[
                  { value: 'chair', label: 'Chair' },
                  { value: 'cab', label: 'CAB' },
                  { value: 'requester', label: 'Requester' },
                ]}
                value={roleView}
                onChange={setRoleView}
              />
            }
            side={
              <TodayPanel
                bare
                items={todayItems}
                activeId={focusedId ?? undefined}
                onSelect={(item) => setFocusedId(item.id.includes(':') ? item.id.split(':')[1] : item.id)}
              />
            }
            sideCount={todayItems.length}
            stage={
              <div className="w-[calc(100%-var(--side-w,0px))] h-full flex flex-col items-center justify-center px-3 pt-14 pb-20">
                <IceRoadSvg
                  freeze={data!.freeze!}
                  weeks={weeks}
                  items={items}
                  lens={lens}
                  focusedId={focusedId}
                  onSelect={setFocusedId}
                />

                {focusedItem && (
                  <FloatingPanel className="mt-2 w-full max-w-[560px] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-fg truncate">
                          {focusedItem.ex.title}
                        </span>
                        <Badge tone={STATUS_TONE[focusedItem.status]}>{focusedItem.status}</Badge>
                        <span className="font-mono text-xs text-muted">risk {focusedItem.score}</span>
                      </div>
                      <div className="text-xs text-muted mt-0.5">
                        {focusedItem.ex.service} · {focusedItem.ex.ownerName} ·{' '}
                        {focusedItem.ex.windowStart.slice(0, 16).replace('T', ' ')} UTC
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={focusedItem.status === 'pending' ? '/gatehouse' : '/log'}
                        className="text-xs font-medium text-accent-11 hover:underline"
                      >
                        {focusedItem.status === 'pending' ? 'Gatehouse' : 'Crossing log'}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setFocusedId(null)}
                        className="text-xs text-muted hover:text-fg px-1.5 py-0.5"
                      >
                        Close
                      </button>
                    </div>
                  </FloatingPanel>
                )}
              </div>
            }
            list={
              <div className="p-4 max-w-6xl mx-auto">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="text-sm text-muted">
                    Showing all {items.length} freeze exceptions
                  </div>
                  <Link to="/permit" className="text-sm font-medium text-accent-11 hover:underline">
                    Request permit
                  </Link>
                </div>
                <TableWrap>
                  <Table data-testid="exceptions-table">
                    <thead>
                      <Tr>
                        <Th>Title</Th>
                        <Th>Service</Th>
                        <Th>Owner</Th>
                        <Th>Window (UTC)</Th>
                        <Th>Status</Th>
                        <Th numeric>Risk score</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <Tr
                          key={item.ex.id}
                          data-testid={`table-row-${item.ex.id}`}
                          data-status={item.status}
                          data-score={item.score}
                        >
                          <Td className="font-medium">{item.ex.title}</Td>
                          <Td className="font-mono">{item.ex.service}</Td>
                          <Td>{item.ex.ownerName}</Td>
                          <Td className="font-mono text-xs">
                            {item.ex.windowStart.slice(0, 16).replace('T', ' ')}
                          </Td>
                          <Td>
                            <Badge tone={STATUS_TONE[item.status]}>{item.status}</Badge>
                          </Td>
                          <Td numeric className="font-mono font-semibold">
                            {item.score}
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>
            }
          />
        )}
      </DataState>
    </AppShell>
  );
}
