import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
// Run only against the isolated synthetic browser fixture, never a real account.
const origin = process.env.BEAN_WEB_URL || 'http://localhost:5175';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
});
const page = await browser.newPage({
  viewport: { width: 430, height: 932 },
  extraHTTPHeaders: { 'X-Synthetic-User': crypto.randomUUID() },
});
const errors = [];
const assertPageFits = async () => {
  assert.equal(
    await page.evaluate(() => {
      const viewport = document.scrollingElement;
      return viewport.scrollHeight > viewport.clientHeight || window.scrollY !== 0;
    }),
    false,
    'Only the message feed and history drawer can scroll',
  );
};
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(origin);
await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
await page.locator('nav').getByRole('link', { name: 'Ask Bean', exact: true }).click();
const composer = page.getByRole('textbox', { name: 'Message your companion' });
await composer.waitFor();
const quickActions = page.getByLabel('Quick actions', { exact: true });
const sendButton = page.getByRole('button', { name: 'Send message', exact: true });
const assertComposerLayout = async () => {
  const [quick, input, send] = await Promise.all([
    quickActions.boundingBox(),
    composer.boundingBox(),
    sendButton.boundingBox(),
  ]);
  assert.ok(quick && input && send);
  assert.ok(input.y + input.height <= quick.y && input.y + input.height <= send.y);
  assert.ok(quick.x + quick.width < send.x);
  assert.equal(quick.y, send.y);
  assert.ok(quick.height >= 44 && send.height >= 44);
};
await assertComposerLayout();
const header = page.locator('.kidney-chat-heading');
await expect(header).not.toContainText(/Bean AI|Your health companion/);
const assertMascotCentered = async () => {
  const circle = header.locator('.kidney-chat-header-mascot');
  await expect(circle).toHaveCSS('position', 'absolute');
  const mascot = await circle.boundingBox();
  const bounds = await header.boundingBox();
  assert.ok(mascot && bounds);
  assert.equal(mascot.width, 64);
  assert.ok(Math.abs(mascot.x + mascot.width / 2 - (bounds.x + bounds.width / 2)) < 1);
};
await assertMascotCentered();
await page.getByRole('button', { name: /Check my fluids/ }).click();
assert.equal(await composer.inputValue(), 'How much water have I logged today?');
await composer.press('End');
const singleLineHeight = (await composer.boundingBox()).height;
await composer.press('Shift+Enter');
assert.ok((await composer.inputValue()).includes('\n'));
assert.ok((await composer.boundingBox()).height > singleLineHeight);
await composer.fill('');
await page.getByLabel('Quick actions', { exact: true }).click();
await page.getByRole('button', { name: 'Add a medicine', exact: true }).click();
assert.equal(await composer.inputValue(), 'Please add medicine ');
await composer.fill('');
await page.getByRole('button', { name: 'Conversation history', exact: true }).click();
await page.getByRole('dialog', { name: 'Conversation history' }).waitFor();
await assertPageFits();
await page.keyboard.press('Escape');
assert.equal(await page.getByRole('dialog').count(), 0);
await page.screenshot({ path: '/tmp/bean-chat-empty.png', fullPage: true });
await page.getByRole('checkbox').check();
await page
  .getByRole('textbox', { name: 'Message your companion' })
  .fill('I drank 250 ml of water.');
await composer.press('Enter');
await page.getByText('Entry saved', { exact: true }).waitFor();
await page.getByText('Your recorded details are shown above.', { exact: true }).waitFor();
await page
  .getByRole('textbox', { name: 'Message your companion' })
  .fill('How much water have I logged today?');
await page.getByRole('button', { name: 'Send message' }).click();
if (!(await page.getByText('1 recorded entries', { exact: true }).isVisible()))
  await page.locator('.kidney-chat-supporting-records').last().locator('summary').click();
await page.getByText('1 recorded entries', { exact: true }).waitFor();
const assertComposerVisible = async () => {
  const composerBox = await page.locator('.kidney-chat-composer').boundingBox();
  assert.ok(composerBox);
  const height = page.viewportSize().height;
  assert.ok(
    composerBox.y + composerBox.height <= height,
    'Composer stays inside viewport',
  );
  assert.ok(
    height - (composerBox.y + composerBox.height) <= 80,
    'Composer stays near the bottom of full-screen chat',
  );
  assert.equal(
    await page.locator('nav').isVisible(),
    false,
    'Full-screen conversation hides bottom navigation',
  );
};
await assertComposerVisible();
assert.equal(
  await page.getByTestId('health-tool-card').getByText('250 ml', { exact: true }).count(),
  2,
);
await page.getByRole('button', { name: 'Retry last response safely' }).click();
if (!(await page.getByText('1 recorded entries', { exact: true }).isVisible()))
  await page.locator('.kidney-chat-supporting-records').last().locator('summary').click();
await page.getByText('1 recorded entries', { exact: true }).waitFor();
assert.equal(
  await page.getByTestId('health-tool-card').getByText('250 ml', { exact: true }).count(),
  2,
);
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await page.reload();
await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
assert.equal(new URL(page.url()).pathname, '/ask-bean');
await page.getByText('Entry saved', { exact: true }).waitFor();
if (!(await page.getByText('1 recorded entries', { exact: true }).isVisible()))
  await page.locator('.kidney-chat-supporting-records').last().locator('summary').click();
await page.getByText('1 recorded entries', { exact: true }).waitFor();
await page.screenshot({ path: '/tmp/bean-phase3-chat.png', fullPage: true });
await page.setViewportSize({ width: 320, height: 740 });
await assertMascotCentered();
await assertComposerLayout();
await assertComposerVisible();
const feed = page.getByRole('log', { name: 'Messages' });
const headerPosition = await header.boundingBox();
const composerPosition = await page.locator('.kidney-chat-composer').boundingBox();
await feed.hover();
await page.mouse.wheel(0, -2000);
await expect.poll(() => feed.evaluate((element) => element.scrollTop)).toBe(0);
await page.mouse.wheel(0, 2000);
await expect.poll(() => feed.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
await assertPageFits();
assert.deepEqual(await header.boundingBox(), headerPosition);
assert.deepEqual(
  await page.locator('.kidney-chat-composer').boundingBox(),
  composerPosition,
);
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await page.getByRole('checkbox').check();
await composer.fill('Show streaming example');
await page.getByRole('button', { name: 'Send message', exact: true }).click();
await page.waitForFunction(() => {
  const reply =
    [...document.querySelectorAll('.kidney-chat-markdown')].at(-1)?.textContent ?? '';
  const stop = document.querySelector('button[aria-label="Stop response"]');
  // Observe the partial reply and its stop control in the same animation frame.
  return (
    reply.startsWith('This reply arrives') &&
    !reply.includes('entire answer to finish.') &&
    stop &&
    stop.getBoundingClientRect().height > 0 &&
    getComputedStyle(stop).visibility === 'visible'
  );
});
await page
  .getByText(
    'This reply arrives a little at a time, so you can start reading while Bean is still writing. The remaining words continue streaming into the same message without waiting for the entire answer to finish.',
    { exact: true },
  )
  .waitFor();
// A previously stored greeting with a spurious tool failure must stay conversational.
await page.route('**/api/conversations/*', (route) =>
  route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      data: [
        { id: 'greeting', role: 'user', parts: [{ type: 'text', text: 'hey ther' }] },
        {
          id: 'greeting-reply',
          role: 'assistant',
          parts: [
            {
              type: 'tool-logFluidIntake',
              toolCallId: 'old-failed-call',
              state: 'output-available',
              input: { sourceIndex: 0, amountMl: 250, fluidType: 'Water' },
              output: {
                kind: 'clarification',
                code: 'CLARIFICATION_REQUIRED',
                message:
                  'Please confirm this is your own measurement and that you want it recorded.',
              },
            },
            { type: 'text', text: 'Hey there! How can I help?' },
          ],
        },
      ],
      meta: { hasMore: false },
    }),
  }),
);
await page.reload();
await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
assert.equal(new URL(page.url()).pathname, '/ask-bean');
await page.getByText('Hey there! How can I help?', { exact: true }).waitFor();
await expect(page.getByRole('button', { name: 'Copy response text' })).toBeInViewport({
  ratio: 1,
});
assert.equal(await page.getByText('Supporting records', { exact: true }).count(), 0);
assert.equal(
  await page
    .getByText(
      'Please confirm this is your own measurement and that you want it recorded.',
      { exact: true },
    )
    .count(),
  0,
);
await page.unroute('**/api/conversations/*');
await page.route('**/api/conversations/*', (route) =>
  route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      data: [{ id: 'broken', role: 'assistant', parts: null }],
      meta: { hasMore: false },
    }),
  }),
);
await page.reload();
await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
assert.equal(new URL(page.url()).pathname, '/ask-bean');
await page.getByText(/This conversation could not be loaded/).waitFor();
await composer.waitFor();
await page.unroute('**/api/conversations/*');
await page.getByRole('button', { name: 'New conversation', exact: true }).click();
await page.getByRole('heading', { name: 'What can I help with?' }).waitFor();
assert.deepEqual(errors, []);
console.log(
  'Agent browser checks passed: real D1 write, native tool cards, total retrieval, retry replay, history reload, 320px/430px layout, no runtime errors.',
);
await browser.close();
