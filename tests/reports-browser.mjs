import { choosePicker } from './search-picker-browser.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
// Only run against apps/api/tests/browser-worker.ts and its disposable D1/R2.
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
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto(origin);
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  const records = async () => {
    await page.locator('nav').getByRole('link', { name: 'Records', exact: true }).click();
    await page.getByRole('tab', { name: 'Documents' }).click();
    await page.getByText('More records', { exact: true }).click();
    await page.getByRole('button', { name: 'Reports', exact: true }).click();
  };
  await records();
  // Older measurements must be discoverable regardless of the inherited Week filter.
  const oldLab = await page.request.post(origin + '/api/labs', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: {
      marker: 'Creatinine',
      value: 1.2,
      unit: 'mg/dL',
      measuredAt: '2020-01-02T00:00:00Z',
      notes: 'Synthetic historical regression',
    },
  });
  assert.equal(oldLab.status(), 201);
  const oldId = (await oldLab.json()).data.id;
  const otherLab = await page.request.post(origin + '/api/labs', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: {
      marker: 'Cystatin C',
      value: 1.1,
      unit: 'mg/L',
      measuredAt: '2020-01-03T00:00:00Z',
      notes: 'Synthetic biomarker filter regression',
    },
  });
  assert.equal(otherLab.status(), 201);
  const otherId = (await otherLab.json()).data.id;
  await page.reload();
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await page.locator('nav').getByRole('link', { name: 'Records', exact: true }).click();
  const period = page.getByRole('button', { name: 'Filter records by period' });
  await page.getByRole('tab', { name: 'History' }).click();
  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await expect(period).toHaveText('7 days');
  await choosePicker(period, 'Custom');
  await page.getByLabel('Start date').fill('2026-01-01');
  await page.getByLabel('End date').fill('2026-01-01');
  await page.getByRole('button', { name: 'Show all dates', exact: true }).click();
  await page.locator('#lab-record-' + oldId).waitFor();
  const biomarker = (name) =>
    page.locator('.exact-parameters').getByRole('button', { name, exact: true });
  await expect(biomarker('All')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#lab-record-' + otherId).waitFor();
  await biomarker('Creatinine').click();
  await page.locator('#lab-record-' + oldId).waitFor();
  assert.equal(await page.locator('#lab-record-' + otherId).count(), 0);
  await biomarker('Cystatin C').click();
  await page.locator('#lab-record-' + otherId).waitFor();
  assert.equal(await page.locator('#lab-record-' + oldId).count(), 0);
  await biomarker('Potassium').click();
  await page.getByText('No matching entries', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Show all biomarkers', exact: true }).click();
  await page.locator('#lab-record-' + oldId).waitFor();
  await page.locator('#lab-record-' + otherId).waitFor();
  await biomarker('Creatinine').click();
  await page.getByLabel('Start date').fill('2020-01-03');
  await page.getByText('No matching entries', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Show all dates', exact: true }).click();
  await expect(biomarker('Creatinine')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#lab-record-' + oldId).waitFor();
  await choosePicker(period, 'Week');
  await page.getByRole('button', { name: 'Show all dates', exact: true }).click();
  await page.locator('#lab-record-' + oldId).waitFor();
  await page.request.delete(origin + '/api/labs/' + oldId);
  await page.request.delete(origin + '/api/labs/' + otherId);
  await page.reload();
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  async function upload(file) {
    await page
      .getByLabel('Choose medical report')
      .setInputFiles('apps/api/tests/fixtures/reports/' + file);
    await page.getByRole('checkbox', { name: /This is a synthetic report/ }).check();
    await page.getByRole('button', { name: 'Upload privately' }).click();
    await page.getByRole('heading', { name: file, exact: true }).waitFor();
  }
  async function extract() {
    assert.equal(
      await page
        .getByRole('button', { name: 'Extract measurements', exact: true })
        .isDisabled(),
      true,
    );
    await page.getByRole('checkbox', { name: /I consent to sending/ }).check();
    await page.getByRole('button', { name: 'Extract measurements', exact: true }).click();
    await page.getByTestId('extraction-item').waitFor();
  }
  async function save() {
    const item = page.getByTestId('extraction-item');
    await item.getByRole('button', { name: 'Approve result', exact: true }).click();
    await item.getByRole('button', { name: 'Approved', exact: true }).waitFor();
    assert.equal(
      await item.getByRole('checkbox', { name: 'Include', exact: true }).isChecked(),
      true,
    );
    await page
      .getByRole('checkbox', { name: /I compared selected measurements/ })
      .check();
    await page.getByRole('button', { name: 'Save 1 result', exact: true }).click();
    await item.getByText('Saved to Records', { exact: true }).waitFor();
  }
  // Manual custom markers must be editable and available in the history selector.
  await page.getByRole('tab', { name: 'History' }).click();
  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await page.getByRole('button', { name: 'Add entry', exact: true }).click();
  const entry = page.getByRole('dialog');
  await entry.getByLabel('Lab marker', { exact: true }).fill('Cystatin C');
  await entry.getByLabel('Value', { exact: true }).fill('1.1');
  await entry.getByLabel('Original unit', { exact: true }).fill('mg/L');
  await entry.getByRole('button', { name: 'Save entry', exact: true }).click();
  await page.getByText('1.1 mg/L', { exact: true }).waitFor();
  await biomarker('Cystatin C').click();
  await expect(biomarker('Cystatin C')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Edit entry' }).click();
  await page.getByRole('dialog').getByLabel('Value', { exact: true }).fill('1.2');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save changes', exact: true })
    .click();
  await page.getByText('1.2 mg/L', { exact: true }).waitFor();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete entry' }).click();
  await page.getByText('1.2 mg/L', { exact: true }).waitFor({ state: 'hidden' });
  await records();
  // These requests execute the real parser in workerd, not Node's runtime.
  for (const [file, code] of [
    ['empty-password.pdf', 201],
    ['restricted.pdf', 403],
  ]) {
    const response = await page.request.post(origin + '/api/reports', {
      multipart: {
        dataClass: 'synthetic',
        file: {
          name: file,
          mimeType: 'application/pdf',
          buffer: readFileSync('apps/api/tests/fixtures/reports/' + file),
        },
      },
    });
    assert.equal(response.status(), code);
    const body = await response.json();
    if (code === 201) await page.request.delete(origin + '/api/reports/' + body.data.id);
    else assert.equal(body.error.code, 'PDF_EXTRACTION_RESTRICTED');
  }
  await page
    .getByLabel('Choose medical report')
    .setInputFiles('apps/api/tests/fixtures/reports/user-password.pdf');
  await page.getByRole('checkbox', { name: /This is a synthetic report/ }).check();
  await page.getByRole('button', { name: 'Upload privately' }).click();
  await page.getByLabel('PDF opening password').fill('incorrect');
  await page.getByRole('button', { name: 'Upload privately' }).click();
  await page
    .getByText('The PDF password is incorrect. Please try again.', { exact: false })
    .waitFor();
  assert.equal(await page.getByLabel('PDF opening password').inputValue(), '');
  await page.getByLabel('PDF opening password').fill('synthetic-user');
  await page.getByRole('button', { name: 'Upload privately' }).click();
  await page.getByRole('heading', { name: 'user-password.pdf', exact: true }).waitFor();
  await page.getByRole('checkbox', { name: /I consent to sending/ }).check();
  await page.getByRole('button', { name: 'Extract measurements', exact: true }).click();
  await page.getByLabel('PDF opening password').fill('synthetic-user');
  await page.getByRole('button', { name: 'Retry extraction', exact: true }).click();
  await page.getByTestId('extraction-item').waitFor();
  assert.equal(await page.getByLabel('PDF opening password').inputValue(), '');
  await page.getByText('Manage report', { exact: true }).click();
  await page.getByRole('button', { name: 'Delete report', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Confirm', exact: true })
    .click();
  await page.getByRole('heading', { name: 'Your reports' }).waitFor();
  await upload('scan.png');
  await page.getByRole('button', { name: 'View original', exact: true }).click();
  await page.getByAltText('Original medical report').waitFor();
  await page.getByRole('button', { name: 'Close original', exact: true }).click();
  await extract();
  const item = page.getByTestId('extraction-item');
  await item.getByText('Edit result', { exact: true }).click();
  await item.getByLabel('Biomarker', { exact: true }).fill('Uric acid');
  await item.getByLabel('Original unit', { exact: true }).fill('');
  await item.getByText('Source details', { exact: true }).click();
  await item.getByText('Test: Kidney function', { exact: false }).waitFor();
  assert.equal(await item.getByLabel('Specimen', { exact: true }).count(), 0);
  await page.screenshot({ path: '/tmp/bean-review-before-approval.png', fullPage: true });
  await item.getByLabel('Exact numeric value').fill('1.5');
  assert.equal(
    await item.getByRole('button', { name: 'Save & approve', exact: true }).isEnabled(),
    true,
  );
  await item.getByRole('button', { name: 'Save corrections' }).click();
  await item.locator('.bean-review-warning summary').click();
  await item.getByText(/quoted excerpt does not contain/).waitFor();
  assert.ok(
    await item.getByText('Serum Creatinine · 1.4 mg/dL', { exact: true }).count(),
  );
  await save();
  await item.getByText('Confirmed with your corrections', { exact: true }).waitFor();
  assert.ok(await item.getByText('1.5 (no unit) · 2026-12-18', { exact: true }).count());
  await page.screenshot({ path: '/tmp/bean-v11-report-review.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  assert.equal(
    await page.locator('main').evaluate((e) => e.getBoundingClientRect().width),
    960,
  );
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1440);
  await page.setViewportSize({ width: 430, height: 932 });
  await item.getByRole('button', { name: 'View saved laboratory record' }).click();
  await page
    .getByText('Imported from a user-reviewed report', { exact: false })
    .first()
    .waitFor();
  await page.getByRole('button', { name: 'View source report' }).click();
  await page
    .getByTestId('extraction-item')
    .getByText('Saved to Records', { exact: true })
    .waitFor();
  await page.getByText('Manage report', { exact: true }).click();
  await page.getByRole('button', { name: 'Delete report', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Confirm', exact: true })
    .click();
  await page.getByRole('heading', { name: 'Your reports' }).waitFor();
  await upload('photo.jpg');
  await extract();
  await save();
  await page.getByText('Manage report', { exact: true }).click();
  await choosePicker(
    page.getByRole('button', { name: 'When deleting this report' }),
    'delete',
  );
  await page.getByRole('button', { name: 'Delete report', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Confirm', exact: true })
    .click();
  await page.getByRole('heading', { name: 'Your reports' }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await records();
  await page
    .getByText('A clearer place for your lab reports.', { exact: true })
    .waitFor();
  await upload('scanned.pdf');
  await page.getByRole('button', { name: 'All reports' }).click();
  await page.locator('nav').getByRole('link', { name: 'Profile', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Privacy & data' }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Report browser checks passed: upload, authenticated preview, consent, extraction, corrections, source comparison, confirmation, provenance links, both deletion choices, account cleanup, reload, 320px/430px layout.',
  );
} catch (e) {
  await page.screenshot({ path: '/tmp/bean-v11-browser-failure.png', fullPage: true });
  console.error((await page.locator('body').innerText()).slice(-4500));
  throw e;
} finally {
  await browser.close();
}
