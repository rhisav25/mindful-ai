/**
 * Options page.
 *
 * Enable/disable providers, pick a character pack (auto-populated from the
 * registry), set the daily energy budget, export or reset data, and a clear
 * statement that everything stays local.
 */

import { useEffect, useState } from 'react';
import { useMindfulStore } from '../store';
import { listCharacterPacks } from '../characters';
import { PROVIDERS } from '../providers';

export function App(): JSX.Element {
  const { state, subscribeToBackground, updateSettings, resetData, exportData } = useMindfulStore();
  useEffect(() => subscribeToBackground(), [subscribeToBackground]);

  const [confirmReset, setConfirmReset] = useState(false);
  const { settings } = state;
  const packs = listCharacterPacks();

  function toggleProvider(id: string): void {
    void updateSettings({
      enabledProviders: { ...settings.enabledProviders, [id]: !settings.enabledProviders[id] },
    });
  }

  function onExport(): void {
    void exportData().then((json) => {
      if (!json) return;
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mindful-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  function onReset(): void {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    void resetData();
    setConfirmReset(false);
  }

  return (
    <div className="mx-auto max-w-xl p-6">
      <h1 className="text-xl font-bold">Mindful AI – Settings</h1>
      <p className="mt-1 text-sm text-ice-700">
        Numbers in this extension are <strong>estimates</strong> based on published research, not
        exact measurements.
      </p>

      <Section title="Providers">
        <p className="mb-2 text-sm text-ice-700">Track usage on these AI sites.</p>
        <div className="space-y-2">
          {PROVIDERS.map((p) => (
            <label key={p.id} className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={settings.enabledProviders[p.id] !== false}
                onChange={() => toggleProvider(p.id)}
              />
              <span className="text-sm">{p.label}</span>
            </label>
          ))}
        </div>
      </Section>

      <Section title="Character">
        <p className="mb-2 text-sm text-ice-700">Your gentle nudging companion.</p>
        <div className="space-y-2">
          {packs.map((pack) => (
            <label key={pack.id} className="flex items-start gap-3">
              <input
                type="radio"
                name="character"
                className="mt-1"
                checked={settings.activeCharacterId === pack.id}
                onChange={() => void updateSettings({ activeCharacterId: pack.id })}
              />
              <span>
                <span className="text-sm font-medium">{pack.label}</span>
                <span className="block text-xs text-ice-700">{pack.description}</span>
              </span>
            </label>
          ))}
        </div>
      </Section>

      <Section title="Daily energy budget">
        <p className="mb-2 text-sm text-ice-700">
          When today's estimated energy crosses this, your character gets concerned.
        </p>
        <div className="flex items-center gap-4">
          <input
            type="range"
            min={5}
            max={500}
            step={5}
            value={settings.dailyBudget.energyWh}
            onChange={(e) =>
              void updateSettings({ dailyBudget: { energyWh: Number(e.target.value) } })
            }
            className="flex-1"
          />
          <span className="w-20 text-right text-sm font-semibold tabular-nums">
            {settings.dailyBudget.energyWh} Wh
          </span>
        </div>
      </Section>

      <Section title="Your data">
        <div className="flex flex-wrap gap-3">
          <button
            onClick={onExport}
            className="rounded-lg border border-ice-300 bg-white px-4 py-2 text-sm font-semibold text-ice-700 hover:bg-ice-100"
          >
            Export data (JSON)
          </button>
          <button
            onClick={onReset}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
              confirmReset ? 'bg-mood-sad' : 'bg-ice-500 hover:bg-ice-700'
            }`}
          >
            {confirmReset ? 'Click again to confirm reset' : 'Reset all data'}
          </button>
          {confirmReset && (
            <button
              onClick={() => setConfirmReset(false)}
              className="px-3 py-2 text-sm text-ice-700 underline"
            >
              Cancel
            </button>
          )}
        </div>
      </Section>

      <p className="mt-8 rounded-lg bg-ice-100 px-4 py-3 text-xs text-ice-700">
        <strong>Everything is stored locally in your browser.</strong> Mindful AI makes no network
        requests and sends nothing to any server. No prompt or response text is ever saved — only
        lengths and token counts.
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="mt-6 rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-ice-500">{title}</h2>
      {children}
    </section>
  );
}
