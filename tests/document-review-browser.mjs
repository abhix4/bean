import { choosePicker } from './search-picker-browser.mjs';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const origin = process.env.BEAN_WEB_URL;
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
async function upload(file, type) {
  if (await page.getByRole('button', { name: 'All reports', exact: true }).isVisible())
    await page.getByRole('button', { name: 'All reports', exact: true }).click();
  if (
    await page.getByRole('button', { name: 'Back to records', exact: true }).isVisible()
  )
    await page.getByRole('button', { name: 'Back to records', exact: true }).click();
  await page.locator('nav').getByRole('link', { name: 'Records', exact: true }).click();
  await page.locator('.exact-record-links').evaluate((element) => {
    element.open = true;
  });
  await page.getByRole('button', { name: 'Documents', exact: true }).click();
  await page.getByText('Add document', { exact: true }).click();
  await page.getByLabel('Choose medical document').setInputFiles(file);
  await page.getByText('Document options', { exact: true }).click();
  await choosePicker(
    page.getByRole('button', { name: 'Document type', exact: true }),
    type,
  );
  await page
    .getByRole('checkbox', { name: 'This document contains synthetic data.' })
    .check();
  await page.getByRole('button', { name: 'Upload document', exact: true }).click();
  await page
    .getByRole('checkbox', { name: 'Allow Gemini to read this document.', exact: true })
    .check();
  await page.getByRole('button', { name: 'Read document', exact: true }).click();
}
async function noOverflow() {
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await page.setViewportSize({ width: 430, height: 932 });
}
try {
  await page.goto(origin);
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await upload('apps/api/tests/fixtures/reports/scan.png', 'laboratory_report');
  const lab = page.getByTestId('extraction-item');
  await lab.waitFor();
  await page.getByRole('region', { name: 'Review progress' }).waitFor();
  await page.getByRole('button', { name: 'View original', exact: true }).click();
  await page.getByRole('dialog', { name: 'Original medical report' }).waitFor();
  await noOverflow();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0);
  await lab.getByText('Edit result', { exact: true }).click();
  await lab.getByLabel('Exact numeric value').fill('1.5');
  await lab.getByRole('button', { name: 'Save & approve', exact: true }).click();
  await lab.getByRole('button', { name: 'Approved', exact: true }).waitFor();
  assert.equal(
    await lab.getByRole('checkbox', { name: 'Include', exact: true }).isChecked(),
    true,
  );
  await lab.getByText('1 detail to check', { exact: true }).click();
  const save = page.getByRole('button', { name: 'Save 1 result', exact: true });
  assert.equal(await save.isDisabled(), true);
  await page.locator('.stitch-review-sheet').evaluate((element) => {
    element.scrollTop = 0;
  });
  await page.screenshot({ path: '/tmp/bean-lab-review-redesign.png', fullPage: true });
  await noOverflow();
  await page.getByRole('checkbox', { name: /I compared selected measurements/ }).check();
  await save.click();
  await lab.getByText('Saved to Records', { exact: true }).waitFor();
  const labs = await (await page.request.get(origin + '/api/labs')).json();
  assert.equal(labs.data.length, 1);
  assert.equal(labs.data[0].value, 1.5);
  await upload(
    'apps/api/tests/fixtures/medical/printed-prescription.pdf',
    'prescription',
  );
  await page.getByRole('heading', { name: 'Review prescription', exact: true }).waitFor();
  const medicine = page.getByTestId('prescription-item').first();
  await medicine.getByRole('button', { name: 'Looks right', exact: true }).click();
  await medicine.getByRole('button', { name: 'Approved', exact: true }).waitFor();
  await page.getByRole('button', { name: 'View original document', exact: true }).click();
  await page.getByRole('dialog', { name: 'Original medical document' }).waitFor();
  await page.getByRole('button', { name: 'Close original', exact: true }).click();
  await noOverflow();
  await page.screenshot({
    path: '/tmp/bean-prescription-review-redesign.png',
    fullPage: true,
  });
  const saveRx = page.getByRole('button', { name: 'Save reviewed records', exact: true });
  assert.equal(await saveRx.isDisabled(), true);
  await page.getByRole('checkbox', { name: /I checked the original/ }).check();
  await saveRx.click();
  await page
    .getByText('Prescription saved. You can find your medicines in Medications.', {
      exact: true,
    })
    .waitFor();
  await page.getByRole('button', { name: 'Back to records', exact: true }).click();
  await page.locator('.exact-record-links').evaluate((element) => {
    element.open = true;
  });
  await page
    .getByRole('group', { name: 'Record sections' })
    .getByRole('button', { name: 'Documents', exact: true })
    .click();
  await page
    .getByRole('button')
    .filter({ hasText: 'printed-prescription.pdf' })
    .first()
    .waitFor();
  await page
    .getByRole('searchbox', { name: 'Search documents' })
    .fill('printed-prescription');
  await page
    .getByRole('group', { name: 'Document filters' })
    .getByRole('button', { name: 'Prescriptions', exact: true })
    .click();
  assert.equal(await page.locator('.bean-medical-list-card').count(), 1);
  await page.screenshot({ path: '/tmp/bean-documents-populated.png', fullPage: true });
  await page.getByRole('searchbox', { name: 'Search documents' }).fill('not-found');
  await page
    .getByText('No documents match this filter on this page.', { exact: true })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Review browser checks passed: lab edit-and-approve, automatic selection, explicit final approval, saved values, prescription approval, source preview with Escape, 320px/430px layouts, no runtime errors.',
  );
} catch (error) {
  await page.screenshot({ path: '/tmp/bean-review-failure.png', fullPage: true });
  console.error((await page.locator('body').innerText()).slice(-2500));
  throw error;
} finally {
  await browser.close();
}
