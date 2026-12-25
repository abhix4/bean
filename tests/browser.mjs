import { choosePicker } from './search-picker-browser.mjs';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
const page = await browser.newPage({
  viewport: { width: 430, height: 932 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(process.env.BEAN_WEB_URL || 'http://localhost:5173');
const google = page.getByRole('button', { name: 'Continue with Google' });
await google.waitFor();
if (!(await google.isDisabled())) throw Error('Unconfigured OAuth must stay disabled');
await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
await page.waitForTimeout(1200);
await page.screenshot({ path: '/tmp/bean-home.png', fullPage: true });
const nav = page.locator('[data-ui="bottom-nav"]');
await nav.getByRole('link', { name: 'Records', exact: true }).click();
const recordSections = page.getByRole('group', { name: 'Record sections' });
await page.locator('.exact-record-links > summary').click();
await recordSections.getByRole('button', { name: 'Lab reports' }).click();
await page.getByRole('heading', { name: 'Your reports' }).waitFor();
await recordSections.getByRole('button', { name: 'Documents' }).click();
await page.getByRole('heading', { name: 'Documents' }).waitFor();
await recordSections.getByRole('button', { name: 'Measurements' }).click();
await page.getByRole('button', { name: 'Vitals & symptoms', exact: true }).click();
await page.getByRole('button', { name: 'Symptoms', exact: true }).click();
await page.getByRole('heading', { name: 'Logs', exact: true }).waitFor();
await page
  .getByText('changes in how you feel and other health events', { exact: false })
  .waitFor();
const logPeriod = page.getByRole('button', { name: 'Filter logs by period' });
for (const [value, label] of [
  ['Day', 'Today'],
  ['Week', 'Last 7 days'],
  ['Month', 'Last 30 days'],
  ['All', 'All time'],
]) {
  await choosePicker(logPeriod, value);
  if ((await logPeriod.innerText()) !== label)
    throw Error(`${value} log filter was not selected`);
}
await nav.getByRole('link', { name: 'Records', exact: true }).click();
await page.getByRole('button', { name: 'Vitals & symptoms', exact: true }).click();
await page.getByRole('button', { name: 'Symptoms', exact: true }).click();
await page.getByRole('heading', { name: 'Logs', exact: true }).waitFor();
if ((await logPeriod.innerText()) !== 'All time')
  throw Error('Log period selection did not persist when switching tabs');
await nav.getByRole('link', { name: 'Home', exact: true }).click();
const quickLog = page.getByRole('group', { name: 'Quick log' });
if ((await quickLog.getByRole('button').count()) !== 4)
  throw Error('Quick log should not repeat the dedicated water action');
for (const name of ['Records', 'Medicines', 'Ask Bean', 'Profile', 'Home']) {
  if (await page.locator('.kidney-app[data-screen=agent]').count())
    await page.getByRole('button', { name: 'Back to Home', exact: true }).click();
  await page.locator('nav').getByRole('button', { name, exact: true }).click();
  await page.waitForTimeout(100);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw Error('Horizontal overflow on ' + name);
}
await page.getByRole('button', { name: 'Log water', exact: true }).click();
await page.getByRole('dialog').waitFor();
await page.getByLabel('Close', { exact: true }).click();
await page.locator('nav').getByRole('link', { name: 'Profile', exact: true }).click();
await page.locator('summary').filter({ hasText: 'Personal details' }).click();
await page.getByLabel('Your name', { exact: true }).fill('Jordan Demo');
await page.locator('summary').filter({ hasText: 'Language and region' }).click();
await page.getByLabel('Time zone', { exact: true }).fill('Asia/Kolkata');
await page.locator('summary').filter({ hasText: 'Kidney health' }).click();
await page
  .getByLabel(/Kidney health history/)
  .fill('Synthetic background for profile regression');
await page.locator('summary').filter({ hasText: 'Tracking preferences' }).click();
await page
  .getByLabel('Clinician-prescribed fluid target (ml)', { exact: true })
  .fill('1500');
await page.getByRole('button', { name: 'Save my profile' }).click();
await page.getByText('Your changes are saved.', { exact: true }).waitFor();
await page.reload();
await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
await page.locator('nav').getByRole('link', { name: 'Profile', exact: true }).click();
await page.locator('summary').filter({ hasText: 'Personal details' }).click();
if ((await page.getByLabel('Your name', { exact: true }).inputValue()) !== 'Jordan Demo')
  throw Error('Saved profile name did not reload');
if ((await page.getByLabel('Time zone', { exact: true }).inputValue()) !== 'Asia/Kolkata')
  throw Error('Saved profile timezone did not reload');
if (
  (await page.getByLabel(/Kidney health history/).inputValue()) !==
  'Synthetic background for profile regression'
)
  throw Error('Closed health fields did not save');
if (
  (await page
    .getByLabel('Clinician-prescribed fluid target (ml)', { exact: true })
    .inputValue()) !== '1500'
)
  throw Error('Saved fluid target did not reload');
if (await page.getByRole('button', { name: 'Save my profile' }).count())
  throw Error('Profile should hide Save when there are no changes');
await page.screenshot({ path: '/tmp/bean-profile.png', fullPage: true });
await page.setViewportSize({ width: 320, height: 740 });
await page.locator('summary').filter({ hasText: 'Privacy & data' }).click();
await page.getByRole('button', { name: 'Export my data', exact: false }).waitFor();
if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
  throw Error('320px profile overflow');
await page.locator('summary').filter({ hasText: 'Privacy & data' }).click();
await page.screenshot({ path: '/tmp/bean-profile-320.png', fullPage: true });
await page.setViewportSize({ width: 320, height: 740 });
for (const [name, heading] of [
  ['Records', 'Records'],
  ['Logs', 'Logs'],
  ['Medicines', 'Medicines'],
]) {
  if (name === 'Logs') {
    await page.locator('nav').getByRole('link', { name: 'Records', exact: true }).click();
    await page.getByRole('button', { name: 'Vitals & symptoms', exact: true }).click();
    await page.getByRole('button', { name: 'Symptoms', exact: true }).click();
  } else await page.locator('nav').getByRole('button', { name, exact: true }).click();
  await page.getByRole('heading', { name: heading, exact: true }).waitFor();
  await page.waitForTimeout(100);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw Error('320px overflow on ' + name);
}
await page.getByRole('heading', { name: 'Medications', exact: true }).waitFor();
await page.screenshot({ path: '/tmp/bean-medicines-page.png', fullPage: true });
await page.waitForTimeout(100);
if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
  throw Error('320px overflow');
await page.setViewportSize({ width: 1440, height: 1000 });
if (
  (await page
    .getByTestId('mobile-app')
    .evaluate((e) => e.getBoundingClientRect().width)) > 430
)
  throw Error('Container exceeds 430px');
if (errors.length) throw Error(errors.join('\n'));
console.log(
  'Browser checks passed: navigation, log modal, 320px overflow, 430px desktop container, no runtime errors.',
);
await browser.close();
