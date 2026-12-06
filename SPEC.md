# Mindful AI – Chrome Extension Spec

A Chrome extension that tracks the environmental footprint of a user's AI conversations (energy, water, CO₂), shows it in real time, and uses a cute animal character that visibly reacts to overuse as a gentle nudging mechanism. Built to be extensible so new providers, resource models and nudging characters can be added without rewriting the core.

## 1. Goals

- Make hidden AI resource usage visible, per prompt and cumulatively.
- Nudge the user toward more mindful use via an emotional character (a penguin whose iceberg melts as usage grows).
- Be honest about the extension's own footprint (self-aware accounting).
- Stay fully local by default – no telemetry, no account.
- Be extensible: new AI providers, new nudging characters, new resource estimators are drop-in modules.

## 2. Non-Goals (v1)

- No server-side component. No user accounts. No cloud sync.
- No blocking of prompts – nudging only.
- No exact measurement – estimates based on published research, clearly labeled as such.
- No prompt rewriting in v1 (listed under Future Work).

## 3. Key Features (v1)

- Detect prompts sent to supported AI providers (ChatGPT, Claude, Gemini, Perplexity to start).
- Estimate resources per prompt: energy (Wh), water (mL), CO₂ (g), tokens in and out.
- Floating character widget on the AI page that reacts to session usage (penguin + melting iceberg).
- Popup dashboard: today, this week, all-time; per-provider breakdown; simple chart.
- Self-accounting: the extension estimates its own overhead and adds it to the tally.
- Settings: enable/disable providers, pick a character, set daily budget, reset counters.

## 4. Tech Stack

- Manifest V3 Chrome extension.
- TypeScript + Vite (CRXJS plugin) for fast builds and HMR.
- React + Tailwind CSS for popup, options and in-page widget UI.
- Zustand for state; `chrome.storage.local` as the persistence layer.
- Recharts for charts in the popup.
- Vitest + Playwright for unit and smoke tests.

## 5. Architecture Overview

Three main runtime surfaces:

- **Content scripts.** One small adapter per provider. Each adapter detects when a prompt is sent and when a response is received, extracts tokens or text length, and posts a normalized `UsageEvent` to the background worker.
- **Background service worker.** Receives `UsageEvent`s, runs them through the Estimator, writes to storage, broadcasts updates.
- **UI surfaces.** In-page widget (injected), popup, options page. All read from the same shared store.

Data flow: provider page → provider adapter → `UsageEvent` → background worker → Estimator → storage → UI.

## 6. Folder Structure

```
mindful-ai/
├── manifest.json
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── SPEC.md                     # this document
├── README.md
├── public/
│   ├── icons/                  # extension icons (placeholder)
│   └── characters/
│       └── penguin/
│           ├── happy.png           # user provides
│           ├── worried.png         # user provides
│           ├── sad.png             # user provides (melting)
│           └── meta.json           # thresholds, author, license
└── src/
    ├── background/
    │   ├── index.ts                # service worker entry
    │   ├── router.ts               # message routing
    │   └── storage.ts              # storage helpers
    ├── content/
    │   ├── index.ts                # bootstraps adapter + widget
    │   ├── inject.ts               # MAIN-world fetch interceptor
    │   ├── fetch-bridge.ts         # isolated-world bridge
    │   └── widget/
    │       ├── Widget.tsx
    │       └── widget.css
    ├── providers/                  # one folder per AI provider
    │   ├── index.ts                # registry
    │   ├── types.ts                # ProviderAdapter interface
    │   ├── shared.ts               # shared parsing helpers
    │   ├── chatgpt/adapter.ts
    │   ├── claude/adapter.ts
    │   ├── gemini/adapter.ts
    │   └── perplexity/adapter.ts
    ├── estimator/
    │   ├── index.ts                # Estimator interface + default impl
    │   ├── models.ts               # per-model cost tables
    │   └── self.ts                 # extension's own footprint
    ├── characters/                 # one folder per character pack
    │   ├── index.ts                # registry
    │   ├── types.ts                # CharacterPack interface
    │   └── penguin/
    │       ├── character.ts        # loads /public/characters/penguin/*
    │       └── states.ts           # state machine: happy -> worried -> sad
    ├── store/
    │   ├── index.ts                # Zustand store
    │   └── schema.ts               # typed storage schema + migrations
    ├── popup/
    │   ├── index.html
    │   ├── main.tsx
    │   └── App.tsx
    ├── options/
    │   ├── index.html
    │   ├── main.tsx
    │   └── App.tsx
    └── lib/
        ├── messaging.ts            # typed chrome.runtime wrappers
        ├── format.ts               # UI formatting helpers
        ├── palette.ts              # categorical chart colors
        └── tokens.ts               # simple token estimators
```

## 7. Core Interfaces

These are the extension points. Everything else sits behind them. **Keep them stable.**

```ts
// src/providers/types.ts
export interface ProviderAdapter {
  id: string;              // 'chatgpt' | 'claude' | 'gemini' | ...
  label: string;           // 'ChatGPT'
  matches(url: string): boolean;
  attach(onEvent: (e: RawUsageEvent) => void): () => void;
}
export interface RawUsageEvent {
  providerId: string;
  modelHint?: string;      // 'gpt-4o', 'claude-sonnet-5-5', etc.
  promptTokens?: number;
  responseTokens?: number;
  promptChars?: number;    // fallback when tokens unknown
  responseChars?: number;
  timestamp: number;
}
```

```ts
// src/estimator/index.ts
export interface UsageEstimate {
  energyWh: number;
  waterMl: number;
  co2g: number;
  confidence: 'low' | 'medium';
  sourceNote: string;      // e.g. 'Estimate based on X 2024'
}
export interface Estimator {
  estimate(e: NormalizedUsageEvent): UsageEstimate;
}
```

```ts
// src/characters/types.ts
export type CharacterMood = 'happy' | 'worried' | 'sad';
export interface CharacterPack {
  id: string;              // 'penguin'
  label: string;           // 'Penguin on an iceberg'
  description: string;
  moodFor(usageRatio: number): CharacterMood;
  assets: Record<CharacterMood, string>;
  caption(mood: CharacterMood, usageRatio: number): string;
}
```

## 8. Nudging System

The nudge is built around a `CharacterPack`. v1 ships one pack – the penguin. Adding more packs means dropping a new folder under `src/characters/` and `public/characters/` and registering it.

- Three mood states: happy, worried, sad. The pack decides the thresholds.
- Mood is driven by `usageRatio = todayUsage / dailyBudget` (budget is user-configurable).
- Default penguin thresholds: happy < 0.5, worried < 1.0, sad ≥ 1.0 (iceberg visibly melted).
- Transitions animate with a short CSS fade so the change is noticeable but not jarring.
- Character sits in a draggable floating widget, bottom-right by default. Can be collapsed to a small badge.
- Captions are short and non-preachy. happy – "Having a good day." / worried – "Getting warm up here." / sad – "The ice is melting."

### Adding a new character pack

1. Create `public/characters/<id>/` with mood images (PNG or SVG) and a `meta.json`.
2. Create `src/characters/<id>/character.ts` implementing `CharacterPack`.
3. Register it in `src/characters/index.ts`.
4. It automatically appears in the options page character picker.

## 9. Resource Estimation

v1 uses a simple, transparent table-based estimator. Numbers are approximate and labeled as estimates in the UI.

- Per-model constants in `src/estimator/models.ts`: `energyWhPerKToken` (in + out), `waterMlPerKWh`, `gCO2PerKWh`.
- Fallback constants used when model is unknown.
- If token counts are not available from the page, fall back to a cheap token estimator (chars / 4) in `src/lib/tokens.ts`.
- Cite the source of constants in `sourceNote` so users can trace the number.
- Self-footprint in `src/estimator/self.ts`: a small constant per active minute of the content script plus per stored event. Added to the daily tally in its own "Extension overhead" bucket.

## 10. Storage Schema

Single namespaced key `mindful-ai:v1` in `chrome.storage.local`. See `src/store/schema.ts` for the typed `StoredState`, `UsageEventRecord`, and migration logic. Events are ring-buffered (last 30 days); all-time totals accumulate independently so they survive pruning.

## 11. Provider Adapters

Each adapter is defensive: AI provider UIs change often. Prefer stable hooks (fetch interception) over fragile DOM selectors where possible. If an adapter cannot determine a value, it omits it rather than guessing.

- **ChatGPT** (chat.openai.com, chatgpt.com): hook fetch for `/backend-api/conversation`; extract prompt and response sizes from the SSE stream when present.
- **Claude** (claude.ai): hook fetch for `/api/organizations/*/chat_conversations/*/completion`.
- **Gemini** (gemini.google.com): DOM-observe sent/received message nodes; estimate tokens from text length.
- **Perplexity** (perplexity.ai): hook fetch for `/rest/sse/perplexity_ask`.

Adapters never store full prompt or response text. Only lengths and token counts leave the adapter.

## 12. Permissions (manifest)

- `storage`
- `scripting`
- `host_permissions`: only the enabled provider domains (no `<all_urls>`)
- `action` (popup)

## 13. UI Surfaces

**In-page widget:** character image + short caption + today's energy number. Click to expand into a small card: today / week / all-time, provider breakdown, settings. Draggable; remembers position per site.

**Popup:** totals cards (energy, water, CO₂) with trend arrow vs yesterday; 7-day bar chart of energy by day, split by provider; "what this means" row with plain-language comparisons.

**Options page:** enable/disable providers; pick character pack (auto-populated from registry); daily energy budget slider; export data (JSON) / reset all data; clear statement that everything is local.

## 14. Privacy Principles

- No prompt or response text is persisted.
- No network requests to any third party from the extension itself.
- All data in `chrome.storage.local`; one-click export and reset.

## 15. Testing

- Unit tests for Estimator, token fallbacks, character mood state machine, schema migrations, adapter parsing helpers.
- Snapshot UI tests for popup and widget.
- Smoke tests with Playwright against recorded provider pages to catch adapter regressions.

## 16. Implementation Phases

1. Scaffold. Manifest V3 + Vite + CRXJS + TS + Tailwind.
2. Core interfaces. ProviderAdapter, Estimator, CharacterPack, StoredState + Zustand store.
3. First provider adapter (ChatGPT) end-to-end.
4. Default Estimator + models table + self-accounting.
5. In-page widget with penguin character pack.
6. Popup dashboard with totals + 7-day chart.
7. Options page + character picker.
8. Remaining adapters: Claude, Gemini, Perplexity.
9. Polish: animations, accessibility, README + screenshots.

## 17. Future Work

- Prompt suggestions that nudge toward shorter / more efficient conversations.
- More character packs (polar bear, coral reef, forest).
- Optional opt-in anonymous aggregate reporting.
- Firefox port (manifest adjustments).
- Per-site daily budgets.

## 18. Notes for Contributors

- Treat this document as the spec. Keep the interfaces in §7 stable – everything else is implementation detail.
- Placeholder penguin images live at `public/characters/penguin/{happy,worried,sad}.png`; drop real art in to replace them. `npm run assets` regenerates placeholders only for missing files.
- Never log or store prompt or response text.
- Prefer fewer lines of code and clearer module boundaries over cleverness.
