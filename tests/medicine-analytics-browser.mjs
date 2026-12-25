import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const origin = process.env.BEAN_WEB_URL;
if (!origin) throw Error('Use the disposable local browser harness.');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
const page = await browser.newPage({
  viewport: { width: 390, height: 1126 },
  timezoneId: 'UTC',
  extraHTTPHeaders: { 'X-Synthetic-User': crypto.randomUUID() },
});
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  await page.goto(origin);
  assert.equal(
    (
      await page.request.patch(origin + '/api/profile', { data: { timezone: 'UTC' } })
    ).status(),
    200,
  );
  const blank = Object.fromEntries(
    [
      'documentedAction',
      'brandName',
      'genericName',
      'strength',
      'strengthUnit',
      'dosageAmount',
      'dosageUnit',
      'route',
      'frequency',
      'timing',
      'foodInstructions',
      'duration',
      'startDate',
      'endDate',
      'asNeededInstructions',
      'taperingInstructions',
      'originalInstructions',
      'sourcePage',
      'sourceExcerpt',
    ].map((key) => [key, null]),
  );
  const ids = [];
  for (const name of ['Synthetic morning medicine', 'Synthetic evening medicine']) {
    const response = await page.request.post(origin + '/api/medications', {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      data: { ...blank, originalMedicationName: name, status: 'active' },
    });
    assert.equal(response.status(), 201);
    ids.push((await response.json()).data.id);
  }
  const today = new Date().toISOString().slice(0, 10);
  const older = new Date(Date.parse(today + 'T12:00:00Z') - 10 * 86400000).toISOString();
  for (let index = 0; index < 102; index++) {
    const response = await page.request.post(origin + '/api/medication-logs', {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      data: {
        medicationId: index === 100 ? ids[1] : ids[0],
        status: index < 100 ? 'taken' : index === 100 ? 'missed' : 'skipped',
        occurredAt: index < 100 ? older : today + 'T12:00:00Z',
        scheduledFor: null,
        notes: '',
        sideEffects: '',
      },
    });
    assert.equal(response.status(), 201);
  }
  const requests = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/medication-logs')) requests.push(request.url());
  });
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('button', { name: 'Medicines', exact: true }).click();
  await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
  const percent = page.getByTestId('medicine-dose-percent');
  await page.getByText('taken (100 of 102 recorded doses)', { exact: true }).waitFor();
  assert.equal(await percent.innerText(), '98%');
  assert.ok(
    requests.some((url) => url.includes('page=2')),
    'All pages must contribute to the percentage',
  );
  assert.equal(await page.locator('.ma-day[data-state="unknown"]').count(), 28);
  assert.equal(await page.locator('.ma-day[data-state="warning"]').count(), 1);
  await page.getByText('0 taken, 1 missed, 1 skipped', { exact: false }).waitFor();
  const morning = page
    .locator('.ma-medicine-row')
    .filter({ hasText: 'Synthetic morning medicine' });
  await morning.click();
  assert.equal(await percent.innerText(), '99%');
  await page.getByRole('button', { name: 'Show all', exact: true }).click();
  const ranges = page.getByRole('group', { name: 'Analytics timeframe' });
  await ranges.getByRole('button', { name: '7 days', exact: true }).click();
  await page.getByText('taken (0 of 2 recorded doses)', { exact: true }).waitFor();
  assert.equal(await percent.innerText(), '0%');
  assert.equal(await page.locator('.ma-day').count(), 7);
  await ranges.getByRole('button', { name: '90 days', exact: true }).click();
  await page.getByText('taken (100 of 102 recorded doses)', { exact: true }).waitFor();
  assert.equal(await page.locator('.ma-day').count(), 90);
  await ranges.getByRole('button', { name: 'Custom', exact: true }).click();
  await page.getByLabel('Analytics from date').fill(today);
  await page.getByText('taken (0 of 2 recorded doses)', { exact: true }).waitFor();
  await page.getByLabel('Analytics from date').fill('');
  await page.getByRole('alert').filter({ hasText: 'Choose a date range' }).waitFor();
  const fail = (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: { message: 'Synthetic analytics failure' } }),
    });
  await page.route('**/api/medication-logs?**', fail);
  await ranges.getByRole('button', { name: '30 days', exact: true }).click();
  await page.getByText('Synthetic analytics failure', { exact: true }).waitFor();
  await page.unroute('**/api/medication-logs?**', fail);
  await page.getByRole('button', { name: 'Retry analytics', exact: true }).click();
  await page.getByText('taken (100 of 102 recorded doses)', { exact: true }).waitFor();
  await page.screenshot({
    path: '/tmp/bean-stitch-review/medicine-analytics-populated.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await page.getByRole('button', { name: 'Ask Bean about this', exact: true }).click();
  await page.getByRole('textbox', { name: 'Message your companion' }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Medicine analytics passed: 102 real logs across pages, calendar unknown/missed states, medicine filters, 7/30/90/custom ranges, validation, retry, chat navigation and 320px layout.',
  );
} finally {
  await browser.close();
}
