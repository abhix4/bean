import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
if (!process.argv[2]) throw new Error('Pass a generated inspector.html path');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await page.route(/^https?:/, (route) => route.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL(resolve(process.argv[2])).href);
  assert.ok(await page.locator('article').count());
  assert.equal(await page.locator('h2').filter({ hasText: 'unknown' }).count(), 0);
  assert.match(await page.locator('iframe').getAttribute('src'), /\.pdf#page=1/);
  await page
    .getByText('Extracted source blocks and exact character spans', { exact: true })
    .first()
    .click();
  assert.ok(await page.locator('details[open] pre').count());
  await page.locator('input').fill('nonexistent-filter-value');
  assert.equal(await page.locator('article:visible').count(), 0);
  await page.locator('input').fill('');
  assert.ok(await page.locator('article:visible').count());
  await page.getByRole('link', { name: 'Next', exact: true }).first().click();
  assert.match(new URL(page.url()).hash, /^#[a-f0-9]{64}$/);
  await page.screenshot({ path: '/tmp/bean-chunk-inspector.png' });
  assert.deepEqual(errors, []);
  console.log('Inspector PDF links, block comparison, filters and navigation passed.');
} finally {
  await browser.close();
}
