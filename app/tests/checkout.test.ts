import { describe, expect, it } from 'vitest';
import { createHandler, RateState } from '../server/checkout';
import type { Handler as CheckoutHandler, HttpRequest, HttpResponse } from '../server/http';

interface Captured {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

async function call(handler: CheckoutHandler, req: Partial<HttpRequest>): Promise<Captured> {
  const out: Captured = { status: 0, headers: {}, body: {} };
  const res: HttpResponse = {
    statusCode: 0,
    setHeader(name, value) {
      out.headers[name.toLowerCase()] = value;
    },
    end(body) {
      out.status = this.statusCode;
      out.body = body ? JSON.parse(body) : {};
    },
  };
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '203.0.113.7', 'content-type': 'application/json' }, ...req }, res);
  return out;
}

const good = (over: Record<string, unknown> = {}) => ({
  petId: 'demo-004',
  amount: 25,
  currency: 'MYR',
  method: 'ewallet',
  recurring: false,
  scenario: 'auto',
  client: { fingerprint: 'device1234', elapsedMs: 45_000 },
  ...over,
});

describe('api/checkout handler', () => {
  it('GET reports the version', async () => {
    const r = await call(createHandler(), { method: 'GET' });
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
    expect(typeof r.body.version).toBe('string');
  });

  it('approves an ordinary donation with fees and a SIM receipt', async () => {
    const r = await call(createHandler(new RateState()), { body: good() });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('approved');
    expect(String(r.body.receiptId)).toMatch(/^SIM-[0-9A-F]{12}$/);
    expect(r.body.fees).toEqual({ gateway_rm: 0.38, net_rm: 24.62, route: 'ewallet' });
    expect(r.headers['cache-control']).toBe('no-store');
  });

  it('accepts a JSON string body', async () => {
    const r = await call(createHandler(new RateState()), { body: JSON.stringify(good({ amount: 150, method: 'fpx' })) });
    expect(r.body.status).toBe('approved');
    expect(r.body.fees).toMatchObject({ gateway_rm: 1.25, route: 'fpx' });
  });

  it('simulates a bank decline', async () => {
    const r = await call(createHandler(new RateState()), { body: good({ scenario: 'declined' }) });
    expect(r.body.status).toBe('declined');
    expect((r.body.risk as { reasons: string[] }).reasons[0]).toMatch(/Simulated bank decline/);
  });

  it('blocks rapid repeated small payments from one network with reasons', async () => {
    let t = 1_000_000;
    const handler = createHandler(new RateState(), () => (t += 5_000));
    const statuses: string[] = [];
    let last: Captured | undefined;
    for (let i = 0; i < 7; i++) {
      last = await call(handler, {
        body: good({ amount: 5, method: 'card', cardToken: `tok_card_${i}`, client: { fingerprint: 'botdevice01', elapsedMs: 1500 } }),
      });
      statuses.push(String(last.body.status));
    }
    expect(statuses.at(-1)).toBe('blocked');
    expect(statuses).toContain('blocked');
    const reasons = (last!.body.risk as { reasons: string[] }).reasons.join(' | ');
    expect(reasons).toMatch(/payment attempts from this network|different cards on this device|Risk score/);
  });

  const card = (i: number, over: Record<string, unknown> = {}) =>
    good({ method: 'card', cardToken: 'tok_test_4242', client: { fingerprint: `device-${i}xyz`, elapsedMs: 60_000 }, ...over });

  it('limits card attempts per IP and forgets them after the 10-minute window', async () => {
    let t = 0;
    const handler = createHandler(new RateState(), () => t);
    const statuses: string[] = [];
    for (let i = 0; i < 6; i++) {
      t += 1000;
      statuses.push(String((await call(handler, { body: card(i) })).body.status));
    }
    expect(statuses.slice(0, 5)).toEqual(['approved', 'approved', 'approved', 'approved', 'approved']);
    expect(statuses[5]).toBe('blocked');
    t += 11 * 60 * 1000;
    expect((await call(handler, { body: card(99) })).body.status).toBe('approved');
  });

  it('does not count approved wallet/FPX gifts toward the attempt limit, but caps gifts per network at 10 per 10 min', async () => {
    let t = 0;
    const handler = createHandler(new RateState(), () => (t += 1000));
    const statuses: string[] = [];
    let last: Captured | undefined;
    for (let i = 0; i < 11; i++) {
      last = await call(handler, {
        body: good({ method: i % 2 ? 'fpx' : 'ewallet', amount: 30 + i, client: { fingerprint: `donor-${i}abc`, elapsedMs: 90_000 } }),
      });
      statuses.push(String(last.body.status));
    }
    expect(statuses.slice(0, 10).every((s) => s === 'approved')).toBe(true);
    expect(statuses[10]).toBe('blocked');
    expect((last!.body.risk as { reasons: string[] }).reasons[0]).toMatch(/Too many gifts from this network\/device in 10 minutes/);
    t += 10 * 60 * 1000;
    expect((await call(handler, { body: good({ client: { fingerprint: 'donor-xyz99', elapsedMs: 90_000 } }) })).body.status).toBe('approved');
  });

  it('caps gifts per device at 10 per 10 min across networks', async () => {
    let t = 0;
    const handler = createHandler(new RateState(), () => (t += 1000));
    const statuses: string[] = [];
    for (let i = 0; i < 11; i++) {
      const r = await call(handler, { headers: { 'x-forwarded-for': `192.0.2.${i}`, 'content-type': 'application/json' }, body: good() });
      statuses.push(String(r.body.status));
    }
    expect(statuses.filter((s) => s === 'approved')).toHaveLength(10);
    expect(statuses[10]).toBe('blocked');
  });

  it('caps the match at RM100 per gift and RM200 per network per day', async () => {
    let t = 0;
    const handler = createHandler(new RateState(), () => t);
    const gift = (i: number) =>
      call(handler, { body: good({ amount: 500, method: 'fpx', matchRm: 500, client: { fingerprint: `matcher-${i}`, elapsedMs: 90_000 } }) });
    const matched: unknown[] = [];
    for (let i = 0; i < 3; i++) {
      t += 60_000;
      matched.push((await gift(i)).body.matched_rm);
    }
    expect(matched).toEqual([100, 100, 0]);
    t += 24 * 60 * 60 * 1000;
    expect((await gift(9)).body.matched_rm).toBe(100);
  });

  it('keeps the attack demo in separate counters so the visitor can still donate', async () => {
    let t = 0;
    const handler = createHandler(new RateState(), () => (t += 500));
    const burst: string[] = [];
    for (let i = 0; i < 8; i++) {
      const r = await call(handler, {
        body: good({
          amount: 5,
          method: 'card',
          scenario: 'attack-demo',
          cardToken: `tok_burst_${i}abc`,
          client: { fingerprint: 'burstdevice1', elapsedMs: 1500 },
        }),
      });
      burst.push(String(r.body.status));
    }
    expect(burst).toContain('blocked');
    const real = await call(handler, { body: card(1) });
    expect(real.body.status).toBe('approved');
  });

  it('explains dwell time without overstating it', async () => {
    const r = await call(createHandler(new RateState()), {
      body: card(1, { amount: 5, cardToken: 'tok_test_0005', client: { fingerprint: 'slowdevice1', elapsedMs: 20_000 } }),
    });
    expect((r.body.risk as { reasons: string[] }).reasons.join(' ')).not.toMatch(/very fast checkout/);
  });

  it('rejects a non-JSON content type with 415', async () => {
    const r = await call(createHandler(new RateState()), { headers: { 'content-type': 'text/plain' }, body: JSON.stringify(good()) });
    expect(r.status).toBe(415);
  });

  it.each([
    ['amount below minimum', good({ amount: 4 })],
    ['amount above maximum', good({ amount: 5001 })],
    ['fractional amount', good({ amount: 10.5 })],
    ['amount as string', good({ amount: '25' })],
    ['unknown method', good({ method: 'bitcoin' })],
    ['bad petId', good({ petId: '../etc/passwd' })],
    ['wrong currency', good({ currency: 'USD' })],
    ['bad scenario', good({ scenario: 'free-money' })],
    ['missing client', good({ client: undefined })],
    ['negative elapsedMs', good({ client: { fingerprint: 'device1234', elapsedMs: -1 } })],
    ['elapsedMs over one hour', good({ client: { fingerprint: 'device1234', elapsedMs: 3_600_001 } })],
    ['card without cardToken', good({ method: 'card' })],
    ['not an object', 'null'],
    ['invalid JSON', '{nope'],
  ])('rejects %s with 400 and a message', async (_name, body) => {
    const r = await call(createHandler(new RateState()), { body });
    expect(r.status).toBe(400);
    expect(typeof r.body.error).toBe('string');
  });

  it('rejects other methods with 405', async () => {
    const r = await call(createHandler(), { method: 'DELETE' });
    expect(r.status).toBe(405);
  });
});
