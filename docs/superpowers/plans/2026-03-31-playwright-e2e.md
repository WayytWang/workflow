# Playwright E2E Integration Tests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Playwright E2E integration test suite in `e2e/` that auto-starts the Go backend, runs 4 frontend test scenarios, captures screenshots on failure, and tears down cleanly on Windows 11.

**Architecture:** A standalone `e2e/` npm package with `globalSetup`/`globalTeardown` managing `server.exe` lifecycle via `child_process.spawn` + `taskkill`. A Page Object in `fixtures/app.fixture.ts` encapsulates all DOM interactions. Four spec files cover: page load, province filter, city detail, and detail close.

**Tech Stack:** TypeScript, @playwright/test ^1.50.0, Node built-in `http` + `child_process` + `fs`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `e2e/package.json` | Create | npm package definition, scripts, devDeps |
| `e2e/tsconfig.json` | Create | TypeScript compiler config (commonjs, ES2020) |
| `e2e/playwright.config.ts` | Create | Playwright config: baseURL, screenshot, reporters, globalSetup/Teardown |
| `e2e/global-setup.ts` | Create | Spawn server.exe, poll /api/cities, write PID file |
| `e2e/global-teardown.ts` | Create | Read PID, taskkill on win32, delete PID file |
| `e2e/fixtures/app.fixture.ts` | Create | Page Object with all element interaction methods |
| `e2e/tests/page-load.spec.ts` | Create | Test: initial page load shows ranking + map canvas |
| `e2e/tests/ranking-filter.spec.ts` | Create | Test: province filter updates ranking list |
| `e2e/tests/city-detail.spec.ts` | Create | Test: clicking ranking item opens detail panel |
| `e2e/tests/detail-close.spec.ts` | Create | Test: clicking ✕ hides detail panel |

---

## Task 1: Package Scaffold

**Files:**
- Create: `e2e/package.json`
- Create: `e2e/tsconfig.json`

- [ ] **Step 1: Create `e2e/package.json`**

```json
{
  "name": "city-vitality-map-e2e",
  "version": "1.0.0",
  "scripts": {
    "test": "playwright test",
    "report": "playwright show-report"
  },
  "devDependencies": {
    "@playwright/test": "^1.50.0",
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Create `e2e/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "strict": true,
    "esModuleInterop": true,
    "outDir": "dist"
  },
  "include": ["**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: Install dependencies**

```bash
cd e2e
npm install
npx playwright install chromium
```

Expected: `node_modules/` created, no errors. Playwright downloads Chromium binary (~150MB).

- [ ] **Step 4: Commit**

```bash
git add e2e/package.json e2e/tsconfig.json e2e/package-lock.json
git commit -m "chore(e2e): scaffold npm package and tsconfig"
```

---

## Task 2: Playwright Config

**Files:**
- Create: `e2e/playwright.config.ts`

- [ ] **Step 1: Create `e2e/playwright.config.ts`**

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  use: {
    baseURL: 'http://localhost:8080',
    screenshot: 'only-on-failure',
  },
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['list'],
  ],
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
  ],
});
```

- [ ] **Step 2: Verify TypeScript accepts the config**

```bash
cd e2e
npx tsc --noEmit
```

Expected: No errors. If errors mention missing types, `@playwright/test` ships its own — no extra `@types` package needed.

- [ ] **Step 3: Commit**

```bash
git add e2e/playwright.config.ts
git commit -m "chore(e2e): add playwright config"
```

---

## Task 3: Backend Lifecycle (globalSetup + globalTeardown)

**Files:**
- Create: `e2e/global-setup.ts`
- Create: `e2e/global-teardown.ts`

The PID file path is anchored to `__dirname` (the `e2e/` directory). The server path resolves one level up from `e2e/` to `city-vitality-map/backend/server.exe`.

- [ ] **Step 1: Create `e2e/global-setup.ts`**

```typescript
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';
import * as path from 'path';

const PID_FILE = path.resolve(__dirname, '.e2e-server.pid');
const SERVER_PATH = path.resolve(
  __dirname,
  '../city-vitality-map/backend/server.exe'
);
const POLL_URL = 'http://localhost:8080/api/cities';
const POLL_INTERVAL_MS = 300;
const TIMEOUT_MS = 10_000;

function pollReady(): Promise<void> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + TIMEOUT_MS;

    function attempt() {
      http.get(POLL_URL, (res) => {
        if (res.statusCode === 200) {
          resolve();
        } else if (Date.now() < deadline) {
          setTimeout(attempt, POLL_INTERVAL_MS);
        } else {
          reject(new Error('Backend server failed to start within 10s'));
        }
        res.resume(); // consume response so socket is released
      }).on('error', () => {
        if (Date.now() < deadline) {
          setTimeout(attempt, POLL_INTERVAL_MS);
        } else {
          reject(new Error('Backend server failed to start within 10s'));
        }
      });
    }

    attempt();
  });
}

export default async function globalSetup() {
  if (!fs.existsSync(SERVER_PATH)) {
    throw new Error(`server.exe not found at: ${SERVER_PATH}`);
  }

  const server = spawn(SERVER_PATH, [], {
    cwd: path.dirname(SERVER_PATH),
    detached: false,
    stdio: 'ignore',
  });

  fs.writeFileSync(PID_FILE, String(server.pid));
  console.log(`[globalSetup] server.exe started (PID ${server.pid})`);

  await pollReady();
  console.log('[globalSetup] backend ready');
}
```

- [ ] **Step 2: Create `e2e/global-teardown.ts`**

```typescript
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const PID_FILE = path.resolve(__dirname, '.e2e-server.pid');

export default async function globalTeardown() {
  if (!fs.existsSync(PID_FILE)) {
    console.warn('[globalTeardown] PID file not found, skipping kill');
    return;
  }

  const pid = parseInt(fs.readFileSync(PID_FILE, 'utf-8'), 10);
  console.log(`[globalTeardown] killing server PID ${pid}`);

  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /PID ${pid} /F`);
    } else {
      process.kill(pid, 'SIGTERM');
    }
  } catch (err) {
    console.warn(`[globalTeardown] kill failed (process may have already exited):`, err);
  } finally {
    fs.unlinkSync(PID_FILE);
  }
}
```

- [ ] **Step 3: Type-check**

```bash
cd e2e
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 4: Smoke test — verify setup/teardown works alone**

```bash
cd e2e
npx playwright test --list
```

Expected: Playwright loads config, runs globalSetup, prints "backend ready", lists 0 tests (none written yet), runs globalTeardown. No crash. If `server.exe not found` error appears, check the relative path — from `e2e/`, `../city-vitality-map/backend/server.exe` should resolve correctly.

- [ ] **Step 5: Commit**

```bash
git add e2e/global-setup.ts e2e/global-teardown.ts
git commit -m "feat(e2e): add globalSetup/Teardown for backend lifecycle"
```

---

## Task 4: Page Object

**Files:**
- Create: `e2e/fixtures/app.fixture.ts`

The Page Object class takes a Playwright `Page` instance and exposes semantic methods. No test logic lives here — only element interactions and waits.

- [ ] **Step 1: Create `e2e/fixtures/app.fixture.ts`**

```typescript
import { Page, Locator } from '@playwright/test';

export class AppPage {
  constructor(private page: Page) {}

  /** Wait for ECharts canvas to exist AND have non-zero width (confirms render, not just mount) */
  async waitForMapReady(): Promise<void> {
    await this.page.waitForSelector('#map-container canvas');
    await this.page.waitForFunction(
      () => (document.querySelector('#map-container canvas') as HTMLCanvasElement)?.width > 0
    );
  }

  /** Wait for at least one ranking item — confirms /api/cities loaded and rendered */
  async waitForRankingLoaded(): Promise<void> {
    await this.page.waitForSelector('.ranking-item');
  }

  getRankingItems(): Locator {
    return this.page.locator('.ranking-item');
  }

  /** Read data-city-name attribute of first ranking item */
  async getFirstRankingCityName(): Promise<string> {
    return (await this.page.locator('.ranking-item').first().getAttribute('data-city-name')) ?? '';
  }

  /** Read province text (inner .rank-province span) of first ranking item */
  async getFirstRankingProvince(): Promise<string> {
    return (await this.page.locator('.ranking-item').first().locator('.rank-province').innerText()).trim();
  }

  /** Click the ranking item whose data-city-name equals cityName */
  async clickRankingItem(cityName: string): Promise<void> {
    await this.page.locator(`.ranking-item[data-city-name="${cityName}"]`).click();
  }

  /** Select a province in the #province-filter dropdown */
  async selectProvince(province: string): Promise<void> {
    await this.page.selectOption('#province-filter', province);
  }

  /** Collect inner text of every .rank-province span in the current ranking list */
  async getRankingProvinceTexts(): Promise<string[]> {
    return this.page.locator('.rank-province').allInnerTexts();
  }

  getDetailPanel(): Locator {
    return this.page.locator('#detail-panel');
  }

  async closeDetail(): Promise<void> {
    await this.page.locator('#detail-close').click();
  }
}
```

- [ ] **Step 2: Type-check**

```bash
cd e2e
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add e2e/fixtures/app.fixture.ts
git commit -m "feat(e2e): add AppPage page object"
```

---

## Task 5: page-load.spec.ts

**Files:**
- Create: `e2e/tests/page-load.spec.ts`

- [ ] **Step 1: Create `e2e/tests/page-load.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';
import { AppPage } from '../fixtures/app.fixture';

test('page loads with ranking list and rendered map', async ({ page }) => {
  const app = new AppPage(page);

  await page.goto('/');
  await app.waitForRankingLoaded();

  // Ranking list has at least one city
  const count = await app.getRankingItems().count();
  expect(count).toBeGreaterThan(0);

  // ECharts canvas exists and has rendered (non-zero width)
  await app.waitForMapReady();
});
```

- [ ] **Step 2: Run this test**

```bash
cd e2e
npx playwright test tests/page-load.spec.ts --reporter=list
```

Expected: 1 passed. If it fails with `ERR_CONNECTION_REFUSED`, the backend did not start — check globalSetup logs. If canvas width stays 0, ECharts may need more time; increase `waitForFunction` timeout by adding `{ timeout: 15000 }` as second arg.

- [ ] **Step 3: Commit**

```bash
git add e2e/tests/page-load.spec.ts
git commit -m "test(e2e): page-load spec"
```

---

## Task 6: ranking-filter.spec.ts

**Files:**
- Create: `e2e/tests/ranking-filter.spec.ts`

- [ ] **Step 1: Create `e2e/tests/ranking-filter.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';
import { AppPage } from '../fixtures/app.fixture';

test('province filter updates ranking list to show only that province', async ({ page }) => {
  const app = new AppPage(page);

  await page.goto('/');
  await app.waitForRankingLoaded();

  // Read province dynamically from first item — no hardcoded data
  const province = await app.getFirstRankingProvince();
  const countBefore = await app.getRankingItems().count();

  await app.selectProvince(province);

  // Wait until ranking list has re-rendered with a different count
  // (count > 0 ensures partial render is not captured)
  await page.waitForFunction(
    (before: number) => {
      const items = document.querySelectorAll('.ranking-item');
      return items.length > 0 && items.length !== before;
    },
    countBefore
  );

  const provinceTexts = await app.getRankingProvinceTexts();
  expect(provinceTexts.length).toBeGreaterThan(0);
  for (const text of provinceTexts) {
    expect(text.trim()).toBe(province);
  }
});
```

- [ ] **Step 2: Run this test**

```bash
cd e2e
npx playwright test tests/ranking-filter.spec.ts --reporter=list
```

Expected: 1 passed.

**Note on edge case:** If the first city's province has ALL cities (count doesn't change after filter), the `waitForFunction` will time out. In that case the test is still correct — you can add a fallback: if `countBefore === totalCities`, pick the province of the LAST item instead.

- [ ] **Step 3: Commit**

```bash
git add e2e/tests/ranking-filter.spec.ts
git commit -m "test(e2e): ranking-filter spec"
```

---

## Task 7: city-detail.spec.ts

**Files:**
- Create: `e2e/tests/city-detail.spec.ts`

- [ ] **Step 1: Create `e2e/tests/city-detail.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';
import { AppPage } from '../fixtures/app.fixture';

test('clicking a ranking item opens city detail panel with correct data', async ({ page }) => {
  const app = new AppPage(page);

  await page.goto('/');
  await app.waitForRankingLoaded();

  // Get the first city name via data-city-name attribute
  const cityName = await app.getFirstRankingCityName();
  expect(cityName).toBeTruthy(); // guard: attribute must exist

  await app.clickRankingItem(cityName);

  // Detail panel becomes visible
  await expect(app.getDetailPanel()).toBeVisible();

  // City name is shown
  const detailName = await page.locator('#detail-city-name').textContent();
  expect(detailName?.trim()).toBeTruthy();

  // Total shows "场" (hardcoded label in app.js:156)
  await expect(page.locator('#detail-total')).toContainText('场');

  // Breakdown always has exactly 3 items: concert, music_festival, theater
  await expect(page.locator('#detail-breakdown li')).toHaveCount(3);
});
```

- [ ] **Step 2: Run this test**

```bash
cd e2e
npx playwright test tests/city-detail.spec.ts --reporter=list
```

Expected: 1 passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/tests/city-detail.spec.ts
git commit -m "test(e2e): city-detail spec"
```

---

## Task 8: detail-close.spec.ts

**Files:**
- Create: `e2e/tests/detail-close.spec.ts`

- [ ] **Step 1: Create `e2e/tests/detail-close.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';
import { AppPage } from '../fixtures/app.fixture';

test('clicking close button hides the detail panel', async ({ page }) => {
  const app = new AppPage(page);

  await page.goto('/');
  await app.waitForRankingLoaded();

  // Open detail panel
  const cityName = await app.getFirstRankingCityName();
  await app.clickRankingItem(cityName);
  await expect(app.getDetailPanel()).toBeVisible();

  // Close it
  await app.closeDetail();

  // Panel element stays in DOM but display:none makes it hidden
  // Use toBeHidden() — Playwright checks computed style, not DOM presence
  await expect(app.getDetailPanel()).toBeHidden();
});
```

- [ ] **Step 2: Run this test**

```bash
cd e2e
npx playwright test tests/detail-close.spec.ts --reporter=list
```

Expected: 1 passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/tests/detail-close.spec.ts
git commit -m "test(e2e): detail-close spec"
```

---

## Task 9: Full Suite Run + Report

- [ ] **Step 1: Run all tests**

```bash
cd e2e
npx playwright test --reporter=list
```

Expected output:
```
  ✓ chromium › page-load.spec.ts › page loads with ranking list and rendered map
  ✓ chromium › ranking-filter.spec.ts › province filter updates ranking list to show only that province
  ✓ chromium › city-detail.spec.ts › clicking a ranking item opens city detail panel with correct data
  ✓ chromium › detail-close.spec.ts › clicking close button hides the detail panel

  4 passed (Xs)
```

- [ ] **Step 2: Open HTML report**

```bash
npm run report
```

Verify screenshots appear under failed tests (if any). On a clean run, no screenshots appear.

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "test(e2e): all 4 specs passing, e2e suite complete"
```

---

## Troubleshooting Reference

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| `server.exe not found` | Wrong relative path | Verify `e2e/` is at workspace root alongside `city-vitality-map/` |
| `ERR_CONNECTION_REFUSED` in tests | Backend did not start | Check `globalSetup` console output; run `server.exe` manually first |
| Canvas width stays 0 | ECharts CDN slow | Add `{ timeout: 20000 }` to `waitForFunction` in `waitForMapReady()` |
| `ranking-filter` timeout | Single-province dataset | All cities may be in one province; pick last item's province instead of first |
| `taskkill` error in teardown | Process already exited | Non-fatal; the `try/catch` in teardown handles this gracefully |
