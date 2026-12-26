import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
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
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByTestId('mobile-app')).toHaveCSS('width', '960px');
  await expect(page.getByTestId('mobile-app')).toHaveCSS('padding-inline-start', '32px');
  await page.screenshot({ path: directory + '/sign-in-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 884 });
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
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByText(/^(Data|Records|All Data)$/)).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'Medicines today' })).toBeVisible();
  const cards = main.getByRole('group', { name: 'Daily markers' }).getByRole('button');
  await expect(cards).toHaveCount(4);
  await expect(cards).toContainText([
    'Blood pressure',
    'Urine output',
    'Logs',
    'Creatinine',
  ]);
  const columns = () =>
    cards.evaluateAll(
      (items) => items.filter((item) => item.offsetTop === items[0].offsetTop).length,
    );
  assert.equal(await columns(), 2, 'Phone shows two data cards per row');
  const fluid = page.getByRole('region', { name: 'Fluid intake' });
  await expect(fluid.locator('strong')).toHaveText('500');
  await expect(fluid).toContainText('2 entries today');
  await expect(fluid.getByRole('progressbar')).toHaveText('50%');
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '50');
  assert.equal(
    await cards.filter({ hasText: 'Blood pressure' }).locator('strong').innerText(),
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
    await navigation.getByRole('link').count(),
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
    await navigation.getByRole('link', { name, exact: true }).click();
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
    await page.setViewportSize({ width: 1280, height: 900 });
    if (name === 'Home') {
      assert.equal(await columns(), 4, 'Desktop shows the four daily markers in one row');
    }
    const bounds = await page.locator('main').boundingBox();
    assert.equal(bounds?.width, 960, name + ' shares the Home desktop width');
    const content = await page.locator('main > :first-child').boundingBox();
    const nav = await navigation.locator('.nav-inner').boundingBox();
    assert.equal(content?.x, nav?.x, name + ' aligns with the desktop navigation');
    assert.equal(content?.width, nav?.width, name + ' fills the desktop content area');
    await page.screenshot({
      path: directory + '/' + file + '-desktop.png',
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 884 });
  }
  await page.getByRole('button', { name: 'Back to Home', exact: true }).click();
  await navigation.getByRole('link', { name: 'Medicines', exact: true }).click();
  await page.getByRole('tab', { name: 'Today', exact: true }).press('End');
  const analyticsTab = page.getByRole('tab', { name: 'Analytics', exact: true });
  await expect(analyticsTab).toBeFocused();
  await expect(analyticsTab).toHaveAttribute('aria-selected', 'true');
  await expect(analyticsTab).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByRole('heading', { name: 'Last 30 days', exact: true }).waitFor();
  assert.equal(await page.getByTestId('medicine-dose-percent').innerText(), '100%');
  await expect(page.locator('.ma-day')).toHaveCount(30);
  await page.getByText('taken (1 of 1 recorded doses)', { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 1126 });
  await page.screenshot({ path: directory + '/medicine-analytics.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 884 });
  const timeframe = page.getByRole('group', { name: 'Analytics timeframe' });
  await timeframe.getByRole('button', { name: '7 days', exact: true }).click();
  await page.getByRole('heading', { name: 'Last 7 days', exact: true }).waitFor();
  await expect(page.locator('.ma-day')).toHaveCount(7);
  await timeframe.getByRole('button', { name: '90 days', exact: true }).click();
  await page.getByRole('heading', { name: 'Last 90 days', exact: true }).waitFor();
  await expect(page.locator('.ma-day')).toHaveCount(90);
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
  await navigation.getByRole('link', { name: 'Records', exact: true }).click();
  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await page.getByRole('button', { name: 'Edit entry' }).first().waitFor();
  await page.screenshot({ path: directory + '/record-history.png', fullPage: true });
  await page.getByRole('tab', { name: 'Documents', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search documents' }).fill('not-found');
  await page
    .getByRole('group', { name: 'Document filters' })
    .getByRole('button', { name: 'Prescriptions' })
    .click();
  await page.screenshot({ path: directory + '/documents.png', fullPage: true });
  await navigation.getByRole('link', { name: 'Home', exact: true }).click();
  await page
    .getByRole('button', { name: /250 mL · Water/ })
    .first()
    .click();
  await expect(page.getByRole('tab', { name: 'History' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('.record-entry[data-highlighted=true]')).toContainText(
    '250 ml',
  );
  await navigation.getByRole('link', { name: 'Home', exact: true }).click();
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
    ['Logs', 'log-mood'],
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
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  for (const [marker, selection] of [
    ['Blood pressure', 'BP'],
    ['Urine output', 'Urination'],
    ['Creatinine', 'Creatinine'],
  ]) {
    await cards.filter({ hasText: marker }).click();
    await expect(page.getByRole('tab', { name: 'Analytics' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(
      page.getByRole('button', { name: selection, exact: true, pressed: true }),
    ).toBeVisible();
    await navigation.getByRole('link', { name: 'Home', exact: true }).click();
  }
  const logs = cards.filter({ hasText: 'Logs' });
  await expect(logs).toContainText('Feeling well');
  await logs.click();
  await expect(page.getByRole('heading', { name: 'Logs', exact: true })).toBeVisible();
  await expect(page.getByText('Feeling well', { exact: true })).toBeVisible();
  await navigation.getByRole('link', { name: 'Home', exact: true }).click();
  const newLog = page.getByRole('button', { name: 'New log', exact: true });
  await newLog.click();
  await expect(dialog).toHaveAccessibleName('New log');
  await expect(dialog.getByRole('radio')).toHaveCount(5);
  await dialog.getByRole('button', { name: 'Save log' }).click();
  await expect(dialog.getByRole('radio').first()).toBeFocused();
  await dialog.getByText('Excited', { exact: true }).click();
  await expect(dialog.getByRole('radio', { name: 'Excited' })).toBeChecked();
  const intensity = dialog.getByRole('slider', { name: 'How intense is it?' });
  await intensity.fill('7');
  for (const width of [390, 320, 1280]) {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 844 });
    await expect(dialog.getByRole('button', { name: 'Save log' })).toBeInViewport({
      ratio: 1,
    });
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.screenshot({ path: directory + '/check-in-' + width + '.png' });
  }
  await page.setViewportSize({ width: 390, height: 480 });
  await expect(dialog).toHaveCSS('scrollbar-width', 'none');
  await dialog.hover();
  await page.mouse.wheel(0, 800);
  await expect.poll(() => dialog.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(dialog.getByRole('button', { name: 'Save log' })).toBeInViewport({
    ratio: 1,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.getByRole('button', { name: 'Sleep' }).click();
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await dialog.getByLabel('New factor').fill('Walking');
  await dialog.getByLabel('New factor').press('Enter');
  const note = dialog.getByRole('textbox', { name: /Add a note/ });
  await expect(note).toHaveAttribute('maxlength', '200');
  await note.fill('A peaceful walk.');
  await expect(dialog.getByText('16/200')).toBeVisible();
  await dialog.getByRole('button', { name: 'Save log' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await expect(logs).toContainText('Excited');
  await page.reload();
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  await expect(logs).toContainText('A peaceful walk.');
  await page.screenshot({ path: directory + '/check-in-home.png' });
  await newLog.click();
  await dialog.getByRole('button', { name: 'Search logs' }).click();
  await dialog.getByRole('searchbox').fill('walking');
  await page.screenshot({ path: directory + '/check-in-history.png' });
  await dialog.getByRole('button', { name: /A peaceful walk/ }).click();
  const saved = page.locator('.record-entry[data-highlighted=true]');
  await expect(saved).toContainText('7/10');
  await expect(saved).toContainText('Sleep, Walking');
  await page.screenshot({ path: directory + '/check-in-logs.png' });
  const search = page.getByRole('searchbox', { name: 'Search logs' });
  await search.fill('feeling well');
  await expect(page.locator('.record-entry')).toHaveCount(1);
  await expect(page.getByText('Feeling well', { exact: true })).toBeVisible();
  await search.fill('walking');
  await expect(page.locator('.record-entry')).toHaveCount(1);
  await expect(saved).toContainText('Excited');
  await search.clear();
  await saved.getByRole('button', { name: 'Edit log' }).click();
  await expect(intensity).toHaveValue('7');
  await expect(note).toHaveValue('A peaceful walk.');
  await dialog.getByText('Happy', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(saved).toContainText('Happy');
  await expect(page.getByText('Feeling well', { exact: true })).toBeVisible();
  await navigation.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(logs).toContainText('Happy');
  await newLog.click();
  await dialog.getByText('Sad', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Save log' }).click();
  await expect(logs).toContainText('Sad');
  await newLog.click();
  await dialog.getByRole('button', { name: 'Search logs' }).click();
  await expect(dialog.getByRole('button', { name: /Happy|Sad/ })).toHaveCount(2);
  await expect(dialog.getByText('Feeling well', { exact: true })).toBeVisible();
  await dialog.getByRole('searchbox').fill('peaceful');
  await expect(dialog.getByRole('button', { name: /Sad/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Back to log' }).click();
  await expect(dialog).toHaveAccessibleName('New log');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  assert.deepEqual(errors, []);
  console.log(
    'Stitch UI checks passed: local fonts, real saved totals/target ring, existing navigation, sign-in safeguards, 390px/320px layouts. Screenshots: ' +
      directory,
  );
} finally {
  await browser.close();
}
