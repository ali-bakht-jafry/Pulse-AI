/* global process, console, document, window */
import assert from 'node:assert/strict';
import { URL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const base = process.env.UI_BASE_URL ?? 'http://127.0.0.1:5173';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch();
const results = [];
try {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [width, height] of [
    [1366, 768],
    [1280, 720],
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [820, 600],
    [1920, 600],
    [375, 812],
    [320, 568],
    [390, 844],
    [812, 375],
  ]) {
    await page.setViewportSize({ width, height });
    for (const tab of ['overview', 'history', 'incidents', 'assistant', 'payloads']) {
      await page.goto(base + '/#' + tab, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toBeVisible();
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `${tab} ${width}x${height} page overflow`,
      );
      const sidebar = page.locator('.sidebar');
      if (width >= 768) {
        assert.equal(
          await sidebar.evaluate((element) => window.getComputedStyle(element).overflowY),
          'auto',
        );
        for (const link of await sidebar.locator('nav a, .documentation-link').all()) {
          await link.focus();
          const box = await link.boundingBox();
          assert(
            box && box.y >= -0.5 && box.y + box.height <= height + 0.5,
            `${tab} ${width}x${height} navigation clipped`,
          );
        }
        await sidebar.evaluate((element) => {
          element.scrollTop = element.scrollHeight;
        });
        const last = sidebar.locator(height > 650 ? '.workspace-footer' : '.documentation-link');
        const box = await last.boundingBox();
        assert(box && box.y + box.height <= height, 'Sidebar bottom unreachable');
        await sidebar.evaluate((element) => {
          element.scrollTop = 0;
        });
      }
      if ((width === 1366 && height === 768) || width === 320) {
        const audit = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        assert.deepEqual(
          audit.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
          [],
          `${tab} accessibility`,
        );
        await page.screenshot({ path: `artifacts/responsive-${tab}-${width}.png`, fullPage: true });
      }
      results.push({ tab, width, height, overflow: false, navigationReachable: true });
    }
  }
  assert.deepEqual(errors, []);
  await writeFile(
    'artifacts/responsive-verification.json',
    JSON.stringify({ results, errors }, null, 2),
  );
  console.log(
    `Responsive verification passed: ${results.length} screen/viewport combinations, sidebar keyboard reachability and axe checks.`,
  );
} finally {
  await browser.close();
}
