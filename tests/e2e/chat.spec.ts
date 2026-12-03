import { test, expect } from '@playwright/test';
test('keeps context in memory and clears it on refresh without losing the session', async ({
  page,
}) => {
  const user = {
    id: '7aa47f64-c345-40d6-8620-46d33d73b501',
    email: 'reader@example.test',
    fullName: 'Test Reader',
  };
  const turns: Array<{ messages: Array<{ role: string; content: string }> }> =
    [];
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({ json: { user } }),
  );
  await page.route('**/api/chat/messages', async (route) => {
    turns.push(route.request().postDataJSON());
    await route.fulfill({
      json: { answer: 'A fresh perspective, one step at a time.' },
    });
  });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Make room for a new perspective.' }),
  ).toBeVisible();
  const composer = page.getByRole('textbox', { name: 'Message OpenMind' });
  const initialHeight = (await composer.boundingBox())!.height;
  await composer.fill('First line\nSecond line\nThird line');
  await expect
    .poll(async () => (await composer.boundingBox())!.height)
    .toBeGreaterThan(initialHeight);
  await composer.fill('');
  await expect
    .poll(async () => (await composer.boundingBox())!.height)
    .toBe(initialHeight);
  await page.getByRole('textbox').fill('Help me think this through');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(
    page.getByText('A fresh perspective, one step at a time.'),
  ).toBeVisible();
  await page.getByRole('textbox').fill('What should I consider next?');
  await page.getByRole('textbox').press('Enter');
  await expect.poll(() => turns.length).toBe(2);
  expect(turns[1].messages).toHaveLength(3);
  expect(turns[1].messages[0].content).toBe('Help me think this through');
  expect(
    await page.evaluate(() => ({
      local: { ...localStorage },
      session: { ...sessionStorage },
    })),
  ).toEqual({ local: {}, session: {} });
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Make room for a new perspective.' }),
  ).toBeVisible();
  await expect(page.getByText('Help me think this through')).toHaveCount(0);
  await expect(page.getByLabel('Your account')).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty(
    'scrollWidth',
    await page.locator('body').evaluate((el) => el.clientWidth),
  );
  await page.screenshot({
    path: `test-results/chat-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test('shows recoverable errors and renders untrusted assistant markup as text', async ({
  page,
}) => {
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({
      json: { user: { id: 'user', email: 'reader@example.test' } },
    }),
  );
  let attempts = 0;
  await page.route('**/api/chat/messages', (route) => {
    attempts++;
    return attempts === 1
      ? route.fulfill({ status: 503, json: { message: 'Unavailable' } })
      : route.fulfill({
          json: { answer: '<img src=x onerror=alert(1)> **Helpful**' },
        });
  });
  await page.goto('/');
  await page.getByRole('textbox').fill('Question');
  await page.getByRole('textbox').press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Helpful', { exact: true })).toBeVisible();
  await expect(page.locator('article img')).toHaveCount(0);
  await expect(page.getByText('Question', { exact: true })).toHaveCount(1);
});
test('renders registration, validates the password and returns to sign-in', async ({
  page,
}) => {
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({ json: { user: null } }),
  );
  await page.goto('/');
  await page
    .getByRole('button', { name: 'New here? Create an account' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Create your account' }),
  ).toBeVisible();
  const name = page.getByLabel('Full name', { exact: true });
  await expect(name).toHaveAttribute('autocomplete', 'name');
  await name.fill('Test Reader');
  expect(
    await page
      .getByLabel('Password', { exact: true })
      .getAttribute('minlength'),
  ).toBe('8');
  await expect(page.getByText('Use at least 8 characters.')).toBeVisible();
  await page.getByLabel('Email address').fill('reader@example.test');
  const password = page.getByLabel('Password', { exact: true });
  await password.fill('1234567');
  expect(
    await password.evaluate(
      (input) => (input as HTMLInputElement).validity.tooShort,
    ),
  ).toBe(true);
  await password.fill('testpass');
  await page.route('**/api/auth/signup', (route) =>
    route.fulfill({
      status: 400,
      json: { message: 'Registration unavailable' },
    }),
  );
  const request = page.waitForRequest('**/api/auth/signup');
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click();
  expect((await request).postDataJSON()).toEqual({
    fullName: 'Test Reader',
    email: 'reader@example.test',
    password: 'testpass',
  });
  await expect(page.getByRole('alert')).toBeVisible();
  await page
    .getByRole('button', { name: 'Already have an account? Sign in' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Welcome back' }),
  ).toBeVisible();
});

test('logs out and unmounts the ephemeral chat', async ({ page }) => {
  let authenticated = true;
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({
      json: {
        user: authenticated
          ? { id: 'user', email: 'reader@example.test' }
          : null,
      },
    }),
  );
  await page.route('**/api/auth/logout', (route) => {
    authenticated = false;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/');
  await page.getByRole('textbox').fill('A temporary draft');
  await page.getByLabel('Your account').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(
    page.getByRole('heading', { name: 'Welcome back' }),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'Message OpenMind' }),
  ).toHaveCount(0);
});
