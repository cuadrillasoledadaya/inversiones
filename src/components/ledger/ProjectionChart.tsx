'use client';

import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import type { EngineResult } from '@/lib/simulation/types';
import { ChartTooltip } from './ChartTooltip';

interface ProjectionChartProps {
  readonly result: EngineResult;
  readonly years: number;
}

function toChartData(yearly: EngineResult['yearly']) {
  return yearly.map((row) => ({
    year: row.year,
    Nominal: Math.round(row.nominal),
    Real: Math.round(row.real),
    Aportado: Math.round(row.contributed),
  }));
}

export function ProjectionChart({ result, years }: ProjectionChartProps) {
  const data = toChartData(result.yearly);
  const xInterval = Math.floor(years / 8);

  return (
    <div className="w-full" role="img" aria-label="Proyección de inversión">
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="goldTealGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.6} />
              <stop offset="100%" stopColor="var(--teal)" stopOpacity={0.1} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="year"
            tickFormatter={(v: number) => `Año ${v}`}
            interval={xInterval}
            stroke="var(--muted)"
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
          />
          <YAxis
            tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
            stroke="var(--muted)"
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
          />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="Nominal"
            fill="url(#goldTealGradient)"
            stroke="none"
          />
          <Line
            type="monotone"
            dataKey="Aportado"
            stroke="var(--muted)"
            strokeDasharray="5 5"
            dot={false}
            strokeWidth={1.5}
          />
          <Line
            type="monotone"
            dataKey="Real"
            stroke="var(--teal)"
            dot={false}
            strokeWidth={2}
          />
          <Line
            type="monotone"
            dataKey="Nominal"
            stroke="var(--gold)"
            dot={false}
            strokeWidth={2}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
