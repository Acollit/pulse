import { formatMs } from "@/lib/format";

export interface ResponsePoint {
  label: string;
  value: number;
}

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { left: 52, right: 16, top: 16, bottom: 30 };

function niceMax(max: number): number {
  if (max <= 0) return 100;
  const rough = max * 1.15;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

export function ResponseChart({ points, title }: { points: ResponsePoint[]; title?: string }) {
  if (points.length === 0) {
    return (
      <figure>
        {title ? <figcaption className="mb-3 text-sm font-semibold text-foreground">{title}</figcaption> : null}
        <div className="grid h-40 place-items-center rounded-2xl border border-dashed border-border bg-surface-muted px-4 text-center text-sm text-muted">
          Успешных проверок пока нет — график появится после первых измерений.
        </div>
      </figure>
    );
  }

  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const maxValue = niceMax(Math.max(...points.map((point) => point.value)));
  const x = (index: number) =>
    points.length === 1 ? PAD.left + plotWidth / 2 : PAD.left + (index * plotWidth) / (points.length - 1);
  const y = (value: number) => PAD.top + plotHeight * (1 - value / maxValue);
  const coords = points.map((point, index) => ({ x: x(index), y: y(point.value), ...point }));
  const polyline = coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const bottom = PAD.top + plotHeight;
  const area = `M ${coords[0]!.x.toFixed(1)} ${bottom} L ${coords
    .map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" L ")} L ${coords[coords.length - 1]!.x.toFixed(1)} ${bottom} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const values = points.map((point) => point.value);
  const avg = values.reduce((sum, value) => sum + value, 0) / values.length;
  const labelIndexes = new Set<number>([0, points.length - 1]);
  if (points.length >= 3) labelIndexes.add(Math.floor((points.length - 1) / 2));
  const ariaLabel = `График времени ответа: ${points.length} успешных проверок, минимум ${formatMs(
    Math.min(...values),
  )}, в среднем ${formatMs(avg)}, максимум ${formatMs(Math.max(...values))}`;

  return (
    <figure>
      {title ? <figcaption className="mb-3 text-sm font-semibold text-foreground">{title}</figcaption> : null}
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id="pulse-response-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0b7a5c" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0b7a5c" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => {
          const lineY = PAD.top + plotHeight * (1 - tick);
          return (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={lineY}
                y2={lineY}
                stroke="#dbe4ee"
                strokeWidth="1"
                strokeDasharray={tick === 0 ? undefined : "4 4"}
              />
              <text
                x={PAD.left - 8}
                y={lineY + 3.5}
                textAnchor="end"
                fontSize="11"
                fill="#64748b"
                fontFamily="var(--font-jetbrains), monospace"
              >
                {Math.round(maxValue * tick)}
              </text>
            </g>
          );
        })}
        <path d={area} fill="url(#pulse-response-area)" />
        <polyline
          points={polyline}
          fill="none"
          stroke="#0b7a5c"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {coords.map((point, index) =>
          index === coords.length - 1 || coords.length === 1 ? (
            <circle key={index} cx={point.x} cy={point.y} r="4" fill="#ffffff" stroke="#0b7a5c" strokeWidth="2.5" />
          ) : null,
        )}
        {coords.map((point, index) =>
          labelIndexes.has(index) ? (
            <text
              key={`label-${index}`}
              x={point.x}
              y={HEIGHT - 9}
              textAnchor={index === 0 ? "start" : index === coords.length - 1 ? "end" : "middle"}
              fontSize="11"
              fill="#64748b"
              fontFamily="var(--font-jetbrains), monospace"
            >
              {point.label}
            </text>
          ) : null,
        )}
      </svg>
      <p className="mt-1 text-xs text-slate-500">
        Только успешные проверки. Шкала — время ответа в миллисекундах.
      </p>
    </figure>
  );
}
