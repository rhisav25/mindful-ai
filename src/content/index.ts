/**
 * Content script entry (ISOLATED world).
 *
 * Picks the provider adapter for the current page, forwards usage events to the
 * background worker, mounts the floating character widget in a shadow root, and
 * emits a periodic "active minute" heartbeat for honest self-accounting.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { findAdapterForUrl } from '../providers';
import { sendToBackground } from '../lib/messaging';
import { Widget } from './widget/Widget';
import widgetCss from './widget/widget.css?inline';

const HEARTBEAT_MS = 60_000;

async function isProviderEnabled(providerId: string): Promise<boolean> {
  const res = await sendToBackground({ type: 'get-state' });
  if (res.ok && 'state' in res) return res.state.settings.enabledProviders[providerId] !== false;
  return true;
}

function mountWidget(): void {
  const host = document.createElement('div');
  host.id = 'mindful-ai-widget-host';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = widgetCss;
  shadow.appendChild(style);

  const mount = document.createElement('div');
  shadow.appendChild(mount);
  document.documentElement.appendChild(host);

  createRoot(mount).render(createElement(StrictMode, null, createElement(Widget)));
}

function startHeartbeat(): void {
  const tick = () => {
    if (document.visibilityState === 'visible') {
      void sendToBackground({ type: 'self-active', minutes: HEARTBEAT_MS / 60_000 });
    }
  };
  setInterval(tick, HEARTBEAT_MS);
}

async function main(): Promise<void> {
  const adapter = findAdapterForUrl(location.href);
  if (!adapter) return;

  if (await isProviderEnabled(adapter.id)) {
    adapter.attach((raw) => {
      void sendToBackground({ type: 'usage-event', payload: raw });
    });
    startHeartbeat();
  }

  // The widget renders regardless so users always see their footprint.
  if (document.body) mountWidget();
  else window.addEventListener('DOMContentLoaded', mountWidget, { once: true });
}

void main();
