import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Line,
  Tooltip,
  Text,
} from 'recharts';
import type { Kind } from '../../../../../packages/shared/src';
import { chartDayLabel, type DailyPoint } from './daily-chart';
import { labels } from './labels';
function ChartAxisTick({
  x,
  y,
  payload,
  index,
  visibleTicksCount,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string | number };
  index?: number;
  visibleTicksCount?: number;
}) {
  if (x == null || y == null || payload?.value == null) return null;
  const first = index === 0;
  const last = index === (visibleTicksCount ?? 1) - 1;
  return (
    <Text
      x={Number(x)}
      y={Number(y)}
      textAnchor={first ? 'start' : last ? 'end' : 'middle'}
      verticalAnchor="start"
      className="recharts-cartesian-axis-tick-value"
      fill="var(--muted)"
      fontSize={12}
    >
      {chartDayLabel(String(payload.value))}
    </Text>
  );
}

export default function RecordChart({
  chart,
  kind,
  marker,
  chartUnit,
}: {
  chart: DailyPoint[];
  kind: Kind;
  marker: string;
  chartUnit?: string;
}) {
  const chartTicks = chart.length
    ? [
        ...new Set([
          chart[0].day,
          chart[Math.floor((chart.length - 1) / 2)].day,
          chart[chart.length - 1].day,
        ]),
      ]
    : [];
  return (
    <ResponsiveContainer width="100%" height={200}>
      <ComposedChart data={chart} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--outline)" strokeDasharray="3 4" />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: 'var(--muted)' }}
          width="auto"
          tickCount={5}
          allowDecimals={kind === 'labs'}
        />
        <XAxis
          dataKey="day"
          ticks={chartTicks}
          tick={ChartAxisTick}
          interval={0}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            borderColor: 'var(--outline)',
            fontSize: 13,
          }}
          cursor={{ fill: '#00000006' }}
          labelFormatter={(day) => chartDayLabel(String(day))}
          formatter={(reading, name) => [
            String(reading) + (chartUnit ? ' ' + chartUnit : ''),
            name === 'value' ? marker || labels[kind] : name,
          ]}
        />
        {kind === 'fluids' || kind === 'urine' ? (
          <Bar
            dataKey="value"
            isAnimationActive={false}
            fill="#171717"
            maxBarSize={32}
            radius={[6, 6, 0, 0]}
          />
        ) : kind === 'blood-pressure' ? (
          <>
            <Line
              dataKey="systolic"
              isAnimationActive={false}
              name="Systolic"
              stroke="#171717"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            <Line
              dataKey="diastolic"
              isAnimationActive={false}
              name="Diastolic"
              stroke="#737373"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={{ r: 3, strokeDasharray: 'none' }}
            />
          </>
        ) : (
          <Area
            type="linear"
            isAnimationActive={false}
            dot={{ r: 3 }}
            connectNulls={false}
            dataKey="value"
            stroke="#171717"
            fill="#f0f0f0"
            strokeWidth={2}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
