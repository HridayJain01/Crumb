import { expect, test } from './fixtures';
import { currentUid, onboard, serverDocs, zoneForLocalHour } from './helpers';

// 10 am local: logging yesterday's dinner must not default to "breakfast" silently.
test.use({ timezoneId: zoneForLocalHour(10) });

test('log a meal for yesterday from the day view', async ({ page }) => {
  await onboard(page);

  await test.step('go back a day and start logging from there', async () => {
    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(page.getByRole('heading', { name: 'Yesterday', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\?date=\d{4}-\d{2}-\d{2}$/);
    await page.getByRole('button', { name: 'Type it' }).click();
    await expect(page.getByRole('heading', { name: 'What did you eat yesterday?' })).toBeVisible();
    await expect(page.getByText('Logging for Yesterday')).toBeVisible();
  });

  await test.step('the meal is saved on that day, as dinner, and the day view returns', async () => {
    await page.getByLabel('Describe your meal').fill('two rotis and a bowl of dal');
    await page.getByRole('button', { name: 'Analyze' }).click();
    const sheet = page.getByRole('dialog');
    await expect(page.getByRole('button', { name: /Looks right/ })).toBeVisible();
    await sheet
      .getByRole('button', { name: /Dinner/ })
      .first()
      .click();
    await page.getByRole('button', { name: /Looks right/ }).click();
    await expect(page.getByText(/Logged · ~[\d,]+ kcal/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Yesterday', exact: true })).toBeVisible();
    await expect(page.getByText(/roti/i).first()).toBeVisible();
  });

  await test.step('today stays empty and the server has the entry on yesterday', async () => {
    const yesterday = /\?date=(\d{4}-\d{2}-\d{2})/.exec(page.url())![1]!;
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
    // The empty-day heading; a time-of-day reminder can say "Nothing logged yet today" too.
    await expect(page.getByRole('heading', { name: 'Nothing logged yet' })).toBeVisible();

    const uid = await currentUid(page);
    await expect.poll(async () => (await serverDocs(page, `users/${uid}/entries`)).length).toBe(1);
    const [doc] = await serverDocs(page, `users/${uid}/entries`);
    const fields = doc!.fields as Record<string, { stringValue?: string }>;
    expect(fields.date!.stringValue).toBe(yesterday);
    expect(fields.mealType!.stringValue).toBe('dinner');
    // Stamped at a typical dinner time on that day, in the phone's own time zone.
    const local = await page.evaluate((iso) => {
      const d = new Date(iso);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }, fields.loggedAt!.stringValue!);
    expect(local).toBe(`${yesterday} 20:30`);
  });
});
