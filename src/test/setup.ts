/**
 * Vitest setup: a minimal chrome API stub so modules that touch
 * chrome.* during import don't blow up under jsdom.
 */

const storage: Record<string, unknown> = {};

const chromeStub = {
  runtime: {
    getURL: (p: string) => `chrome-extension://test/${p}`,
    sendMessage: async () => ({ ok: true }),
    onMessage: { addListener: () => {}, removeListener: () => {} },
    openOptionsPage: () => {},
  },
  storage: {
    local: {
      get: async (key: string) => ({ [key]: storage[key] }),
      set: async (obj: Record<string, unknown>) => {
        Object.assign(storage, obj);
      },
    },
  },
};

(globalThis as unknown as { chrome: unknown }).chrome = chromeStub;
