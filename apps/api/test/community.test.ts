import { describe, expect, it } from 'vitest';
import { json, makeTestApp } from './helpers';

const item = (name = 'Qwzx bowl', kcal = 110) => ({
  name,
  emoji: '🥣',
  per100g: { kcal, proteinG: 4, carbsG: 18, fatG: 2.4 },
  unit: 'bowl',
  gramsPerUnit: 200,
});
type Community = Record<string, { users: number; published: boolean; name: string }>;

describe('POST /api/foods/contribute', () => {
  it('shares a food as soon as one user logs it, counting each user once', async () => {
    const { call, store } = makeTestApp();
    const send = (uid: string) => call('POST', '/api/foods/contribute', { items: [item()] }, uid);
    const community = () => store.dump().community as Community;

    expect(await json(await send('alice'))).toEqual({ counted: 1 });
    expect(community()['qwzx-bowl']).toMatchObject({ users: 1, published: true });
    expect(await json(await send('alice'))).toEqual({ counted: 0 });
    await send('bob');
    expect(community()['qwzx-bowl']).toMatchObject({ users: 2, published: true });
    await send('carol');
    expect(community()['qwzx-bowl']).toMatchObject({ users: 3, published: true });
  });

  it('never stores personal names, impossible numbers or foods already in the table', async () => {
    const { call, store } = makeTestApp();
    const res = await call('POST', '/api/foods/contribute', {
      items: [
        item('Mom’s dal tadka'),
        item('my shake'),
        item('Roti'),
        { ...item('Blorp curry'), per100g: { kcal: 40, proteinG: 30, carbsG: 30, fatG: 30 } },
      ],
    });
    expect(await json(res)).toEqual({ counted: 0 });
    expect(store.dump().community).toEqual({});
  });

  it('stores nothing that identifies the user', async () => {
    const { call, store } = makeTestApp();
    await call('POST', '/api/foods/contribute', { items: [item()] }, 'alice');
    expect(JSON.stringify(store.dump().community)).not.toContain('alice');
  });

  it('needs sign-in, a valid body and stays within the daily cap', async () => {
    const { call } = makeTestApp({ env: { FOODS_USER_DAILY_LIMIT: '2' } });
    const body = { items: [item()] };
    expect((await call('POST', '/api/foods/contribute', body, null)).status).toBe(401);
    expect((await call('POST', '/api/foods/contribute', { items: [] })).status).toBe(400);
    expect((await call('POST', '/api/foods/contribute', body)).status).toBe(200);
    expect((await call('POST', '/api/foods/contribute', body)).status).toBe(200);
    expect((await call('POST', '/api/foods/contribute', body)).status).toBe(429);
  });
});
