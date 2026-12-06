# Mindful AI 🐧

A Manifest V3 Chrome extension that tracks the **environmental footprint of your AI conversations** — energy (Wh), water (mL), and CO₂ (g) — shows it in real time, and uses a cute penguin (whose iceberg melts as usage grows) as a gentle nudge toward more mindful use.

- 🔒 **Fully local.** No accounts, no telemetry, no network requests. Nothing leaves your browser.
- 🧊 **Gentle, not preachy.** A draggable penguin widget reacts to your daily usage.
- 📊 **Honest estimates.** Transparent, research-based numbers — always labeled as estimates — including the extension's own overhead.
- 🧩 **Extensible by design.** Providers, resource estimators, and character packs are drop-in modules.

> **Numbers are estimates**, not exact measurements. They're derived from published research on LLM inference energy and water use, and are intended to build awareness — not to be audited.

## Supported providers

ChatGPT · Claude · Gemini · Perplexity

## Tech stack

TypeScript · Vite + [CRXJS](https://crxjs.dev/) · React · Tailwind CSS · Zustand · Recharts · Vitest · Playwright

## Getting started

```bash
npm install
npm run assets   # generate placeholder art/icons (skips files that already exist)
npm run dev      # start Vite with HMR, writing an unpacked build to dist/
```

### Load the unpacked extension

1. Run `npm run dev` (or `npm run build` for a production build).
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select the **`dist/`** folder.
5. Visit ChatGPT / Claude / Gemini / Perplexity — the penguin appears bottom-right. Send a prompt and watch the numbers tick up. Click the toolbar icon for the dashboard.

## Add your own penguin art

Placeholder images ship so the extension builds immediately. To use real art, drop PNGs (or SVGs) into:

```
public/characters/penguin/happy.png     # usageRatio < 0.5
public/characters/penguin/worried.png   # usageRatio < 1.0
public/characters/penguin/sad.png       # usageRatio ≥ 1.0 (iceberg melted)
```

Recommended: square images, ~128×128 or larger. Rebuild (`npm run dev`/`build`) and reload the extension. `npm run assets` only fills in **missing** files, so it will never overwrite your art.

To add a whole new character (e.g. a polar bear), see **§8 of [SPEC.md](./SPEC.md)**.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev build + HMR → `dist/` |
| `npm run build` | Type-check then production build → `dist/` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest unit tests |
| `npm run test:e2e` | Playwright smoke tests |
| `npm run lint` | ESLint |
| `npm run assets` | Generate placeholder art/icons for missing files |

## Project layout & architecture

See **[SPEC.md](./SPEC.md)** — it's the source of truth for the architecture, the extension-point interfaces (§7), the estimation model (§9), and the privacy principles (§14).

In short: each provider has a small **adapter** (content script) that detects prompts/responses and emits a normalized event; the **background worker** estimates its footprint and persists it; the **popup**, **options page**, and **in-page widget** all read from one shared store.

## Privacy

- **No prompt or response text is ever stored** — only lengths and token counts.
- The extension makes **no network requests** of its own.
- All data lives in `chrome.storage.local`. Export it as JSON or wipe it in one click from the options page.

## License

[MIT](./LICENSE)
