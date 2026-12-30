import { test as base } from '@playwright/test';

export { expect, type Locator, type Page } from '@playwright/test';

/** Answers what Web Analytics sends from the public site, so that a test doesn't count as a visit. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('**/cdn-cgi/rum*', (route) => route.fulfill({ status: 204 }));
    await use(page);
  },
});
