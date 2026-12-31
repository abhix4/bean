import { choosePicker } from './search-picker-browser.mjs';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const origin = process.env.BEAN_WEB_URL || 'http://localhost:5177';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
const page = await browser.newPage({
  viewport: { width: 430, height: 932 },
  extraHTTPHeaders: { 'X-Synthetic-User': crypto.randomUUID() },
});
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const records = async (path) =>
  (await (await page.request.get(origin + '/api/' + path)).json()).data;
try {
  await page.goto(origin);
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await page.locator('nav').getByRole('link', { name: 'Ask Bean', exact: true }).click();
  await page.getByRole('checkbox').check();
  await page
    .getByRole('textbox', { name: 'Message your companion' })
    .fill('please add a medicine cardace 5mg to take at 10am everyday');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  const card = page.getByTestId('medication-entry-card');
  await card.getByText('Review your medicine', { exact: true }).waitFor();
  assert.equal(
    await card.getByLabel('Medicine name', { exact: true }).inputValue(),
    'Cardace',
  );
  assert.equal(await card.getByLabel('Strength', { exact: true }).inputValue(), '5');
  assert.equal(
    await card.getByLabel('Strength unit', { exact: true }).inputValue(),
    'mg',
  );
  assert.equal(
    await card.getByLabel('Daily dose time', { exact: true }).inputValue(),
    '10:00',
  );
  assert.equal(
    await card.getByLabel('Amount per dose', { exact: true }).inputValue(),
    '',
  );
  assert.equal(await card.getByLabel('Dose unit', { exact: true }).inputValue(), '');
  assert.equal((await records('medications')).length, 0);
  await card
    .getByRole('checkbox', {
      name: 'I checked these details against my medication instructions.',
      exact: true,
    })
    .check();
  await card.getByRole('button', { name: 'Save medicine and time', exact: true }).click();
  assert.equal((await records('medications')).length, 0);
  assert.equal(
    await card
      .getByLabel('Amount per dose', { exact: true })
      .evaluate((element) => element.validity.valueMissing),
    true,
  );
  await card.getByLabel('Amount per dose', { exact: true }).fill('1');
  await card.getByLabel('Dose unit', { exact: true }).fill('tablet');
  await card
    .getByRole('checkbox', {
      name: 'I checked these details against my medication instructions.',
      exact: true,
    })
    .check();
  await card.getByRole('button', { name: 'Save medicine and time', exact: true }).click();
  await card.getByText('Medicine saved', { exact: true }).waitFor();
  const medications = await records('medications');
  assert.equal(medications.length, 1);
  assert.equal(medications[0].data.originalMedicationName, 'Cardace');
  assert.equal(medications[0].data.dosageAmount, '1');
  assert.equal(medications[0].data.genericName, null);
  const schedules = await records('medication-schedules?date=2026-12-20');
  assert.equal(schedules.length, 1);
  assert.deepEqual(schedules[0].data.times, ['10:00']);
  assert.deepEqual(schedules[0].data.daysOfWeek, [0, 1, 2, 3, 4, 5, 6]);
  await page.reload();
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  assert.equal(new URL(page.url()).pathname, '/ask-bean');
  await page
    .getByTestId('medication-entry-card')
    .getByText('Medicine saved', { exact: true })
    .waitFor();
  assert.equal((await records('medications')).length, 1);
  assert.equal((await records('medication-schedules?date=2026-12-20')).length, 1);
  await page.getByRole('button', { name: 'Back to Home', exact: true }).click();
  await page.locator('nav').getByRole('link', { name: 'Medicines', exact: true }).click();
  const medicine = page.getByTestId('medication-card').filter({ hasText: 'Cardace' });
  await medicine.getByRole('heading', { name: 'Cardace 5 mg', exact: true }).waitFor();
  await page.getByText('Schedule settings', { exact: true }).click();
  await page.getByLabel('Schedule date', { exact: true }).fill('2026-12-20');
  await medicine.locator('.exact-medicine-meta').filter({ hasText: /10:00/ }).waitFor();
  await medicine.getByText('More options', { exact: true }).click();
  await medicine.getByText('Log a dose', { exact: true }).click();
  await medicine.getByRole('button', { name: 'Save dose log', exact: true }).click();
  await medicine.getByText('Dose log saved.', { exact: true }).waitFor();
  assert.equal((await records('medication-logs')).length, 1);
  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await choosePicker(
    page.getByRole('button', { name: 'Medication view', exact: true }),
    'ended',
  );
  await page.getByRole('heading', { name: 'No medicines in this view' }).waitFor();
  await page.getByRole('tab', { name: 'Today', exact: true }).click();
  await medicine.waitFor();
  await page.getByRole('button', { name: 'Add medicine', exact: true }).click();
  await page
    .getByLabel('Medication name', { exact: true })
    .fill('Synthetic ExampleMed B');
  await page.getByRole('button', { name: 'Add medication', exact: true }).click();
  await page
    .getByTestId('medication-card')
    .getByRole('heading', { name: 'Synthetic ExampleMed B', exact: true })
    .waitFor();
  assert.equal((await records('medications')).length, 2);
  assert.equal(await page.locator('#bean-add-medicine').count(), 0);
  await page.screenshot({ path: '/tmp/bean-medicines-revamp.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await page.screenshot({ path: '/tmp/bean-medicines-revamp-320.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log(
    'Medication chat checks passed: exact request creates an unsaved card, missing dose is not inferred, explicit confirmation saves medicine and time, reload is idempotent, 320px layout.',
  );
} catch (error) {
  console.error(await page.locator('main').innerText());
  throw error;
} finally {
  await browser.close();
}
