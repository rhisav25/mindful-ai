/**
 * Background service worker entry point.
 *
 * Wires up message routing and performs a date rollover check on startup so
 * today/week totals reset correctly across days.
 */

import { registerRouter } from './router';
import { loadState, rolloverIfNeeded } from './storage';

registerRouter();

chrome.runtime.onInstalled.addListener(() => {
  void loadState();
});

chrome.runtime.onStartup.addListener(() => {
  void rolloverIfNeeded();
});

// Also check on worker spin-up (service workers are short-lived).
void rolloverIfNeeded();
