import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const origin = process.env.BEAN_WEB_URL;
if (!origin) throw Error('Use the disposable local browser harness.');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 740 },
    extraHTTPHeaders: { 'X-Synthetic-User': crypto.randomUUID() },
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError');
      },
    });
  });
  await page.route('**/api/profile', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'text/html',
      body: '<h1>Synthetic private upstream detail</h1>',
    }),
  );
  await page.goto(origin);
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'The server response could not be read.',
  );
  await expect(page.locator('body')).not.toContainText('private upstream detail');
  await expect(page.getByText('No entries today')).toHaveCount(0);
  await page.unroute('**/api/profile');
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await page.getByText('No dose times saved for today.').waitFor();
  const reads = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/') && request.method() === 'GET') reads.push(pathname);
  });
  await page.getByRole('button', { name: 'Log water', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '350 ml', exact: true }).click();
  await dialog.getByRole('button', { name: 'Save entry', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.fluid-value strong')).toHaveText('350');
  assert.deepEqual(reads, ['/api/fluids']);
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'Ask Bean' }).click();
  await page.getByRole('textbox', { name: 'Message your companion' }).waitFor();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await nav.getByRole('link', { name: 'Records' }).click();
  await page.getByRole('tab', { name: 'Documents' }).click();
  await page.getByText('Add document', { exact: true }).click();
  const file = page.getByLabel('Choose medical document');
  const synthetic = page.getByRole('checkbox', {
    name: 'This document contains synthetic data.',
  });
  await file.setInputFiles('apps/api/tests/fixtures/reports/scan.png');
  await synthetic.check();
  await file.setInputFiles('apps/api/tests/fixtures/reports/photo.jpg');
  await expect(synthetic).not.toBeChecked();
  await expect(
    page.getByRole('button', { name: 'Upload document', exact: true }),
  ).toBeDisabled();
  assert.deepEqual(errors, []);
  console.log(
    'Startup retry, scoped history reload, blocked storage, and per-file classification passed.',
  );
} finally {
  await browser.close();
}
