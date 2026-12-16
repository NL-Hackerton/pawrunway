import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@vercel/blob', () => ({ list: vi.fn(), put: vi.fn() }));

import { list, put } from '@vercel/blob';
import { createHandler, RateState } from '../server/checkout';
import { WindowLimiter, type Handler, type HttpRequest } from '../server/http';
import {
  aggregate,
  createLedgerHandler,
  encodePathname,
  getAggregate,
  LEDGER_PREFIX,
  parsePathname,
  resetLedgerCache,
  writeRecord,
  type LedgerRecord,
} from '../server/ledger';
import { contributionsFor } from '../src/listings';
import type { SharedLedger } from '../src/sharedLedger';
import type { Donation } from '../src/store';

const listMock = vi.mocked(list);
const putMock = vi.mocked(put);

const rec = (over: Partial<LedgerRecord> = {}): LedgerRecord => ({
  ts: 1_780_000_000_000,
  petId: 'demo-004',
  amountRm: 25,
  matchedRm: 25,
  feeCents: 38,
  method: 'ewallet',
  recurring: false,
  receiptId: 'SIM-00AA11BB22CC',
  ...over,
});

function listing(records: LedgerRecord[]) {
  return { blobs: records.map((r) => ({ pathname: encodePathname(r) })), hasMore: false, cursor: undefined } as unknown as Awaited<
    ReturnType<typeof list>
  >;
}

async function call(handler: Handler, req: Partial<HttpRequest>) {
  const out = { status: 0, headers: {} as Record<string, string>, body: {} as Record<string, unknown> };
  await handler(
    { method: 'GET', headers: { 'x-forwarded-for': '198.51.100.9', 'content-type': 'application/json' }, ...req },
    {
      statusCode: 0,
      setHeader(k, v) {
        out.headers[k.toLowerCase()] = v;
      },
      end(b) {
        out.status = this.statusCode;
        out.body = b ? JSON.parse(b) : {};
      },
    },
  );
  return out;
}

beforeEach(() => {
  resetLedgerCache();
  listMock.mockReset();
  putMock.mockReset();
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test_only';
});
afterEach(() => {
  delete process.env.BLOB_READ_WRITE_TOKEN;
});

describe('pathname encoding', () => {
  it('round-trips a record through the blob pathname', () => {
    const r = rec({ petId: 'c-abc123def', recurring: true, method: 'fpx', amountRm: 150, matchedRm: 0, feeCents: 125 });
    const p = encodePathname(r);
    expect(p).toBe(`${LEDGER_PREFIX}1780000000000_c-abc123def_150_0_125_fpx_1_SIM-00AA11BB22CC.json`);
    expect(parsePathname(p)).toEqual(r);
  });

  it.each([
    'ledger/v1/1_demo-004_25_26_38_ewallet_0_SIM-00AA11BB22CC.json', // matched > amount
    'ledger/v2/1_demo-004_25_0_38_ewallet_0_SIM-00AA11BB22CC.json',
    'ledger/v1/1_DEMO-004_25_0_38_ewallet_0_SIM-00AA11BB22CC.json',
    'ledger/v1/1_demo-004_25_0_38_bitcoin_0_SIM-00AA11BB22CC.json',
    'ledger/v1/1_demo-004_25_0_38_ewallet_0_SIM-00aa11bb22cc.json',
    'ledger/v1/1_demo-004_25_0_38_ewallet_0_SIM-00AA11BB22CC.json.bak',
  ])('rejects %s', (p) => {
    expect(parsePathname(p)).toBeNull();
  });

  it('refuses ids outside the shareable patterns', () => {
    expect(() => encodePathname(rec({ petId: 'abc-12' }))).toThrow();
  });
});

describe('aggregation', () => {
  it('totals per pet, pool use, recent order and receipt de-duplication', () => {
    const a = aggregate(
      [
        rec({ ts: 1, receiptId: 'SIM-000000000001', amountRm: 50, matchedRm: 50, feeCents: 75 }),
        rec({ ts: 3, receiptId: 'SIM-000000000003', petId: 'demo-010', amountRm: 200, matchedRm: 0, feeCents: 125, method: 'fpx' }),
        rec({ ts: 2, receiptId: 'SIM-000000000002', amountRm: 10, matchedRm: 10, feeCents: 130, method: 'card' }),
        rec({ ts: 1, receiptId: 'SIM-000000000001', amountRm: 50, matchedRm: 50, feeCents: 75 }),
      ],
      99,
    );
    expect(a.totals).toEqual({ donations: 3, grossRm: 260, matchedRm: 60, feesRm: 3.3, netRm: 316.7 });
    expect(a.pool.usedRm).toBe(60);
    expect(a.pool.balanceRm).toBe(a.pool.sizeRm - 60);
    expect(a.perPet['demo-004']).toEqual({ receivedRm: 60, matchedRm: 60, feesRm: 2.05, count: 2 });
    expect(a.recent.map((r) => r.ts)).toEqual([3, 2, 1]);
    expect(a.newestTs).toBe(3);
  });
});

describe('shared store access', () => {
  it('reports shared:false when the token is missing', async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    expect(await getAggregate()).toEqual({ shared: false, reason: expect.any(String) });
    expect(await writeRecord(rec())).toBe(false);
    expect(listMock).not.toHaveBeenCalled();
  });

  it('paginates the listing and caches the aggregate for 30 s', async () => {
    listMock
      .mockResolvedValueOnce({ ...listing([rec()]), hasMore: true, cursor: 'c1' })
      .mockResolvedValueOnce(listing([rec({ receiptId: 'SIM-0000000000FF', ts: 5 })]))
      .mockResolvedValueOnce(listing([]));
    const a = await getAggregate(1000);
    expect(a.shared && a.totals.donations).toBe(2);
    expect(listMock.mock.calls[1][0]).toMatchObject({ prefix: LEDGER_PREFIX, cursor: 'c1' });
    await getAggregate(20_000);
    expect(listMock).toHaveBeenCalledTimes(2);
    const later = await getAggregate(32_000);
    expect(listMock).toHaveBeenCalledTimes(3);
    expect(later.shared && later.totals.donations).toBe(0);
  });

  it('falls back to shared:false when listing fails', async () => {
    listMock.mockRejectedValueOnce(new Error('BlobServiceNotAvailable'));
    expect(await getAggregate()).toMatchObject({ shared: false });
  });

  it('writes a private blob and merges it into this instance cache', async () => {
    listMock.mockResolvedValueOnce(listing([]));
    putMock.mockResolvedValueOnce({} as Awaited<ReturnType<typeof put>>);
    await getAggregate(1000);
    expect(await writeRecord(rec(), 2000)).toBe(true);
    const [pathname, body, opts] = putMock.mock.calls[0];
    expect(pathname).toBe(encodePathname(rec()));
    expect(JSON.parse(String(body))).toEqual(rec());
    expect(opts).toMatchObject({ access: 'private', addRandomSuffix: false, allowOverwrite: false });
    const a = await getAggregate(3000);
    expect(a.shared && a.totals.donations).toBe(1);
    expect(listMock).toHaveBeenCalledTimes(1);
  });

  it('gives up on a hanging write after 1.5 s', async () => {
    putMock.mockImplementationOnce(() => new Promise(() => {}));
    const t0 = Date.now();
    expect(await writeRecord(rec())).toBe(false);
    expect(Date.now() - t0).toBeLessThan(2500);
  });
});

describe('checkout writes approved gifts to the shared ledger', () => {
  const body = (over: Record<string, unknown> = {}) => ({
    petId: 'demo-004',
    amount: 25,
    currency: 'MYR',
    method: 'card',
    cardToken: 'tok_test_4242',
    recurring: false,
    scenario: 'auto',
    matchRm: 25,
    client: { fingerprint: 'device1234', elapsedMs: 60_000 },
    ...over,
  });

  it('clamps the match to the shared pool and never stores IP, fingerprint or card token', async () => {
    // 2,990 of the RM3,000 pool already used
    listMock.mockResolvedValueOnce(listing([rec({ amountRm: 2990, matchedRm: 2990, receiptId: 'SIM-0000000000AA' })]));
    putMock.mockResolvedValueOnce({} as Awaited<ReturnType<typeof put>>);
    const r = await call(createHandler(new RateState(), () => 1_780_000_000_000), { method: 'POST', body: body() });
    expect(r.body).toMatchObject({ status: 'approved', matched_rm: 10, shared: true, ledger_ts: 1_780_000_000_000 });
    const [pathname, stored] = putMock.mock.calls[0];
    expect(pathname).toMatch(/_demo-004_25_10_175_card_0_SIM-[0-9A-F]{12}\.json$/);
    for (const secret of ['198.51.100.9', 'device1234', 'tok_test_4242']) {
      expect(pathname).not.toContain(secret);
      expect(String(stored)).not.toContain(secret);
    }
  });

  it('still approves with shared:false when the blob write fails', async () => {
    listMock.mockResolvedValueOnce(listing([]));
    putMock.mockRejectedValueOnce(new Error('BlobServiceRateLimited'));
    const r = await call(createHandler(new RateState()), { method: 'POST', body: body({ matchRm: 999 }) });
    expect(r.body).toMatchObject({ status: 'approved', shared: false, matched_rm: 25 });
    expect(r.body.ledger_ts).toBeUndefined();
  });

  it('does not write declined, blocked or non-shareable gifts', async () => {
    listMock.mockResolvedValue(listing([]));
    const h = createHandler(new RateState());
    const declined = await call(h, { method: 'POST', body: body({ scenario: 'declined' }) });
    expect(declined.body).toMatchObject({ status: 'declined', shared: false, matched_rm: 0 });
    const odd = await call(h, {
      method: 'POST',
      body: body({ petId: 'xyz-123', method: 'ewallet', cardToken: undefined, client: { fingerprint: 'device5678', elapsedMs: 60_000 } }),
    });
    expect(odd.body).toMatchObject({ status: 'approved', shared: false });
    expect(putMock).not.toHaveBeenCalled();
  });

  it('rejects a malformed matchRm', async () => {
    const r = await call(createHandler(new RateState()), { method: 'POST', body: body({ matchRm: -1 }) });
    expect(r.status).toBe(400);
  });
});

describe('GET /api/ledger', () => {
  it('returns the aggregate with CDN caching', async () => {
    listMock.mockResolvedValueOnce(listing([rec()]));
    const r = await call(createLedgerHandler(), {});
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ shared: true, totals: { donations: 1 }, perPet: { 'demo-004': { count: 1 } } });
    expect(r.headers['cache-control']).toContain('s-maxage');
  });

  it('returns shared:false (not an error) when storage fails', async () => {
    listMock.mockRejectedValueOnce(new Error('down'));
    const r = await call(createLedgerHandler(), {});
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ shared: false });
    expect(r.headers['cache-control']).toBe('no-store');
  });

  it('rate-limits each IP to 60 requests per minute', async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    let t = 0;
    const h = createLedgerHandler(new WindowLimiter(60, 60_000), () => t);
    for (let i = 0; i < 60; i++) expect((await call(h, {})).status).toBe(200);
    expect((await call(h, {})).status).toBe(429);
    expect((await call(h, { headers: { 'x-forwarded-for': '203.0.113.1' } })).status).toBe(200);
    t = 61_000;
    expect((await call(h, {})).status).toBe(200);
  });

  it('rejects other methods', async () => {
    expect((await call(createLedgerHandler(), { method: 'POST' })).status).toBe(405);
  });
});

describe('client merge of shared and local records', () => {
  const shared: SharedLedger = {
    shared: true,
    updatedAt: 0,
    newestTs: 500,
    totals: { donations: 1, grossRm: 50, matchedRm: 50, feesRm: 0.75, netRm: 99.25 },
    pool: { sizeRm: 3000, usedRm: 50, balanceRm: 2950 },
    perPet: { 'demo-004': { receivedRm: 50, matchedRm: 50, feesRm: 0.75, count: 1 } },
    recent: [{ ts: 500, petId: 'demo-004', amountRm: 50, matchedRm: 50, feeCents: 75, method: 'ewallet', recurring: false, receiptId: 'SIM-AAAAAAAAAAAA' }],
  };
  const d = (over: Partial<Donation>): Donation => ({
    receiptId: 'SIM-BBBBBBBBBBBB',
    petId: 'demo-004',
    amount: 10,
    method: 'ewallet',
    recurring: false,
    feeRm: 0.15,
    netRm: 9.85,
    matchedRm: 0,
    t: 0,
    ...over,
  });

  it('counts each donation once', () => {
    const c = contributionsFor(
      [
        d({ receiptId: 'SIM-AAAAAAAAAAAA', amount: 50, shared: true, ledgerTs: 500 }), // in recent: already counted
        d({ receiptId: 'SIM-CCCCCCCCCCCC', shared: true, ledgerTs: 400 }), // older than newest shared record: counted
        d({ receiptId: 'SIM-DDDDDDDDDDDD', shared: true, ledgerTs: 900 }), // written after the cached aggregate: add
        d({ receiptId: 'SIM-EEEEEEEEEEEE', shared: false }), // never shared: add
      ],
      shared,
    );
    expect(c.reduce((s, x) => s + x.receivedRm, 0)).toBe(70);
  });

  it('uses only local donations without a shared ledger', () => {
    expect(contributionsFor([d({}), d({ receiptId: 'SIM-FFFFFFFFFFFF' })], null)).toHaveLength(2);
  });
});
