import { choosePicker } from './search-picker-browser.mjs';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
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
async function records(view) {
  await page.locator('nav').getByRole('link', { name: 'Records', exact: true }).click();
  if (view === 'Medications') {
    await page
      .locator('nav')
      .getByRole('link', { name: 'Medicines', exact: true })
      .click();
    await page.getByRole('heading', { name: 'Medicines', exact: true }).waitFor();
    return;
  }
  await page.getByRole('tab', { name: 'Documents' }).click();
  await page.getByRole('searchbox', { name: 'Search documents' }).waitFor();
  if (view === 'Documents') return;
  await page.getByText('More records', { exact: true }).click();
  await page
    .locator('details')
    .filter({ hasText: 'More records' })
    .getByRole('button', { name: view, exact: true })
    .click();
  await page
    .getByRole('heading', {
      name: view === 'Timeline' ? 'Health history' : view,
      exact: true,
    })
    .waitFor();
}
try {
  await page.goto(origin);
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await records('Documents');
  await expect(
    page.getByRole('tablist', { name: 'Record view' }).getByRole('tab'),
  ).toHaveText(['Analytics', 'History', 'Documents']);
  await page.getByText('Add document', { exact: true }).click();
  await page
    .getByLabel('Choose medical document')
    .setInputFiles('apps/api/tests/fixtures/medical/printed-prescription.pdf');
  await page
    .getByRole('checkbox', { name: 'This document contains synthetic data.' })
    .check();
  await page.getByRole('button', { name: 'Upload document', exact: true }).click();
  await page
    .getByRole('heading', { name: 'printed-prescription.pdf', exact: true })
    .waitFor();
  await page.getByRole('button', { name: 'View original document', exact: true }).click();
  await page.getByTitle('Original medical document').waitFor();
  await page.getByRole('button', { name: 'Close original', exact: true }).click();
  assert.equal(
    await page.getByRole('button', { name: 'Read document', exact: true }).isDisabled(),
    true,
  );
  await page
    .getByRole('checkbox', { name: 'Allow Gemini to read this document.', exact: true })
    .check();
  await page.getByRole('button', { name: 'Read document', exact: true }).click();
  await page.getByRole('heading', { name: 'Review prescription', exact: true }).waitFor();
  await page.screenshot({ path: '/tmp/bean-simple-prescription.png', fullPage: true });
  const first = page.getByTestId('prescription-item').first();
  await first.getByRole('button', { name: 'Looks right', exact: true }).click();
  await first.getByText('Ready to add', { exact: true }).waitFor();
  await page.getByText('Tests & follow-up', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Creatinine', exact: true }).check();
  await page
    .getByRole('checkbox', {
      name: 'Create the recorded follow-up appointment',
      exact: true,
    })
    .check();
  await page
    .getByRole('checkbox', { name: /I checked the original and any flagged details/ })
    .check();
  await page.getByRole('button', { name: 'Save reviewed records', exact: true }).click();
  await page
    .getByText('Prescription saved. You can find your medicines in Medications.', {
      exact: true,
    })
    .waitFor();
  await page.screenshot({
    path: '/tmp/bean-v12-prescription-review.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Back to records', exact: true }).click();
  await page.locator('nav').getByRole('link', { name: 'Medicines', exact: true }).click();
  const medication = page.getByTestId('medication-card');
  await medication
    .getByRole('heading', { name: 'ExampleMed A 5 mg', exact: true })
    .waitFor();
  assert.equal(await medication.count(), 1);
  await page.screenshot({ path: '/tmp/bean-simple-medications.png', fullPage: true });
  await medication.getByText('More options', { exact: true }).click();
  await medication.getByText('Set dose times', { exact: true }).click();
  await medication.getByLabel('Dose time', { exact: true }).fill('08:30');
  await medication.getByRole('checkbox', { name: 'Sun', exact: true }).uncheck();
  await medication
    .getByRole('checkbox', { name: /I verified the times against my prescribed/ })
    .check();
  await medication
    .getByRole('button', { name: 'Save verified schedule', exact: true })
    .click();
  await medication.getByText('Verified schedule saved.', { exact: true }).waitFor();
  const scheduleResponse = await page.request.get(
    origin + '/api/medication-schedules?date=2026-12-21',
  );
  const scheduleBody = await scheduleResponse.json();
  assert.deepEqual(scheduleBody.data[0].data.times, ['08:30']);
  assert.deepEqual(scheduleBody.data[0].data.daysOfWeek, [1, 2, 3, 4, 5, 6]);
  await medication.getByText('Log a dose', { exact: true }).click();
  await medication.getByText('Notes or side effects (optional)', { exact: true }).click();
  await medication
    .getByLabel('Patient-reported side effects', { exact: true })
    .fill('Synthetic patient report: mild nausea');
  await medication.getByRole('button', { name: 'Save dose log', exact: true }).click();
  await medication.getByText('Dose log saved.', { exact: true }).waitFor();
  await expect(
    medication.getByLabel('Patient-reported side effects', { exact: true }),
  ).toHaveValue('');
  const doseLogs = await (await page.request.get(origin + '/api/medication-logs')).json();
  assert.equal(
    doseLogs.data[0].data.sideEffects,
    'Synthetic patient report: mild nausea',
  );
  await medication.getByText('Update medication status', { exact: true }).click();
  await choosePicker(
    medication.getByRole('button', { name: 'Confirmed status', exact: true }),
    'ended',
  );
  await medication
    .getByLabel('Documented reason', { exact: true })
    .fill('Synthetic explicit treatment end');
  await medication
    .getByRole('checkbox', { name: /I explicitly confirm this change/ })
    .check();
  await medication
    .getByRole('button', { name: 'Confirm status change', exact: true })
    .click();
  await page.getByText('No current medicines yet', { exact: true }).waitFor();
  await page.getByRole('tab', { name: 'History' }).click();
  await choosePicker(
    page.getByRole('button', { name: 'Medication view', exact: true }),
    '',
  );
  await page.getByTestId('medication-card').getByText('ended', { exact: true }).waitFor();
  await records('Tests & visits');
  await page.getByRole('heading', { name: 'Creatinine', exact: true }).waitFor();
  await choosePicker(
    page.getByRole('button', { name: 'View', exact: true }),
    'appointments',
  );
  await page
    .getByRole('heading', { name: 'Follow-up with Dr Synthetic', exact: true })
    .waitFor();
  await page.getByText('Update this record', { exact: true }).click();
  await choosePicker(
    page.getByRole('button', { name: 'State', exact: true }),
    'completed',
  );
  await page.getByRole('button', { name: 'Save tracking state', exact: true }).click();
  await page
    .locator('.bean-medical-badge')
    .filter({ hasText: /^Completed$/ })
    .waitFor();
  await records('Timeline');
  await page.getByText('Filter history', { exact: true }).click();
  await choosePicker(
    page.getByRole('button', { name: 'Event type', exact: true }),
    'prescription',
  );
  await page.getByRole('heading', { name: 'Prescription', exact: true }).waitFor();
  await page.getByText('Event: 2026-12-18', { exact: true }).waitFor();
  await page.setViewportSize({ width: 320, height: 740 });
  for (const name of [
    'Documents',
    'Prescriptions',
    'Medications',
    'Tests & visits',
    'Timeline',
  ]) {
    await records(name);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
      name + ' overflow',
    );
  }
  await page.setViewportSize({ width: 430, height: 932 });
  await page.locator('nav').getByRole('link', { name: 'Medicines', exact: true }).click();
  await page.screenshot({ path: '/tmp/bean-v12-medications.png', fullPage: true });
  await page.reload();
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await records('Prescriptions');
  await page.getByRole('button', { name: /Dr Synthetic.*2026-12-18/ }).click();
  await page
    .getByText('Prescription saved. You can find your medicines in Medications.', {
      exact: true,
    })
    .waitFor();
  await page.getByText('Tests & follow-up', { exact: true }).click();
  assert.equal(
    await page.getByRole('checkbox', { name: 'Creatinine', exact: true }).isChecked(),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    'V1.2 browser checks passed: private upload/preview, consent, classification, prescription review and confirmation, medication import, adherence, explicit reconciliation, tests/follow-up tracking, timeline event dates, reload, and 320px/430px layout.',
  );
} catch (error) {
  console.error(await page.locator('main').innerText());
  throw error;
} finally {
  await browser.close();
}
