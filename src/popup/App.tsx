/**
 * Popup dashboard.
 *
 * Totals cards (energy / water / CO2) with a trend arrow vs yesterday, a 7-day
 * stacked bar chart of energy by provider, and a plain-language "what this
 * means" line. Everything is read-only here; settings live in the options page.
 */

import { useEffect, useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMindfulStore } from '../store';
import { dateKey } from '../store/schema';
import { getProviderLabel } from '../providers';
import { PROVIDER_ORDER, providerColor } from '../lib/palette';
import {
  formatCo2,
  formatEnergy,
  formatWater,
  kettleMinutes,
  trendArrow,
} from '../lib/format';

const SERIES = [...PROVIDER_ORDER];

function last7DayKeys(): string[] {
  const keys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    keys.push(dateKey(d));
  }
  return keys;
}

export function App(): JSX.Element {
  const { state, loading, subscribeToBackground } = useMindfulStore();
  useEffect(() => subscribeToBackground(), [subscribeToBackground]);

  const { today, week, allTime } = state.totals;

  const yesterdayWh = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const key = dateKey(d);
    return state.events
      .filter((e) => dateKey(new Date(e.timestamp)) === key)
      .reduce((sum, e) => sum + e.estimate.energyWh, 0);
  }, [state.events]);

  const chartData = useMemo(() => {
    const keys = last7DayKeys();
    const rows = keys.map((key) => {
      const row: Record<string, number | string> = { day: key.slice(5) };
      for (const id of SERIES) row[id] = 0;
      return row;
    });
    const index = new Map(keys.map((k, i) => [k, i]));
    for (const ev of state.events) {
      const key = dateKey(new Date(ev.timestamp));
      const i = index.get(key);
      if (i === undefined) continue;
      const id = SERIES.includes(ev.providerId as (typeof SERIES)[number]) ? ev.providerId : 'self';
      rows[i][id] = (rows[i][id] as number) + ev.estimate.energyWh;
    }
    return rows;
  }, [state.events]);

  const activeSeries = SERIES.filter((id) =>
    chartData.some((row) => (row[id] as number) > 0),
  );

  return (
    <div className="p-4 text-ice-900">
      <header className="mb-3 flex items-center gap-2">
        <h1 className="text-base font-bold">Mindful AI</h1>
        <span className="ml-auto text-[11px] text-ice-700">estimates, not exact</span>
      </header>

      {loading ? (
        <p className="py-10 text-center text-sm text-ice-700">Loading…</p>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-2">
            <StatCard
              label="Energy"
              value={formatEnergy(today.energyWh)}
              arrow={trendArrow(today.energyWh, yesterdayWh)}
            />
            <StatCard label="Water" value={formatWater(today.waterMl)} />
            <StatCard label="CO₂" value={formatCo2(today.co2g)} />
          </section>

          <p className="mt-3 rounded-lg bg-ice-100 px-3 py-2 text-xs text-ice-700">
            Today ≈ {kettleMinutes(today.energyWh)}.
          </p>

          <section className="mt-4">
            <h2 className="mb-1 text-xs font-semibold text-ice-700">Energy, last 7 days</h2>
            <div style={{ width: '100%', height: 180 }}>
              <ResponsiveContainer>
                <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
                  <CartesianGrid vertical={false} stroke="#e0f2fe" />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#0369a1' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#0369a1' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(v: number, name: string) => [formatEnergy(v), labelFor(name)]}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  />
                  <Legend formatter={(v) => labelFor(v)} wrapperStyle={{ fontSize: 11 }} />
                  {activeSeries.map((id, i) => (
                    <Bar
                      key={id}
                      dataKey={id}
                      stackId="energy"
                      fill={providerColor(id)}
                      radius={i === activeSeries.length - 1 ? [4, 4, 0, 0] : undefined}
                      maxBarSize={28}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <Mini label="This week" value={formatEnergy(week.energyWh)} />
            <Mini label="All time" value={formatEnergy(allTime.energyWh)} />
          </section>

          <footer className="mt-4 flex items-center">
            <button
              className="text-xs font-semibold text-ice-700 underline"
              onClick={() => chrome.runtime.openOptionsPage()}
            >
              Settings & data
            </button>
            <span className="ml-auto text-[10px] text-ice-500">Stored locally · nothing sent</span>
          </footer>
        </>
      )}
    </div>
  );
}

function labelFor(id: string): string {
  return id === 'self' ? 'Extension overhead' : getProviderLabel(id);
}

function StatCard({
  label,
  value,
  arrow,
}: {
  label: string;
  value: string;
  arrow?: '↑' | '↓' | '→';
}): JSX.Element {
  return (
    <div className="rounded-xl bg-white p-2 shadow-sm">
      <div className="text-[10px] font-medium uppercase tracking-wide text-ice-500">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span className="text-sm font-bold">{value}</span>
        {arrow && <span className="text-xs text-ice-500">{arrow}</span>}
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="rounded-lg bg-white px-3 py-2 shadow-sm">
      <div className="text-[10px] uppercase tracking-wide text-ice-500">{label}</div>
      <div className="font-bold">{value}</div>
    </div>
  );
}
