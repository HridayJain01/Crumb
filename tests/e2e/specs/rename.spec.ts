import { expect, test } from './fixtures';
import { describeMeal, onboard, zoneForLocalHour } from './helpers';

test.use({ timezoneId: zoneForLocalHour(13) });

test('rename a suggested item and find it again as one of your foods', async ({ page }) => {
  await onboard(page);

  await test.step('rename an item on the review sheet', async () => {
    await describeMeal(page, 'two rotis and a bowl of dal');
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: /^Rename .*dal/i }).click();
    const input = sheet.getByRole('textbox', { name: /New name for/ });
    await input.fill('Mom’s dal tadka');
    if (process.env.SHOT_DIR)
      await page.screenshot({ path: `${process.env.SHOT_DIR}/3-rename.png` });
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet.getByText('Mom’s dal tadka', { exact: true })).toBeVisible();
    await expect(sheet.getByText(/Added to your foods/)).toBeVisible();
    if (process.env.SHOT_DIR)
      await page.screenshot({ path: `${process.env.SHOT_DIR}/4-renamed.png` });
    await page.getByRole('button', { name: /Looks right/ }).click();
    await expect(page.getByText(/Logged · ~[\d,]+ kcal/)).toBeVisible();
    await expect(page.getByText('Mom’s dal tadka').first()).toBeVisible();
  });

  await test.step('it is offered in one-tap and in food search', async () => {
    await page.getByRole('link', { name: 'Log' }).click();
    await expect(page.getByRole('button', { name: /Mom’s dal tadka/ })).toBeVisible();
    await page.getByRole('button', { name: 'Search foods' }).click();
    await page.getByRole('textbox', { name: 'Search foods' }).fill('tadka');
    const mine = page.getByRole('button', { name: /Mom’s dal tadka\s*Yours/ });
    await expect(mine).toBeVisible();
    if (process.env.SHOT_DIR)
      await page.screenshot({ path: `${process.env.SHOT_DIR}/5-search.png` });
    await mine.click();
    await expect(
      page.getByRole('dialog').getByText('Mom’s dal tadka', { exact: true }),
    ).toBeVisible();
  });
});
