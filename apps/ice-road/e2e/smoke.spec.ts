import { expect, test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const CHAIR = 'demo-chair';
const REQ = 'demo-req';

test('smoke: ice road renders with no console errors, lenses & list view work', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await openApp(page, '/', CHAIR);
  await expect(page.getByRole('img', { name: /Ice road cross-section/ })).toBeVisible();

  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Risk score/ }).click();
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByTestId('exceptions-table')).toBeVisible();
  expect(errors).toEqual([]);
});

test('AC2: request that overdraws weekly budget is blocked with points remaining', async ({ page }) => {
  await openApp(page, '/permit', REQ);
  await page.getByLabel('Title').fill('Heavy week-2 database migration');
  await page.getByLabel('Service').fill('reporting');
  await page.getByLabel('Depends on (comma-separated)').fill('');
  await page.getByLabel('Blast radius (1–5)').fill('5');
  await page.getByLabel('Customer impact (1–5)').fill('5');
  await page.getByLabel('Rollback class').selectOption('none');
  await page.getByLabel('Justification').fill('Needs to run in week 2');
  await page.getByRole('button', { name: 'Submit permit request' }).click();

  await expect(page.getByRole('alert').getByText(/pts left/i)).toBeVisible();
});

test('AC3: owner cannot vote on their own exception at Gatehouse', async ({ page }) => {
  await openApp(page, '/gatehouse', REQ);
  await page.getByRole('button', { name: /Approve/ }).first().click();
  await expect(page.getByRole('alert').getByText(/owner cannot vote on their own request/i)).toBeVisible();
});

test('AC4: window overlapping approved dependency is blocked and names the other exception', async ({ page }) => {
  await openApp(page, '/permit', REQ);
  await page.getByLabel('Title').fill('Checkout cache flush during payments failover');
  await page.getByLabel('Service').fill('checkout');
  await page.getByLabel('Depends on (comma-separated)').fill('payments');
  await page.getByLabel('Justification').fill('Testing dependency conflict');
  await page.getByRole('button', { name: 'Submit permit request' }).click();

  await expect(page.getByRole('alert').getByText(/Checkout tax table hotfix/i)).toBeVisible();
});

test('AC5: road and table show the same status and risk score per exception', async ({ page }) => {
  await openApp(page, '/', CHAIR);
  const trucks = page.locator('[data-testid^="road-truck-"]');
  const count = await trucks.count();
  expect(count).toBeGreaterThanOrEqual(10);

  const firstId = (await trucks.first().getAttribute('data-testid'))!.replace('road-truck-', '');
  const roadStatus = await trucks.first().getAttribute('data-status');
  const roadScore = await trucks.first().getAttribute('data-score');

  await page.getByRole('radio', { name: 'List' }).click();
  const row = page.getByTestId(`table-row-${firstId}`);
  await expect(row).toHaveAttribute('data-status', roadStatus!);
  await expect(row).toHaveAttribute('data-score', roadScore!);
});
