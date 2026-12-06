/**
 * In-page floating widget.
 *
 * Shows the active character reacting to today's usage, a short caption, and
 * today's energy. Click to expand a small card (today / week / all-time +
 * provider breakdown). Draggable; position is remembered per site. Collapsible
 * to a small badge.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useMindfulStore } from '../../store';
import { getCharacterPack } from '../../characters';
import { getProviderLabel } from '../../providers';
import { formatEnergy, usageRatio, perProviderEnergy } from '../../lib/format';
import { dateKey } from '../../store/schema';

const DEFAULT_POS = { x: window.innerWidth - 240, y: window.innerHeight - 140 };

export function Widget(): JSX.Element | null {
  const { state, updateSettings, subscribeToBackground } = useMindfulStore();
  const [expanded, setExpanded] = useState(false);
  const [pos, setPos] = useState(state.settings.widgetPosition ?? DEFAULT_POS);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => subscribeToBackground(), [subscribeToBackground]);

  useEffect(() => {
    if (state.settings.widgetPosition) setPos(state.settings.widgetPosition);
  }, [state.settings.widgetPosition]);

  const pack = getCharacterPack(state.settings.activeCharacterId);
  const ratio = usageRatio(state);
  const mood = pack.moodFor(ratio);
  const collapsed = state.settings.widgetCollapsed;

  const todayBreakdown = useMemo(() => {
    const today = dateKey();
    return perProviderEnergy(state, (ts) => dateKey(new Date(ts)) === today);
  }, [state]);

  function onPointerDown(e: React.PointerEvent): void {
    dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent): void {
    if (!dragRef.current) return;
    setPos({ x: e.clientX - dragRef.current.dx, y: e.clientY - dragRef.current.dy });
  }
  function onPointerUp(): void {
    if (dragRef.current) {
      dragRef.current = null;
      void updateSettings({ widgetPosition: pos });
    }
  }

  const style: React.CSSProperties = { left: Math.max(0, pos.x), top: Math.max(0, pos.y) };

  if (collapsed) {
    return (
      <div className="ma-root" style={style}>
        <button
          className="ma-badge"
          title="Mindful AI"
          onClick={() => void updateSettings({ widgetCollapsed: false })}
        >
          <img src={pack.assets[mood]} alt={mood} />
        </button>
      </div>
    );
  }

  return (
    <div className={`ma-root ma-mood-${mood}`} style={style}>
      <div className="ma-card">
        <button
          className="ma-collapse"
          title="Collapse"
          onClick={() => void updateSettings({ widgetCollapsed: true })}
        >
          –
        </button>

        <div
          className="ma-handle"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onClick={() => setExpanded((v) => !v)}
        >
          <img className="ma-avatar" src={pack.assets[mood]} alt={mood} />
          <div className="ma-meta">
            <p className="ma-caption">{pack.caption(mood, ratio)}</p>
            <p className="ma-energy">Today: {formatEnergy(state.totals.today.energyWh)}</p>
          </div>
        </div>

        {expanded && (
          <div className="ma-details">
            <div className="ma-row">
              <span>Today</span>
              <span>{formatEnergy(state.totals.today.energyWh)}</span>
            </div>
            <div className="ma-row">
              <span>This week</span>
              <span>{formatEnergy(state.totals.week.energyWh)}</span>
            </div>
            <div className="ma-row">
              <span>All time</span>
              <span>{formatEnergy(state.totals.allTime.energyWh)}</span>
            </div>

            {Object.entries(todayBreakdown).length > 0 && (
              <div className="ma-details">
                {Object.entries(todayBreakdown).map(([id, wh]) => (
                  <div className="ma-row" key={id}>
                    <span>{id === 'self' ? 'Extension overhead' : getProviderLabel(id)}</span>
                    <span>{formatEnergy(wh)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="ma-actions">
              <button className="ma-btn" onClick={() => chrome.runtime.openOptionsPage()}>
                Settings
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
