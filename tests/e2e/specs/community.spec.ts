import { expect, test } from './fixtures';
import { FIRESTORE, onboard, zoneForLocalHour } from './helpers';

test.use({ timezoneId: zoneForLocalHour(13) });

const str = (v: string) => ({ stringValue: v });
const num = (v: number) => ({ doubleValue: v });
const map = (o: Record<string, unknown>) => ({ mapValue: { fields: o } });

/** A food the server has shared (3 users logged it), written with emulator admin access. */
async function shareFood(
  request: import('@playwright/test').APIRequestContext,
  key: string,
  published: boolean,
) {
  const res = await request.patch(`${FIRESTORE}/communityFoods/${key}`, {
    headers: { Authorization: 'Bearer owner' },
    data: {
      fields: {
        key: str(key),
        name: str(published ? 'Qwzx bowl' : 'Vrnk bowl'),
        emoji: str('🥣'),
        per100g: map({ kcal: num(110), proteinG: num(4), carbsG: num(18), fatG: num(2.4) }),
        unit: str('bowl'),
        gramsPerUnit: num(200),
        users: { integerValue: published ? '3' : '2' },
        published: { booleanValue: published },
        createdAt: str('2026-12-09T08:00:00.000Z'),
        updatedAt: str('2026-12-09T08:00:00.000Z'),
      },
    },
  });
  expect(res.ok()).toBe(true);
}

test('foods shared by 3+ users show up in search for everyone', async ({ page }) => {
  await shareFood(page.request, 'qwzx-bowl', true);
  await shareFood(page.request, 'vrnk-bowl', false);
  await onboard(page);

  await page.getByRole('link', { name: 'Log' }).click();
  await page.getByRole('button', { name: 'Search foods' }).click();
  const search = page.getByRole('textbox', { name: 'Search foods' });

  await search.fill('vrnk');
  await expect(page.getByText(/Not in our list yet/)).toBeVisible();

  await search.fill('qwzx');
  const shared = page.getByRole('button', { name: /Qwzx bowl\s*Community/ });
  await expect(shared).toBeVisible();
  await shared.click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Qwzx bowl', { exact: true })).toBeVisible();
  await expect(sheet.getByText(/~2\d0 g|~200 g/)).toBeVisible();
});
