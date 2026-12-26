import { choosePicker } from './search-picker-browser.mjs';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
const page = await browser.newPage({
  viewport: { width: 430, height: 932 },
  extraHTTPHeaders: { 'X-Synthetic-User': crypto.randomUUID() },
});
const origin = process.env.BEAN_WEB_URL;
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00Z'));
  await page.goto(origin);
  for (const [kind, entry] of [
    ['fluids', { amountMl: 200, fluidType: 'Water', measuredAt: '2026-12-20T08:00:00Z' }],
    ['fluids', { amountMl: 300, fluidType: 'Water', measuredAt: '2026-12-20T12:00:00Z' }],
    ['fluids', { amountMl: 100, fluidType: 'Water', measuredAt: '2026-12-21T08:00:00Z' }],
    ['fluids', { amountMl: 401, fluidType: 'Water', measuredAt: '2026-12-10T08:00:00Z' }],
    ['fluids', { amountMl: 402, fluidType: 'Water', measuredAt: '2026-10-10T08:00:00Z' }],
    [
      'blood-pressure',
      { systolic: 120, diastolic: 80, measuredAt: '2026-12-20T08:00:00Z' },
    ],
    [
      'labs',
      {
        marker: 'Creatinine',
        value: 1.1,
        unit: 'mg/dL',
        measuredAt: '2026-12-20T08:00:00Z',
      },
    ],
    [
      'labs',
      {
        marker: 'Creatinine',
        value: 1.4,
        unit: 'mg/dL',
        measuredAt: '2026-12-20T12:00:00Z',
      },
    ],
    [
      'labs',
      {
        marker: 'Creatinine',
        value: 1.2,
        unit: 'mg/dL',
        measuredAt: '2026-12-21T08:00:00Z',
      },
    ],
    [
      'labs',
      {
        marker: 'Creatinine',
        value: 100,
        unit: 'umol/L',
        measuredAt: '2026-12-21T10:00:00Z',
      },
    ],
  ]) {
    const response = await page.request.post(origin + '/api/' + kind, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      data: entry,
    });
    assert.equal(response.status(), 201);
  }
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await page.locator('nav').getByRole('link', { name: 'Records', exact: true }).click();
  const period = page.getByRole('button', {
    name: 'Filter records by period',
    exact: true,
  });
  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await expect(period).toHaveText('7 days');
  await expect(page.getByText('401 ml', { exact: true })).toBeHidden();
  await choosePicker(period, 'Month');
  await expect(page.getByText('401 ml', { exact: true })).toBeVisible();
  await expect(page.getByText('402 ml', { exact: true })).toBeHidden();
  await choosePicker(period, 'Week');
  await expect(page.getByText('401 ml', { exact: true })).toBeHidden();
  await choosePicker(period, 'Quarter');
  await expect(page.getByText('402 ml', { exact: true })).toBeVisible();
  await choosePicker(period, 'Custom');
  await page.getByLabel('Start date', { exact: true }).fill('2026-12-20');
  await page.getByLabel('End date', { exact: true }).fill('2026-12-19');
  await expect(
    page.getByText('The end date must be on or after the start date.'),
  ).toBeVisible();
  await page.getByLabel('End date', { exact: true }).fill('2026-12-21');
  await expect(page.getByText('100 ml', { exact: true })).toBeVisible();
  await expect(page.getByText('401 ml', { exact: true })).toBeHidden();
  await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
  await page.getByText(/Daily recorded total/).waitFor();
  await expect(page.locator('.recharts-bar-rectangle')).toHaveCount(2);
  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await page.getByRole('button', { name: 'Creatinine', exact: true }).click();
  await choosePicker(
    page.getByRole('button', { name: 'Chart unit', exact: true }),
    'mg/dL',
  );
  await page.getByText(/Latest reading each day/).waitFor();
  await expect(page.locator('.recharts-area-dot')).toHaveCount(2);
  await choosePicker(
    page.getByRole('button', { name: 'Chart unit', exact: true }),
    'umol/L',
  );
  await expect(page.locator('.recharts-area-dot')).toHaveCount(1);
  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Chart unit' })).toBeHidden();
  await expect(page.locator('.record-entry')).toHaveCount(4);
  await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
  await page.getByRole('button', { name: 'BP', exact: true }).click();
  await expect(page.getByText('120/80', { exact: true })).toBeVisible();
  await expect(page.getByText('Systolic', { exact: true })).toBeVisible();
  await expect(page.getByText('Diastolic', { exact: true })).toBeVisible();
  await expect(page.locator('.recharts-line-dot')).toHaveCount(2);
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    'Daily graph browser checks passed: one point per day, preserved unit groups, single-day graph, 320px layout.',
  );
} finally {
  await browser.close();
}
