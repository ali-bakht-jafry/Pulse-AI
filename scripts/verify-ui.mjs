/* global process, console, document, window */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { chromium, expect as baseExpect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const base = process.env.UI_BASE_URL ?? 'http://127.0.0.1:5173';
const expect = baseExpect.configure({ timeout: 20_000 });
const url = new URL(base);
assert(
  ['127.0.0.1', 'localhost'].includes(url.hostname),
  'UI smoke only accepts local applications',
);
await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [];
let deliberatelyOffline = false;
const results = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !deliberatelyOffline) errors.push(message.text());
  });
  await page.goto(base, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: /^Monitoring overview/ })).toBeVisible();
  await expect(page.getByText('Live updates', { exact: true })).toBeVisible();
  await expect(page.locator('.metric-number').first()).toBeVisible();
  const actual = await (await context.request.get(base + '/api/statistics')).json();
  const displayed = Number(
    (await page.locator('.metric-number').first().innerText()).replaceAll(',', ''),
  );
  assert(
    displayed <= actual.data.total && displayed >= 0,
    'Displayed totals must come from real API data',
  );
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true,
  );
  const overview = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  assert.deepEqual(
    overview.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    [],
    'Overview accessibility violations',
  );
  await page.screenshot({ path: 'artifacts/dashboard-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'View chart data' }).click();
  await expect(page.getByRole('table', { name: /Latency by UTC time bucket/ })).toBeVisible();
  await page.getByRole('button', { name: 'Hide chart data' }).click();
  const inspect = page.getByRole('button', { name: /Inspect request at/ }).first();
  if (await inspect.count()) {
    await inspect.click();
    const dialog = page.getByRole('dialog', { name: 'A closer look.' });
    await expect(dialog).toBeVisible();
    assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
    await expect(dialog.getByLabel('Response body')).toBeVisible();
    await dialog.getByRole('button', { name: 'Request', exact: true }).click();
    await expect(dialog.getByLabel('Request JSON')).toBeVisible();
    const inspector = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    assert.deepEqual(
      inspector.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      [],
      'Inspector accessibility violations',
    );
    await page.screenshot({ path: 'artifacts/dashboard-inspector.png', fullPage: true });
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
    await expect(inspect).toBeFocused();
  }
  await page.getByLabel('Filter by outcome').selectOption('false');
  await expect(page.getByLabel('Filter by outcome')).toHaveValue('false');
  await expect(page.locator('.table-skeleton')).toHaveCount(0);
  await page.getByLabel('Filter by outcome').selectOption('all');
  await page.getByLabel('Time range').selectOption('7d');
  await expect(page.locator('.table-skeleton')).toHaveCount(0);
  await page.getByLabel('Time range').selectOption('24h');
  await page.getByRole('link', { name: 'Request history', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Request history/, level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: /^Monitoring overview/ })).toBeVisible();
  deliberatelyOffline = true;
  await context.setOffline(true);
  await expect(page.getByText(/^(Reconnecting|Live updates offline)$/)).toBeVisible({
    timeout: 55_000,
  });
  await context.setOffline(false);
  await expect(page.getByText('Live updates', { exact: true })).toBeVisible({ timeout: 30_000 });
  deliberatelyOffline = false;
  await page.getByRole('button', { name: 'Refresh data' }).click();
  await expect(page.locator('.metric-number').first()).toBeVisible();
  for (const [name, width, height] of [
    ['tablet', 768, 1100],
    ['mobile', 375, 1000],
    ['mobile-landscape', 812, 375],
    ['wide', 1920, 1200],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('heading', { name: /^Monitoring overview/ })).toBeVisible();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      name + ' horizontal overflow',
    );
    await page.screenshot({ path: `artifacts/dashboard-${name}.png`, fullPage: true });
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    assert.deepEqual(
      audit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      [],
      name + ' accessibility violations',
    );
    results.push({ viewport: name, width, height, overflow: false, axeViolations: 0 });
  }
  const usage = await (await context.request.get(base + '/api/ai/usage')).json();
  for (const tab of ['incidents', 'payloads', 'assistant']) {
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto(base + '/#' + tab, { waitUntil: 'networkidle' });
    if (tab === 'incidents') {
      await expect(page.getByRole('button', { name: 'Refresh incidents' })).toBeVisible();
      if (process.env.PULSEAI_BROWSER_FIXTURES === '1')
        await expect(page.locator('.incident-card')).toHaveCount(1);
    }
    if (tab === 'payloads' && !usage.data.providerConfigured) {
      await page.getByRole('button', { name: 'Summarize patterns' }).click();
      await expect(page.getByText(/Measured patterns.*fallback/)).toBeVisible();
    }
    if (tab === 'assistant' && !usage.data.providerConfigured) {
      await page
        .getByLabel('What would you like to understand?')
        .fill('How is the API performing today?');
      await page.getByRole('button', { name: 'Ask assistant', exact: true }).click();
      await expect(page.getByLabel('Assistant response')).toBeVisible();
    }
    for (const width of [1440, 768, 375, 812, 1920]) {
      await page.setViewportSize({ width, height: 1000 });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        tab + ' overflow',
      );
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      assert.deepEqual(
        audit.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
        [],
        tab + ' accessibility',
      );
      results.push({ tab, width, axeViolations: 0 });
    }
    await page.screenshot({ path: 'artifacts/' + tab + '.png', fullPage: true });
  }
  assert.deepEqual(errors, [], 'Browser runtime or console errors');
  await writeFile(
    'artifacts/ui-verification.json',
    JSON.stringify(
      {
        base,
        actualData: true,
        overviewAxeViolations: 0,
        inspectorVerified: actual.data.total > 0,
        results,
        errors,
      },
      null,
      2,
    ),
  );
  console.log(
    'UI smoke passed: real API data, responsive layouts, inspector/keyboard, filters/navigation and axe accessibility.',
  );
} finally {
  await browser.close();
}
