import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
const origin = process.env.BEAN_WEB_URL;
if (!origin) throw new Error('Run through the disposable browser fixture harness.');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
const directory = '/tmp/bean-stitch-review';
await mkdir(directory, { recursive: true });
const page = await browser.newPage({
  viewport: { width: 390, height: 884 },
  extraHTTPHeaders: { 'X-Synthetic-User': crypto.randomUUID() },
});
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  await page.goto(origin);
  await page.getByRole('heading', { name: 'Bean', exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(
    await page.getByRole('button', { name: 'Continue with Google' }).isDisabled(),
    true,
  );
  await page.screenshot({ path: directory + '/sign-in.png', fullPage: true });
  const now = new Date().toISOString();
  const profile = await page.request.patch(origin + '/api/profile', {
    data: { name: 'Design demo', prescribedFluidTargetMl: 1000 },
  });
  assert.equal(profile.status(), 200);
  for (const [kind, data] of [
    ['fluids', { amountMl: 250, fluidType: 'Water', measuredAt: now }],
    ['fluids', { amountMl: 250, fluidType: 'Water', measuredAt: now }],
    ['blood-pressure', { systolic: 126, diastolic: 82, measuredAt: now }],
    ['urine', { volumeMl: 280, measuredAt: now }],
    ['labs', { marker: 'Creatinine', value: 1.48, unit: 'mg/dL', measuredAt: now }],
    [
      'logs',
      {
        description: 'Feeling well',
        intensity: null,
        location: null,
        duration: null,
        measuredAt: now,
      },
    ],
  ]) {
    const response = await page.request.post(origin + '/api/' + kind, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      data,
    });
    assert.equal(response.status(), 201, kind);
  }
  const medicine = await page.request.post(origin + '/api/medications', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: {
      ...Object.fromEntries(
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
      ),
      originalMedicationName: 'Synthetic ExampleMed',
      strength: '5',
      strengthUnit: 'mg',
      dosageAmount: '1',
      dosageUnit: 'tablet',
      originalInstructions: 'Synthetic visual fixture only',
      status: 'active',
    },
  });
  assert.equal(medicine.status(), 201);
  const medicineId = (await medicine.json()).data.id;
  const dose = await page.request.post(origin + '/api/medication-logs', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: {
      medicationId: medicineId,
      status: 'taken',
      occurredAt: now,
      scheduledFor: null,
      notes: '',
      sideEffects: '',
    },
  });
  assert.equal(dose.status(), 201);
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await page
    .getByRole('progressbar', { name: 'Fluid intake compared with saved target' })
    .waitFor();
  await page.getByText('Feeling well', { exact: true }).first().waitFor();
  assert.equal(await page.locator('.stitch-fluid-value strong').innerText(), '500');
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '50');
  assert.equal(
    await page
      .locator('.stitch-marker')
      .filter({ hasText: 'Blood pressure' })
      .locator('strong')
      .innerText(),
    '126/82',
  );
  assert.equal(
    await page.evaluate(
      () =>
        document.fonts.check('400 14px Inter') &&
        document.fonts.check('700 32px "Inter Tight"'),
    ),
    true,
  );
  const navigation = page.locator('[aria-label="Main navigation"]');
  assert.equal(
    await navigation.getByRole('button').count(),
    5,
    'Four primary tabs plus Ask Bean',
  );
  for (const [name, file] of [
    ['Home', 'home'],
    ['Records', 'records'],
    ['Medicines', 'medicines'],
    ['Profile', 'profile'],
    ['Ask Bean', 'chat'],
  ]) {
    await navigation.getByRole('button', { name, exact: true }).click();
    if (name === 'Medicines')
      await page
        .getByRole('heading', { name: 'Synthetic ExampleMed 5 mg', exact: true })
        .waitFor();
    if (name === 'Ask Bean')
      await page.getByRole('textbox', { name: 'Message your companion' }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(400);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      name + ' at 390px',
    );
    await page.screenshot({ path: directory + '/' + file + '.png', fullPage: true });
    await page.setViewportSize({ width: 320, height: 740 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      name + ' at 320px',
    );
    await page.setViewportSize({ width: 390, height: 884 });
  }
  await page.getByRole('button', { name: 'Back to Home', exact: true }).click();
  await navigation.getByRole('button', { name: 'Medicines', exact: true }).click();
  await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
  await page.getByRole('heading', { name: 'Last 30 days', exact: true }).waitFor();
  assert.equal(await page.getByTestId('medicine-dose-percent').innerText(), '100%');
  assert.equal(await page.locator('.ma-day').count(), 30);
  await page.getByText('taken (1 of 1 recorded doses)', { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 1126 });
  await page.screenshot({ path: directory + '/medicine-analytics.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 884 });
  const timeframe = page.getByRole('group', { name: 'Analytics timeframe' });
  await timeframe.getByRole('button', { name: '7 days', exact: true }).click();
  await page.getByRole('heading', { name: 'Last 7 days', exact: true }).waitFor();
  assert.equal(await page.locator('.ma-day').count(), 7);
  await timeframe.getByRole('button', { name: '90 days', exact: true }).click();
  await page.getByRole('heading', { name: 'Last 90 days', exact: true }).waitFor();
  assert.equal(await page.locator('.ma-day').count(), 90);
  await page.locator('.ma-medicine-row').first().click();
  await page.getByRole('button', { name: 'Show all', exact: true }).click();
  await timeframe.getByRole('button', { name: 'Custom', exact: true }).click();
  await page.getByLabel('Analytics from date').waitFor();
  assert.equal(await page.getByTestId('medicine-dose-percent').innerText(), '100%');
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
    'Analytics at 320px',
  );
  await page.setViewportSize({ width: 390, height: 884 });
  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await page
    .getByRole('heading', { name: 'Synthetic ExampleMed 5 mg', exact: true })
    .waitFor();
  await page.screenshot({ path: directory + '/medicine-history.png', fullPage: true });
  await navigation.getByRole('button', { name: 'Records', exact: true }).click();
  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await page.getByRole('button', { name: 'Edit entry' }).first().waitFor();
  await page.screenshot({ path: directory + '/record-history.png', fullPage: true });
  await page.locator('.exact-record-links > summary').click();
  await page
    .getByRole('group', { name: 'Record sections' })
    .getByRole('button', { name: 'Documents', exact: true })
    .click();
  await page.getByRole('searchbox', { name: 'Search documents' }).fill('not-found');
  await page
    .getByRole('group', { name: 'Document filters' })
    .getByRole('button', { name: 'Prescriptions' })
    .click();
  await page.screenshot({ path: directory + '/documents.png', fullPage: true });
  await navigation.getByRole('button', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'Log water', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '350 ml', exact: true }).click();
  assert.equal(
    await dialog.getByLabel('Amount (ml)', { exact: true }).inputValue(),
    '350',
  );
  for (const [name, file] of [
    ['Fluid intake', 'log-fluid'],
    ['Urination', 'log-urine'],
    ['Blood pressure', 'log-blood-pressure'],
    ['Lab results', 'log-lab'],
    ['Logs', 'log-health-event'],
  ]) {
    await page
      .getByRole('group', { name: 'Entry type' })
      .getByRole('button', { name, exact: true })
      .click();
    assert.equal(await page.getByRole('dialog').count(), 1);
    await page.screenshot({ path: directory + '/' + file + '.png', fullPage: true });
    await page.setViewportSize({ width: 320, height: 740 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      file,
    );
    await page.setViewportSize({ width: 390, height: 884 });
  }
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  assert.deepEqual(errors, []);
  console.log(
    'Stitch UI checks passed: local fonts, real saved totals/target ring, existing navigation, sign-in safeguards, 390px/320px layouts. Screenshots: ' +
      directory,
  );
} finally {
  await browser.close();
}
