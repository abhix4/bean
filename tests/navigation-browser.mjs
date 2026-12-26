import assert from 'node:assert/strict';
import { choosePicker, pickerPanel } from './search-picker-browser.mjs';
import { chromium, expect } from '@playwright/test';

const origin = process.env.BEAN_WEB_URL || 'http://localhost:5175';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  extraHTTPHeaders: { 'X-Synthetic-User': crypto.randomUUID() },
});

const dropdownStyle = (locator) =>
  locator.evaluate((element) => {
    const style = window.getComputedStyle(element);
    return Object.fromEntries(
      [
        'min-height',
        'border-radius',
        'border-top-width',
        'padding-inline-start',
        'font-size',
        'line-height',
      ].map((property) => [property, style.getPropertyValue(property)]),
    );
  });

try {
  const demo = () =>
    page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const link = (name) => nav.getByRole('link', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const app = page.getByTestId('mobile-app');

  await page.goto(origin);
  await demo();
  await expect(app).toHaveAttribute('data-screen', 'home');
  await expect(link('Home')).toHaveAttribute('aria-current', 'page');

  for (const [name, path] of [
    ['Records', '/records'],
    ['Medicines', '/medicines'],
    ['Profile', '/profile'],
  ]) {
    await expect(link(name)).toHaveAttribute('href', path);
    await link(name).click();
    await expect(page).toHaveURL(origin + path);
    await expect(heading(name)).toBeVisible();
    await expect(link(name)).toHaveAttribute('aria-current', 'page');
  }
  await page.goBack();
  await expect(page).toHaveURL(origin + '/medicines');
  await expect(heading('Medicines')).toBeVisible();
  await page.getByRole('button', { name: 'Add medicine', exact: true }).click();
  const medicineForm = page.getByRole('dialog', { name: 'Add a medicine' });
  await medicineForm
    .getByLabel('Medication name', { exact: true })
    .fill('Synthetic picker medicine');
  const statusPicker = medicineForm.getByRole('button', {
    name: 'Record status',
    exact: true,
  });
  const triggerStyle = await dropdownStyle(statusPicker);
  const saveMedicine = medicineForm.getByRole('button', {
    name: 'Add medication',
    exact: true,
  });
  const buttonDistance = async () => {
    const [saveBox, anchorBox] = await Promise.all([
      saveMedicine.boundingBox(),
      statusPicker.boundingBox(),
    ]);
    return Math.round(saveBox.y - anchorBox.y);
  };
  const beforeOpening = await buttonDistance();
  await statusPicker.click();
  const statusPanel = await pickerPanel(statusPicker);
  await expect(statusPanel).toBeVisible();
  const selectedStatus = statusPanel.getByRole('button', { name: 'Active', exact: true });
  await expect(selectedStatus).toHaveAttribute('aria-pressed', 'true');
  await expect(selectedStatus.locator('svg')).toHaveCount(1);
  const optionStyle = await dropdownStyle(selectedStatus);
  assert.equal(await statusPanel.evaluate((element) => element.closest('form')), null);
  assert.equal(await buttonDistance(), beforeOpening);
  const panelBounds = await statusPanel.boundingBox();
  assert.ok(
    panelBounds &&
      panelBounds.y >= 0 &&
      panelBounds.y + panelBounds.height <= page.viewportSize().height,
  );
  await expect(medicineForm.getByRole('searchbox')).toHaveCount(0);
  await expect(selectedStatus).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(statusPicker).toHaveText('Ended');
  await saveMedicine.click();
  await expect(medicineForm).toBeHidden();
  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await choosePicker(
    page.getByRole('button', { name: 'Medication view', exact: true }),
    'ended',
  );
  await expect(heading('Synthetic picker medicine')).toBeVisible();
  await page.goForward();
  await expect(heading('Profile')).toBeVisible();
  await page.reload();
  await demo();
  await expect(heading('Profile')).toBeVisible();
  const saveProfile = page.getByRole('button', { name: 'Save my profile', exact: true });
  await expect(saveProfile).toBeHidden();
  await page.locator('summary').filter({ hasText: 'Personal details' }).click();
  const profileName = page.getByLabel('Your name', { exact: true });
  const savedName = await profileName.inputValue();
  await profileName.fill('Unsaved draft');
  await expect(
    page.locator('.profile-heading').getByRole('button', { name: 'Save my profile' }),
  ).toBeVisible();
  await profileName.fill(savedName);
  await expect(saveProfile).toBeHidden();
  await page.getByLabel('Customize daily markers', { exact: true }).click();
  const egfr = page.getByRole('checkbox', { name: 'eGFR', exact: true });
  await egfr.check();
  await expect(saveProfile).toBeVisible();
  await egfr.uncheck();
  await expect(saveProfile).toBeHidden();
  await profileName.fill('Synthetic profile name');
  await egfr.check();
  await saveProfile.click();
  await expect(page.getByText('Your changes are saved.', { exact: true })).toBeVisible();
  await expect(saveProfile).toBeHidden();
  await expect(page.getByRole('group', { name: 'Your account' })).toContainText(
    'Synthetic profile name',
  );

  await expect(page.getByRole('button', { name: 'Documents & reports' })).toHaveCount(0);
  await link('Records').click();
  const recordViews = page.getByRole('tablist', { name: 'Record view' });
  await expect(page.getByText('Data', { exact: true })).toHaveCount(0);
  const documents = recordViews.getByRole('tab', { name: 'Documents' });
  const history = recordViews.getByRole('tab', { name: 'History' });
  const period = page.getByRole('button', {
    name: 'Filter records by period',
    exact: true,
  });
  await expect(recordViews.getByRole('tab')).toHaveText([
    'Analytics',
    'History',
    'Documents',
  ]);
  await history.click();
  await documents.click();
  await expect(page).toHaveURL(origin + '/records/documents');
  await expect(heading('Records')).toBeVisible();
  await expect(link('Records')).toHaveAttribute('aria-current', 'location');
  await expect(documents).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Add document', { exact: true })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search documents' })).toBeVisible();
  await expect(period).toBeHidden();
  await expect(page.getByRole('button', { name: 'Log', exact: true })).toBeHidden();
  await page.goBack();
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await page.goForward();
  await expect(documents).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await demo();
  await expect(documents).toHaveAttribute('aria-selected', 'true');
  await recordViews.getByRole('tab', { name: 'Analytics' }).click();
  await expect(page).toHaveURL(origin + '/records');
  await expect(period).toHaveText('7 days');
  assert.deepEqual(await dropdownStyle(period), triggerStyle);
  await period.press('ArrowDown');
  const periodPanel = await pickerPanel(period);
  await expect(periodPanel.getByRole('button')).toHaveText([
    '7 days',
    '30 days',
    '90 days',
    'Custom',
  ]);
  assert.deepEqual(
    await dropdownStyle(
      periodPanel.getByRole('button', { name: '30 days', exact: true }),
    ),
    optionStyle,
  );
  assert.equal(
    await periodPanel.evaluate((element) => element.parentElement === document.body),
    true,
  );
  await page.keyboard.press('Escape');
  await expect(periodPanel).toBeHidden();
  await expect(period).toBeFocused();

  await page.getByRole('button', { name: 'Logs', exact: true }).click();
  await expect(page).toHaveURL(origin + '/records/logs');
  await expect(heading('Logs')).toBeVisible();
  await expect(link('Records')).toHaveAttribute('aria-current', 'location');
  const logPeriod = page.getByRole('button', {
    name: 'Filter logs by period',
    exact: true,
  });
  assert.deepEqual(await dropdownStyle(logPeriod), triggerStyle);
  await choosePicker(logPeriod, 'All');
  await expect(logPeriod).toHaveText('All time');

  await page.getByRole('button', { name: 'New log', exact: true }).click();
  const logForm = page.getByRole('dialog', { name: 'New log' });
  await logForm.getByRole('button', { name: 'General' }).click();
  await logForm.getByLabel('What would you like to log?').fill('Synthetic health event');
  await choosePicker(
    logForm.getByRole('button', { name: 'Intensity', exact: true }),
    '4',
  );
  await logForm.getByLabel('Location').fill('Left arm');
  await logForm.getByLabel('Duration').fill('20 minutes');
  await logForm.getByRole('button', { name: 'Mood' }).click();
  await logForm.getByRole('button', { name: 'General' }).click();
  await expect(logForm.getByLabel('What would you like to log?')).toHaveValue(
    'Synthetic health event',
  );
  await page.screenshot({ path: '/tmp/bean-general-log.png' });
  await logForm.getByRole('button', { name: 'Save log', exact: true }).click();
  await expect(logForm).toBeHidden();
  await expect(page.getByText('Synthetic health event', { exact: true })).toBeVisible();
  const logResponse = await page.request.get(origin + '/api/logs');
  assert.equal((await logResponse.json()).data[0].intensity, 4);
  await page.getByRole('button', { name: 'Edit log' }).click();
  await expect(page.getByLabel('Location')).toHaveValue('Left arm');
  await expect(page.getByLabel('Duration')).toHaveValue('20 minutes');
  await page.getByLabel('Duration').fill('15 minutes');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Duration: 15 minutes')).toBeVisible();

  const logsBack = page.getByRole('button', { name: 'Back', exact: true });
  await logsBack.click();
  await expect(page).toHaveURL(origin + '/records');
  await page.goForward();
  await expect(heading('Logs')).toBeVisible();
  await expect(logPeriod).toHaveText('All time');
  await logsBack.click();
  await expect(heading('Records')).toBeVisible();
  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  const labForm = page.getByRole('dialog', { name: 'Log Lab results' });
  const labMarker = labForm.getByLabel('Lab marker', { exact: true });
  const labUnit = labForm.getByLabel('Original unit', { exact: true });
  const specimen = labForm.getByRole('textbox', { name: /Specimen or source/ });
  await expect(labMarker).toHaveValue('Creatinine');
  await expect(labUnit).toHaveValue('');
  await expect(specimen).toHaveValue('');
  await choosePicker(
    labForm.getByRole('button', { name: 'Choose unit', exact: true }),
    'mg/dL',
  );
  await choosePicker(
    labForm.getByRole('button', { name: 'Choose specimen', exact: true }),
    'Plasma',
  );
  await expect(labUnit).toHaveValue('mg/dL');
  await expect(specimen).toHaveValue('Plasma');
  const browseTests = labForm.getByRole('button', { name: 'Browse tests', exact: true });
  assert.deepEqual(await dropdownStyle(browseTests), triggerStyle);
  await browseTests.click();
  await expect(labForm.getByText('380 entries', { exact: true })).toBeVisible();
  await expect(labForm.getByRole('listitem')).toHaveCount(380);
  const search = labForm.getByRole('searchbox', { name: 'Search lab tests' });
  await expect(search).toBeFocused();
  await search.fill('tacrolimus');
  await expect(labForm.getByText('1 entry', { exact: true })).toBeVisible();
  await labForm
    .getByRole('button', { name: 'Tacrolimus Trough Level', exact: true })
    .click();
  await expect(labMarker).toHaveValue('Tacrolimus Trough Level');
  await expect(search).toBeHidden();
  await expect(labUnit).toHaveValue('ng/mL');
  await expect(specimen).toHaveValue('EDTA Whole Blood');
  await labForm.getByLabel('Value', { exact: true }).fill('7');
  await labForm.getByRole('button', { name: 'Save entry', exact: true }).click();
  await expect(labForm).toBeHidden();
  await page.getByRole('tab', { name: 'History', exact: true }).click();
  await expect(page.getByText('EDTA Whole Blood', { exact: true })).toBeVisible();

  await link('Ask Bean').click();
  await expect(page).toHaveURL(origin + '/ask-bean');
  await expect(
    page.getByRole('textbox', { name: 'Message your companion' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(page).toHaveURL(origin + '/');
  await expect(app).toHaveAttribute('data-screen', 'home');

  await page.getByRole('group', { name: 'Daily markers' }).getByText('Logs').click();
  await expect(heading('Logs')).toBeVisible();
  await logsBack.click();
  await expect(page).toHaveURL(origin + '/');

  await page.goto(origin + '/records/logs');
  await demo();
  await expect(heading('Logs')).toBeVisible();
  await logsBack.click();
  await expect(page).toHaveURL(origin + '/records');

  await page.goto(origin + '/records/reports');
  await demo();
  await expect(heading('Lab reports')).toBeVisible();
  const filename = 'renal.pdf';
  await page
    .getByLabel('Choose medical report')
    .setInputFiles('apps/api/tests/fixtures/reports/' + filename);
  await page.getByRole('checkbox', { name: /This is a synthetic report/ }).check();
  await page.getByRole('button', { name: 'Upload privately', exact: true }).click();
  await expect(heading(filename)).toBeVisible({ timeout: 15000 });
  const reportUrl = new URL(page.url());
  assert.ok(reportUrl.searchParams.get('report'));
  await page.reload();
  await demo();
  await expect(heading(filename)).toBeVisible();
  await page.getByRole('button', { name: 'All reports', exact: true }).click();
  await expect(page).toHaveURL(origin + '/records/reports');
  await expect(heading('Your reports')).toBeVisible();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  console.log(
    'Page routes passed: tab links, Back and Forward, reload, and direct links.',
  );
} finally {
  await browser.close();
}
