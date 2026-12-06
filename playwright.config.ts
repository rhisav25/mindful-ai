import { defineConfig } from '@playwright/test';

/**
 * Playwright smoke tests. These exercise adapter *parsing* against saved
 * fixtures rather than live provider sites (which change constantly and require
 * auth). Recorded provider-page fixtures can be added under e2e/fixtures/ to
 * catch adapter regressions. See SPEC.md §15.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: {
    headless: true,
  },
});
