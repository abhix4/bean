import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const origin = process.env.BEAN_WEB_URL;
if (!origin) throw new Error('Run through the disposable browser fixture harness.');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    extraHTTPHeaders: { 'X-Synthetic-User': crypto.randomUUID() },
    reducedMotion: 'no-preference',
  });
  page.setDefaultTimeout(8000);
  const { promise, resolve } = Promise.withResolvers();
  await page.route('**/api/profile', async (route) => {
    await promise;
    await route.continue();
  });
  await page.goto(origin);
  await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
  const loader = page.getByRole('status', { name: 'Loading Bean' });
  await expect(loader).toBeVisible();
  const sprite = await loader.evaluate(async (el) => {
    const url = getComputedStyle(el, '::before').backgroundImage.slice(5, -2);
    const img = new Image();
    img.src = url;
    await img.decode();
    return img.naturalWidth;
  });
  assert.ok(sprite > 0);
  const frame = () =>
    page.screenshot({ clip: { x: 125, y: 352, width: 140, height: 140 } });
  const first = await frame();
  await page.screenshot({ path: '/tmp/bean-loader-mobile.png' });
  await expect
    .poll(async () => first.equals(await frame()), {
      message: 'The loading sprite animates while data is pending',
      timeout: 2000,
    })
    .toBe(false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
  const still = await frame();
  await page.waitForTimeout(235);
  assert.ok(still.equals(await frame()), 'Reduced motion shows a still kidney');
  resolve();
  await expect(loader).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  const transition = page.locator('.page-transition');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'Records' }).click();
  await expect(transition).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await nav.getByRole('link', { name: 'Profile' }).click();
  await expect(transition).toBeVisible();
  await page.screenshot({ path: '/tmp/bean-loader-desktop.png' });
  await expect(transition).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();
  await page.goBack();
  await expect(transition).toBeVisible();
  await expect(transition).toBeHidden();
  console.log(
    'Pixel loader passed on slow startup, desktop navigation, Back and reduced motion.',
  );
} finally {
  await browser.close();
}
