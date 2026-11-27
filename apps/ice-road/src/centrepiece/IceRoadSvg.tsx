import type { Freeze, FreezeException } from '../model';
import type { ExceptionStatus, WeekBudget } from '../domain/rules';

export type IceLens = 'risk' | 'status' | 'service' | 'team' | 'hour';

export interface RoadExceptionItem {
  ex: FreezeException;
  score: number;
  status: ExceptionStatus;
  weekIndex: number;
  hasConflict: boolean;
}

interface Props {
  freeze: Freeze;
  weeks: WeekBudget[];
  items: RoadExceptionItem[];
  lens: IceLens;
  focusedId: string | null;
  onSelect: (id: string) => void;
}

function statusColor(status: ExceptionStatus): string {
  if (status === 'approved') return 'var(--accent-9)';
  if (status === 'done') return 'var(--ok)';
  if (status === 'rejected') return 'var(--bad)';
  return 'var(--warn)';
}

function riskColor(score: number): string {
  if (score >= 60) return 'var(--bad)';
  if (score >= 30) return 'var(--warn)';
  return 'var(--ok)';
}

export function IceRoadSvg({ freeze, weeks, items, lens, focusedId, onSelect }: Props) {
  const W = 900;
  const H = 480;
  const roadLeft = 110;
  const roadRight = 840;
  const roadW = roadRight - roadLeft;
  const roadY = 232;

  const startMs = new Date(freeze.startsOn).getTime();
  const endMs = new Date(freeze.endsOn).getTime();
  const spanMs = Math.max(1, endMs - startMs);

  const onRoad = items.filter((i) => i.status === 'approved' || i.status === 'done');
  const waitingAtShore = items.filter((i) => i.status === 'pending' || i.status === 'rejected');

  const weekW = roadW / Math.max(1, weeks.length);

  return (
    <div className="w-full h-full flex items-center justify-center p-2 sm:p-4 select-none">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full max-w-[940px] h-auto max-h-[66vh] drop-shadow-sm"
        role="img"
        aria-label={`Ice road cross-section for ${freeze.name}`}
      >
        <defs>
          <linearGradient id="dusk-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--bg)" />
            <stop offset="100%" stopColor="var(--surface)" />
          </linearGradient>
          <linearGradient id="lake-water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-3)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--bg)" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="ice-sheet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-4)" />
            <stop offset="100%" stopColor="var(--accent-7)" stopOpacity="0.7" />
          </linearGradient>
        </defs>

        {/* Dusk sky frame */}
        <rect x={8} y={8} width={W - 16} height={H - 16} rx={14} fill="url(#dusk-sky)" stroke="var(--border)" strokeWidth={2} />

        {/* Deep lake water below the ice */}
        <rect x={10} y={roadY + 6} width={W - 20} height={H - roadY - 16} rx={10} fill="url(#lake-water)" />

        {/* Left & right snow banks */}
        <path d={`M10 ${roadY + 2} Q65 ${roadY - 34} ${roadLeft + 10} ${roadY + 2} L${roadLeft + 10} ${H - 10} L10 ${H - 10} Z`} fill="var(--surface)" stroke="var(--border)" strokeWidth={1.5} />
        <path d={`M${roadRight - 10} ${roadY + 2} Q865 ${roadY - 26} ${W - 10} ${roadY - 8} L${W - 10} ${H - 10} L${roadRight - 10} ${H - 10} Z`} fill="var(--surface)" stroke="var(--border)" strokeWidth={1.5} />

        {/* Lantern post at the left shore */}
        <g transform={`translate(76, ${roadY - 72})`}>
          <line x1={0} y1={0} x2={0} y2={62} stroke="var(--muted)" strokeWidth={3} />
          <line x1={0} y1={4} x2={16} y2={4} stroke="var(--muted)" strokeWidth={2} />
          <circle cx={16} cy={14} r={14} fill="var(--warn)" opacity={0.18} />
          <rect x={12} y={8} width={8} height={12} rx={2} fill="var(--warn)" />
        </g>

        {/* Ice sheet per week — thickness encodes remaining weekly budget */}
        {weeks.map((w, idx) => {
          const x = roadLeft + idx * weekW;
          const ratio = Math.max(0.08, Math.min(1, w.remaining / Math.max(1, w.budget)));
          const thickness = Math.round(16 + ratio * 74); // 16px thin..90px thick
          return (
            <g key={w.weekIndex}>
              <rect
                x={x + 2}
                y={roadY + 2}
                width={weekW - 4}
                height={thickness}
                rx={4}
                fill="url(#ice-sheet)"
                stroke={w.overBudget ? 'var(--bad)' : 'var(--accent-9)'}
                strokeWidth={w.overBudget ? 2 : 1.2}
              />
              {/* Hairline cracks if over budget or < 20% remaining */}
              {(w.overBudget || ratio < 0.2) && (
                <path
                  d={`M${x + weekW * 0.45} ${roadY + 4} l-12 18 l14 14 l-8 12 M${x + weekW * 0.55} ${roadY + 4} l10 22 l-8 14`}
                  fill="none"
                  stroke="var(--bad)"
                  strokeWidth={1.6}
                  opacity={0.85}
                />
              )}
              {/* Week label & remaining budget */}
              <text
                x={x + weekW / 2}
                y={roadY + thickness + 22}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="var(--fg)"
              >
                {w.label}
              </text>
              <text
                x={x + weekW / 2}
                y={roadY + thickness + 37}
                textAnchor="middle"
                fontSize={10}
                fontFamily="var(--font-mono, monospace)"
                fill={w.overBudget ? 'var(--bad)' : 'var(--muted)'}
              >
                {w.remaining}/{w.budget} pts left
              </text>
            </g>
          );
        })}

        {/* Plough road line across top of the ice */}
        <line x1={roadLeft} y1={roadY} x2={roadRight} y2={roadY} stroke="var(--fg)" strokeWidth={2.5} strokeDasharray="8 6" opacity={0.55} />

        {/* Trucks on the ice road (approved & done exceptions) */}
        {onRoad.map((item, idx) => {
          const tMs = new Date(item.ex.windowStart).getTime();
          const frac = Math.max(0.03, Math.min(0.95, (tMs - startMs) / spanMs));
          const cx = roadLeft + frac * roadW;
          const scale = 0.72 + (item.score / 100) * 0.68; // size encodes risk score
          const truckW = 42 * scale;
          const truckH = 22 * scale;
          const yOffset = (idx % 2) * -6; // slight vertical stagger for readability
          const focused = focusedId === item.ex.id;
          const fill = lens === 'risk' ? riskColor(item.score) : statusColor(item.status);

          return (
            <g
              key={item.ex.id}
              transform={`translate(${cx - truckW / 2}, ${roadY - truckH - 4 + yOffset})`}
              role="button"
              tabIndex={0}
              aria-label={`${item.ex.title} — ${item.status} — risk ${item.score}`}
              data-testid={`road-truck-${item.ex.id}`}
              data-status={item.status}
              data-score={item.score}
              className="cursor-pointer focus:outline-none"
              onClick={() => onSelect(item.ex.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.ex.id);
                }
              }}
            >
              {focused && (
                <rect
                  x={-5}
                  y={-5}
                  width={truckW + 10}
                  height={truckH + 14}
                  rx={6}
                  fill="none"
                  stroke="var(--accent-9)"
                  strokeWidth={2.5}
                />
              )}
              {/* Trailer */}
              <rect x={0} y={0} width={truckW * 0.7} height={truckH * 0.8} rx={3} fill={fill} stroke="var(--bg)" strokeWidth={1} />
              {/* Cab */}
              <path
                d={`M${truckW * 0.72} ${truckH * 0.2} h${truckW * 0.22} l${truckW * 0.06} ${truckH * 0.3} v${truckH * 0.3} h-${truckW * 0.28} z`}
                fill={fill}
                stroke="var(--bg)"
                strokeWidth={1}
              />
              {/* Wheels */}
              <circle cx={truckW * 0.18} cy={truckH * 0.86} r={3.2} fill="var(--fg)" />
              <circle cx={truckW * 0.56} cy={truckH * 0.86} r={3.2} fill="var(--fg)" />
              <circle cx={truckW * 0.86} cy={truckH * 0.86} r={3.2} fill="var(--fg)" />
              {/* Score badge */}
              <text
                x={truckW * 0.35}
                y={truckH * 0.56}
                textAnchor="middle"
                fontSize={9}
                fontWeight={700}
                fontFamily="var(--font-mono, monospace)"
                fill="#ffffff"
              >
                {item.score}
              </text>
            </g>
          );
        })}

        {/* Pending & rejected requests waiting at the left shore under the lantern */}
        <text x={24} y={56} fontSize={10} fontWeight={700} letterSpacing={1.2} fill="var(--muted)">
          SHORE QUEUE ({waitingAtShore.length})
        </text>
        {waitingAtShore.map((item, idx) => {
          const y = 72 + idx * 28;
          const focused = focusedId === item.ex.id;
          const fill = lens === 'risk' ? riskColor(item.score) : statusColor(item.status);
          return (
            <g
              key={item.ex.id}
              transform={`translate(24, ${y})`}
              role="button"
              tabIndex={0}
              aria-label={`${item.ex.title} — ${item.status} — risk ${item.score}`}
              data-testid={`road-truck-${item.ex.id}`}
              data-status={item.status}
              data-score={item.score}
              className="cursor-pointer focus:outline-none"
              onClick={() => onSelect(item.ex.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.ex.id);
                }
              }}
            >
              <rect
                x={0}
                y={0}
                width={170}
                height={22}
                rx={5}
                fill="var(--surface)"
                stroke={focused ? 'var(--accent-9)' : 'var(--border)'}
                strokeWidth={focused ? 2 : 1}
              />
              <circle cx={11} cy={11} r={4.5} fill={fill} />
              <text x={22} y={14} fontSize={9.5} fontWeight={600} fill="var(--fg)">
                {item.ex.service.slice(0, 14)}
              </text>
              <text
                x={162}
                y={14}
                textAnchor="end"
                fontSize={9.5}
                fontWeight={700}
                fontFamily="var(--font-mono, monospace)"
                fill={fill}
              >
                {item.score}
              </text>
            </g>
          );
        })}

        {/* Freeze range footer */}
        <text x={roadLeft} y={H - 22} fontSize={10} fontFamily="var(--font-mono, monospace)" fill="var(--muted)">
          Freeze start: {freeze.startsOn.slice(0, 10)}
        </text>
        <text x={roadRight} y={H - 22} textAnchor="end" fontSize={10} fontFamily="var(--font-mono, monospace)" fill="var(--muted)">
          Thaw: {freeze.endsOn.slice(0, 10)}
        </text>
      </svg>
    </div>
  );
}
