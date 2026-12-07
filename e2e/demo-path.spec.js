import { test, expect } from '@playwright/test';

// The demo story: pledge -> progress bar does NOT move -> coordinator confirms ->
// bar moves, urgency score drops, helper gets points.
test('pledge, confirm, then progress and points update', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reset demo data' }).click();
  await page.waitForLoadState('load');

  // Helper pledges 5 blankets
  await page.locator('#role').selectOption('helper');
  await page.goto('/needs/need-1');
  const blanketsBar = page.getByRole('progressbar', { name: /^Blankets:/ });
  await expect(blanketsBar).toHaveAttribute('aria-label', 'Blankets: 6 of 30 confirmed');
  const scoreBefore = Number((await page.locator('h1 + span').innerText()).split('·')[1]);

  await page.getByRole('button', { name: 'Pledge' }).first().click();
  await page.locator('#qty').fill('5');
  await page.getByRole('dialog').getByRole('button', { name: 'Pledge' }).click();
  await expect(page.getByText('9 on the way')).toBeVisible();
  // A promise is not a delivery: confirmed count unchanged
  await expect(blanketsBar).toHaveAttribute('aria-label', 'Blankets: 6 of 30 confirmed');

  // Profile: 0 points, 1 on the way
  await page.getByRole('link', { name: 'My profile' }).click();
  await expect(page.getByText('0 impact points')).toBeVisible();
  await expect(page.getByText('On the way, not counted yet (1)')).toBeVisible();

  // Coordinator confirms receipt
  await page.locator('#role').selectOption('coordinator');
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await page.locator('li', { hasText: '5 pcs · Blankets' }).getByRole('button', { name: /Confirm received/ }).click();
  await expect(page.getByRole('status')).toContainText('earned 50 points');

  // Progress moved and score dropped
  await page.goto('/needs/need-1');
  await expect(blanketsBar).toHaveAttribute('aria-label', 'Blankets: 11 of 30 confirmed');
  const scoreAfter = Number((await page.locator('h1 + span').innerText()).split('·')[1]);
  expect(scoreAfter).toBeLessThan(scoreBefore);

  // Points added only now
  await page.locator('#role').selectOption('helper');
  await page.getByRole('link', { name: 'My profile' }).click();
  await expect(page.getByText('50 impact points')).toBeVisible();
});

test('duplicate need goes to the moderator queue', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reset demo data' }).click();
  await page.waitForLoadState('load');
  await page.locator('#role').selectOption('coordinator');
  await page.getByRole('link', { name: 'Post need' }).click();
  await page.getByLabel('Organisation').selectOption({ label: 'Banyan Lane Night Shelter' });
  await page.getByLabel('Title').fill('Kambal chahiye');
  await page.getByLabel('Category').selectOption('clothing');
  await page.getByLabel('Item 1 name').fill('kambal');
  await page.getByLabel('Item 1 quantity').fill('20');
  await page.getByRole('button', { name: 'Check and publish' }).click();
  await expect(page.getByText('Sent to a moderator for review')).toBeVisible();

  await page.locator('#role').selectOption('moderator');
  await page.getByRole('link', { name: 'Review' }).click();
  await expect(page.getByText(/Looks like a duplicate of "Blankets for cold nights"/)).toBeVisible();
});
