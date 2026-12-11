import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Statistics } from './api';
import { ms } from './api';

export default function LatencyChart({ statistics }: { statistics: Statistics }) {
  const { trend } = statistics.data;
  // Explicit nulls preserve gaps; transport-only and missing buckets are not zero latency.
  const points: {
    timestamp: string;
    averageLatencyMs: number | null;
    maximumLatencyMs: number | null;
  }[] = [];
  const step = statistics.meta.bucketMinutes * 60_000;
  for (const item of trend) {
    const last = points.at(-1);
    if (last && Date.parse(item.timestamp) - Date.parse(last.timestamp) > step)
      points.push({
        timestamp: new Date(Date.parse(last.timestamp) + step).toISOString(),
        averageLatencyMs: null,
        maximumLatencyMs: null,
      });
    points.push(item);
  }
  return (
    <div
      className="chart-frame"
      role="group"
      aria-label="Average and maximum response latency over time"
    >
      <ResponsiveContainer width="100%" height={250} minWidth={0}>
        <AreaChart
          data={points.map((point) => ({ ...point, time: Date.parse(point.timestamp) }))}
          margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
          accessibilityLayer
        >
          <defs>
            <linearGradient id="latency-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.16} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
          <XAxis
            dataKey="time"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(v: number) =>
              new Intl.DateTimeFormat('en-GB', {
                timeZone: 'UTC',
                hour: '2-digit',
                minute: '2-digit',
                ...(statistics.meta.bucketMinutes >= 360 ? { day: '2-digit', month: 'short' } : {}),
              }).format(new Date(v))
            }
            minTickGap={55}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            dy={8}
          />
          <YAxis
            width={52}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            tickFormatter={(v: number) => ms(v)}
          />
          <Tooltip
            labelFormatter={(v) => new Date(Number(v)).toUTCString()}
            formatter={(v) => [`${ms(typeof v === 'number' ? v : null)} ms`]}
            contentStyle={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              fontSize: 12,
            }}
          />
          <Area
            name="Maximum"
            type="linear"
            dataKey="maximumLatencyMs"
            stroke="var(--chart-secondary)"
            strokeDasharray="4 4"
            fill="transparent"
            strokeWidth={1.5}
            isAnimationActive={false}
            connectNulls={false}
          />
          <Area
            name="Average"
            type="linear"
            dataKey="averageLatencyMs"
            stroke="var(--accent)"
            fill="url(#latency-fill)"
            strokeWidth={2}
            dot={points.length < 3 ? { r: 4 } : false}
            isAnimationActive={false}
            connectNulls={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
