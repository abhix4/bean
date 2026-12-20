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
for (const name of ['Records', 'Medicines', 'Bean', 'Profile', 'Home']) {
  await page.locator('nav').getByRole('button', { name, exact: true }).click();
  await page.waitForTimeout(100);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw Error('Horizontal overflow on ' + name);
}
await page.getByRole('button', { name: 'Log water', exact: true }).click();
await page.getByRole('dialog').waitFor();
await page.getByLabel('Close', { exact: true }).click();
await page.locator('nav').getByRole('button', { name: 'Profile', exact: true }).click();
await page.locator('summary').filter({ hasText: 'Personal details' }).click();
await page.getByLabel('Your name', { exact: true }).fill('Jordan Demo');
await page.getByLabel('Time zone', { exact: true }).fill('Asia/Kolkata');
await page.locator('summary').filter({ hasText: 'Health context' }).click();
await page
  .getByLabel(/Kidney health history/)
  .fill('Synthetic background for profile regression');
await page
  .getByLabel('Clinician-prescribed fluid target (ml)', { exact: true })
  .fill('1500');
await page.locator('summary').filter({ hasText: 'Health context' }).click();
await page.getByRole('button', { name: 'Save my profile' }).click();
await page.getByText('Your changes are saved.', { exact: true }).waitFor();
await page.reload();
await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
await page.locator('nav').getByRole('button', { name: 'Profile', exact: true }).click();
await page.locator('summary').filter({ hasText: 'Personal details' }).click();
if ((await page.getByLabel('Your name', { exact: true }).inputValue()) !== 'Jordan Demo')
  throw Error('Saved profile name did not reload');
if ((await page.getByLabel('Time zone', { exact: true }).inputValue()) !== 'Asia/Kolkata')
  throw Error('Saved profile timezone did not reload');
await page.locator('summary').filter({ hasText: 'Health context' }).click();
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
await page.locator('summary').filter({ hasText: 'Health context' }).click();
await page.locator('summary').filter({ hasText: 'Personal details' }).click();
if (await page.getByRole('button', { name: 'Save my profile' }).count())
  throw Error('Clean profile should not show save button');
await page.screenshot({ path: '/tmp/bean-profile.png', fullPage: true });
await page.setViewportSize({ width: 320, height: 740 });
await page.locator('summary').filter({ hasText: 'Privacy & data' }).click();
await page.getByRole('button', { name: 'Export my data', exact: false }).waitFor();
if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
  throw Error('320px profile overflow');
await page.locator('summary').filter({ hasText: 'Privacy & data' }).click();
await page.screenshot({ path: '/tmp/bean-profile-320.png', fullPage: true });
await page.setViewportSize({ width: 320, height: 740 });
await page.locator('nav').getByRole('button', { name: 'Medicines', exact: true }).click();
await page.getByRole('heading', { name: 'Medicines', exact: true }).waitFor();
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
