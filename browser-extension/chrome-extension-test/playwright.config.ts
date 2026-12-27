import { defineConfig, devices } from '@playwright/test';

const attachedChrome = Boolean(process.env.PLAYWRIGHT_CDP_URL);
const authOnly = process.env.PLAYWRIGHT_AUTH_ONLY === '1';
const requiresLogin = /@requires-login|(?:custom_test|practice_standings|submission_details)\.spec\.ts\b/;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 1 : 0,
  /* One test at a time: AtCoder answers "429 Too Many Requests" to several browsers. */
  workers: 1,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    // baseURL: 'http://127.0.0.1:3000',

    /* No traces: on the big standings pages, they make the retried tests time out. */
    trace: 'off',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: '**/firefox.spec.ts',
      grep: authOnly ? requiresLogin : undefined,
      grepInvert: attachedChrome ? undefined : requiresLogin,
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      /* The tests that need no settings page: Playwright cannot open it in Firefox. */
      testMatch: ['firefox', 'mark_solved_problems', 'virtual_timer', 'print_page_jump_links'].map(name => `**/${name}.spec.ts`),
      grepInvert: requiresLogin,
    },
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://127.0.0.1:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});
