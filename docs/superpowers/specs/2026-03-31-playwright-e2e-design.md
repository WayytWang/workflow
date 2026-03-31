# Playwright E2E Integration Test Design

**Date:** 2026-03-31  
**Project:** city-vitality-map  
**Scope:** Frontend integration testing via Playwright

## Overview

End-to-end integration tests for the City Vitality Map app. Tests run against the real Go backend (`server.exe`), automatically managed by Playwright's globalSetup/Teardown hooks. Test suite lives in a standalone `e2e/` directory at workspace root (`e:\ai_space\workflow\e2e\`).

## Directory Structure

```
e2e/
├── playwright.config.ts        # Browser config, baseURL, screenshot, reporter
├── global-setup.ts             # Spawn server.exe, poll until port ready
├── global-teardown.ts          # Kill backend process by PID
├── tsconfig.json               # TypeScript config for the e2e package
├── tests/
│   ├── page-load.spec.ts       # Page load: map canvas + ranking list present
│   ├── ranking-filter.spec.ts  # Province filter: ranking updates correctly
│   ├── city-detail.spec.ts     # City detail panel: open, verify data
│   └── detail-close.spec.ts   # Detail panel: close via ✕ button
├── fixtures/
│   └── app.fixture.ts          # Page Object: encapsulates element interactions
└── package.json
```

## Architecture

### Backend Lifecycle (globalSetup / globalTeardown)

**globalSetup.ts**

- Resolve server path relative to `__dirname`:
  ```ts
  const serverPath = path.resolve(__dirname, '../city-vitality-map/backend/server.exe');
  ```
- `spawn(serverPath, [], { cwd: path.dirname(serverPath), detached: false })`
- Poll `http://localhost:8080/api/cities` using Node built-in `http.get` — do NOT use `fetch` (compatibility) or `axios` (not in deps). Poll every 300ms until HTTP 200, timeout 10s.
- Write PID as string to: `path.resolve(__dirname, '.e2e-server.pid')`
- Throw on timeout: `"Backend server failed to start within 10s"`

**globalTeardown.ts**

- Read PID file: `path.resolve(__dirname, '.e2e-server.pid')`
- Parse as integer: `const pid = parseInt(fs.readFileSync(pidFile, 'utf-8'), 10)`
- Windows-safe termination (environment is Windows 11):
  ```ts
  if (process.platform === 'win32') {
    execSync(`taskkill /PID ${pid} /F`);
  } else {
    process.kill(pid, 'SIGTERM');
  }
  ```
- Delete pid file

### TypeScript Configuration (`tsconfig.json`)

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

### Playwright Configuration (`playwright.config.ts`)

```ts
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
    ['list']
  ],
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }]
});
```

### `package.json`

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

### Page Object (`fixtures/app.fixture.ts`)

Encapsulates all element interactions so test files describe *what*, not *how*:

| Method | Implementation note |
|--------|---------------------|
| `waitForMapReady()` | `page.waitForSelector('#map-container canvas')`, then `page.waitForFunction(() => (document.querySelector('#map-container canvas') as HTMLCanvasElement)?.width > 0)` — must use `waitForFunction` (not one-shot `evaluate`) because ECharts renders async after canvas mount |
| `waitForRankingLoaded()` | `page.waitForSelector('.ranking-item')` — confirms API data rendered |
| `getRankingItems()` | `page.locator('.ranking-item')` |
| `clickRankingItem(cityName)` | `page.locator(`.ranking-item[data-city-name="${cityName}"]`).click()` |
| `getFirstRankingCityName()` | Read `data-city-name` attribute of first `.ranking-item` via `page.locator('.ranking-item').first().getAttribute('data-city-name')` |
| `getFirstRankingProvince()` | Read inner text of `.rank-province` inside first `.ranking-item` |
| `selectProvince(province)` | `page.selectOption('#province-filter', province)` |
| `getRankingProvinceTexts()` | Collect `.rank-province` inner text for all visible ranking items |
| `getDetailPanel()` | `page.locator('#detail-panel')` |
| `closeDetail()` | `page.locator('#detail-close').click()` |

### DOM Reference (confirmed against source files)

| Element | Selector | Notes |
|---------|----------|-------|
| Ranking list item | `.ranking-item` | Has `data-city-name` attribute (set in `app.js:112`) |
| Province label in item | `.rank-province` | `<span>` inside `.ranking-item`, inner text is province name |
| Province filter dropdown | `#province-filter` | `<select>` element |
| ECharts canvas | `#map-container canvas` | Injected by ECharts on init |
| Detail panel | `#detail-panel` | `.hidden` class = `display: none` (confirmed in `style.css:30`) |
| City name in detail | `#detail-city-name` | Text set from `city.city` field |
| Total count in detail | `#detail-total` | Template: `演出总场次：${city.event_count} 场` — "场" is a hardcoded label in `app.js:156` |
| Breakdown list | `#detail-breakdown` | Always has exactly 3 `<li>` items (concert, music_festival, theater) |
| Close button | `#detail-close` | |

## Test Scenarios

### `page-load.spec.ts`
- Navigate to `baseURL` (`/`)
- Call `waitForRankingLoaded()` — confirms API fetch completed
- Assert `page.locator('.ranking-item').count()` is `> 0`
- Call `waitForMapReady()` — asserts canvas exists AND has non-zero width

### `ranking-filter.spec.ts`
- Navigate and wait for ranking
- Read province of first item via `getFirstRankingProvince()` — dynamic, no hardcoded province names
- Record current item count: `const countBefore = await getRankingItems().count()`
- Call `selectProvince(province)`
- Wait for ranking list to fully re-render: `page.waitForFunction((before) => { const items = document.querySelectorAll('.ranking-item'); return items.length > 0 && items.length !== before; }, countBefore)` — waits until count is both non-zero and different from pre-filter count, avoiding partial-render races
- Collect all `.rank-province` text contents via `getRankingProvinceTexts()`
- Assert every text equals the selected province

### `city-detail.spec.ts`
- Navigate and wait for ranking
- Obtain city name: `const cityName = await getFirstRankingCityName()` — reads `data-city-name` attribute of first `.ranking-item`
- Click item: `await clickRankingItem(cityName)` — uses `[data-city-name="${cityName}"]` selector
- Assert `expect(page.locator('#detail-panel')).toBeVisible()` — `.hidden` removed means `display:none` lifted
- Assert `page.locator('#detail-city-name').textContent()` is non-empty string
- Assert `expect(page.locator('#detail-total')).toContainText('场')` — "场" is hardcoded label in app.js
- Assert `expect(page.locator('#detail-breakdown li')).toHaveCount(3)`

### `detail-close.spec.ts`
- Navigate, wait for ranking, click first item to open detail
- Assert `expect(page.locator('#detail-panel')).toBeVisible()`
- Click `#detail-close`
- Assert `expect(page.locator('#detail-panel')).toBeHidden()` — Playwright checks computed style; `display:none` makes `toBeHidden()` pass. Do NOT use DOM-presence checks (element stays in DOM).

## Failure Artifacts

- **Screenshot:** captured automatically on test failure via `screenshot: 'only-on-failure'`; saved to `test-results/` by Playwright default
- **Terminal log:** `list` reporter prints pass/fail with duration per test to stdout
- **HTML report:** `playwright-report/` directory; view with `npm run report`

## First-Run Setup

```bash
cd e2e
npm install
npx playwright install chromium
# Behind a proxy: set PLAYWRIGHT_BROWSERS_PATH=<local-cache-dir> before install
```

## Test Execution

```bash
cd e2e
npm test                              # run all tests
npm run report                        # open HTML report
npx playwright test --headed          # visible browser for debugging
npx playwright test tests/page-load.spec.ts  # single file
```
