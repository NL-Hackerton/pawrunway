import { expect, test, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';

// vite preview does not serve /api/*: by default the shared ledger reports "not configured", as it does without
// Blob storage. Tests that need the shared ledger register their own route (later routes take precedence).
test.beforeEach(async ({ page }) => {
  await page.route('**/api/ledger', (r) => r.fulfill({ json: { shared: false, reason: 'Shared ledger storage is not configured.' } }));
});

const demoPets = JSON.parse(readFileSync(resolve(__dirname, '../public/data/demo_pets.json'), 'utf8')) as { id: string; raised_rm: number }[];

function sharedLedger() {
  return {
    shared: true,
    updatedAt: 1_780_000_000_000,
    newestTs: 1_780_000_000_000,
    truncated: false,
    totals: { donations: 2, grossRm: 600, matchedRm: 100, feesRm: 6.25, netRm: 693.75 },
    pool: { sizeRm: 3000, usedRm: 100, balanceRm: 2900 },
    perPet: {
      'demo-004': { receivedRm: 500, matchedRm: 100, feesRm: 5, count: 1 },
      'demo-010': { receivedRm: 100, matchedRm: 0, feesRm: 1.25, count: 1 },
    },
    recent: [
      { ts: 1_780_000_000_000, petId: 'demo-010', amountRm: 100, matchedRm: 0, feeCents: 125, method: 'fpx', recurring: false, receiptId: 'SIM-0000000000B2' },
      { ts: 1_779_999_000_000, petId: 'demo-004', amountRm: 500, matchedRm: 100, feeCents: 500, method: 'card', recurring: false, receiptId: 'SIM-0000000000B1' },
    ],
  };
}

type Status = 'approved' | 'declined' | 'blocked';

/** Mock for the serverless checkout (vite preview does not serve /api). */
function mockCheckout(page: Page, status: Status, reasons: string[] = []) {
  const calls: Record<string, unknown>[] = [];
  return page
    .route('**/api/checkout', async (route: Route) => {
      const body = route.request().postDataJSON() as { amount: number };
      calls.push(body);
      const fee = Math.round(body.amount * 0.015 * 100) / 100;
      await route.fulfill({
        json: {
          status,
          receiptId: 'SIM-00AA11BB22CC',
          review: false,
          risk: { score: status === 'blocked' ? 0.97 : 0.02, reasons: reasons.length ? reasons : ['Low risk (score 0.02)'] },
          fees: { gateway_rm: fee, net_rm: status === 'approved' ? body.amount - fee : 0, route: 'ewallet' },
          synthetic: true,
        },
      });
    })
    .then(() => calls);
}

/** Collects console errors and uncaught page errors. */
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function openAdd(page: Page) {
  await page.goto('/#/add');
  await expect(page.getByTestId('live')).toBeVisible();
}

async function liveGoal(page: Page): Promise<string> {
  return (await page.getByTestId('live-goal').textContent()) ?? '';
}

test.describe('core flow', () => {
  test('home shows the feed, banner and two main actions', async ({ page }) => {
    const errors = trackErrors(page);
    const resp = await page.goto('/');
    expect(resp?.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(resp?.headers()['x-frame-options']).toBe('DENY');
    await expect(page.getByText('Demo: synthetic profiles, simulated payments.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sponsor a pet' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Add a pet (rescuers)' })).toBeVisible();
    await expect(page.getByTestId('feed').locator('li')).toHaveCount(36);
    await page.getByTestId('species-filter').selectOption('cat');
    await expect(page.getByTestId('feed').locator('li')).toHaveCount(18);
    expect(page.url()).toContain('species=cat');
    expect(errors).toEqual([]);
  });

  test('new profile -> prediction, goal, factors and tips shown live', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel('Name', { exact: true }).fill('Tester');
    const before = await liveGoal(page);
    await page.getByLabel('Age (months, 0–255)').fill('96');
    await page.getByLabel('Health', { exact: true }).selectOption('3');
    await expect(page.getByTestId('live-goal')).not.toHaveText(before);
    await expect(page.getByTestId('live').locator('.band')).toHaveCount(5);
    await expect(page.getByTestId('live').getByText(/P\(100\+ days\) \d/)).toBeVisible();
    await expect(page.getByTestId('live').locator('.factors li')).toHaveCount(3);
    await expect(page.getByText('Association in historical data, not a guarantee.')).toBeVisible();
    await expect(page.getByTestId('live').getByText('Treatment (health status)')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('pet page shows bands, goal breakdown, factors and simulated-payment label', async ({ page }) => {
    await page.goto('/#/pet/demo-004');
    await expect(page.getByRole('heading', { level: 1, name: 'Coco' })).toBeVisible();
    await expect(page.locator('.bands .band')).toHaveCount(5);
    await expect(page.getByText(/Total goal/)).toBeVisible();
    await expect(page.getByText(/assumed to be 150 days/)).toBeVisible();
    await expect(page.locator('.factors li')).toHaveCount(3);
    await expect(page.getByText('Simulated payment — no money moves.')).toBeVisible();
  });

  test('Bahasa Malaysia toggle translates the main UI', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('lang-toggle').click();
    await expect(page.getByRole('button', { name: 'Taja haiwan' })).toBeVisible();
    await expect(page.getByText('Demo: profil sintetik, bayaran simulasi.')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ms');
  });
});

test.describe('boundary inputs (no console errors, values clamped)', () => {
  const field = {
    age: 'Age (months, 0–255)',
    photos: 'Photos (0–30)',
    fee: 'Adoption fee, RM (0–3000)',
    qty: 'Animals in this listing (1–20)',
    desc: 'Description (any language)',
  };

  test('Age 0', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel(field.age).fill('0');
    await page.getByLabel(field.age).blur();
    await expect(page.getByLabel(field.age)).toHaveValue('0');
    await expect(page.getByTestId('live-goal')).toHaveText(/^RM[\d,]+$/);
    expect(errors).toEqual([]);
  });

  test('Age 255 (and 300 clamps to 255)', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel(field.age).fill('255');
    const at255 = await liveGoal(page);
    await page.getByLabel(field.age).fill('300');
    await expect(page.getByText('Adjusted to the allowed range 0–255.')).toBeVisible();
    await page.getByLabel(field.age).blur();
    await expect(page.getByLabel(field.age)).toHaveValue('255');
    expect(await liveGoal(page)).toBe(at255);
    expect(errors).toEqual([]);
  });

  test('Photo 0', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel(field.photos).fill('0');
    await page.getByLabel(field.photos).blur();
    await expect(page.getByLabel(field.photos)).toHaveValue('0');
    await expect(page.getByTestId('tips')).toContainText('Add photos (at least 5)');
    expect(errors).toEqual([]);
  });

  test('empty description', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel(field.desc).fill('some words here');
    await page.getByLabel(field.desc).fill('');
    await expect(page.getByTestId('word-count')).toHaveText('0 words');
    await expect(page.getByTestId('live-goal')).toHaveText(/^RM[\d,]+$/);
    expect(errors).toEqual([]);
  });

  test('Fee 3000 (and 99999 clamps to 3000)', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel(field.fee).fill('99999');
    await page.getByLabel(field.fee).blur();
    await expect(page.getByLabel(field.fee)).toHaveValue('3000');
    await expect(page.getByTestId('tips')).toContainText('Set the adoption fee to RM0');
    expect(errors).toEqual([]);
  });

  test('Quantity 20 (and 0 clamps to 1)', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel(field.qty).fill('20');
    await expect(page.getByTestId('live').getByText(/× 20$/).first()).toBeVisible();
    await page.getByLabel(field.qty).fill('0');
    await page.getByLabel(field.qty).blur();
    await expect(page.getByLabel(field.qty)).toHaveValue('1');
    expect(errors).toEqual([]);
  });

  test('non-numeric typed', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel(field.age).fill('24');
    const goal = await liveGoal(page);
    await page.getByLabel(field.age).fill('abc');
    await expect(page.getByText('Enter a number from 0 to 255.')).toBeVisible();
    await expect(page.getByLabel(field.age)).toHaveAttribute('aria-invalid', 'true');
    expect(await liveGoal(page)).toBe(goal);
    await page.getByLabel(field.age).blur();
    await expect(page.getByLabel(field.age)).toHaveValue('24');
    await page.getByLabel(field.fee).fill('-50');
    await page.getByLabel(field.fee).blur();
    await expect(page.getByLabel(field.fee)).toHaveValue('0');
    expect(errors).toEqual([]);
  });

  test('Malay and Chinese text description', async ({ page }) => {
    const errors = trackErrors(page);
    await openAdd(page);
    await page.getByLabel(field.desc).fill('Kucing comel ini sangat manja dan suka bermain dengan budak-budak. 这只猫很可爱');
    await expect(page.getByTestId('word-count')).toHaveText('11 words');
    await expect(page.getByTestId('live-goal')).toHaveText(/^RM[\d,]+$/);
    expect(errors).toEqual([]);
  });
});

test.describe('checkout', () => {
  test('approved donation is recorded in the ledger with matching', async ({ page }) => {
    const calls = await mockCheckout(page, 'approved');
    await page.goto('/');
    // pick an animal that currently has matching funds allocated
    const matched = page.getByTestId('feed').locator('li', { hasText: 'Match 1:1' }).first();
    const href = (await matched.locator('a').getAttribute('href')) ?? '';
    const petId = decodeURIComponent(href.replace('#/pet/', ''));
    await page.goto('/#/ledger');
    const row = page.getByTestId('ledger-table').locator(`tr[data-pet="${petId}"]`);
    const receivedBefore = Number((await row.locator('td').nth(0).textContent())?.replace(/,/g, ''));
    await page.goto(`/${href}`);
    await page.getByLabel('RM50').check();
    await expect(page.getByText(/A sponsor will match RM\d+ of this gift 1:1/)).toBeVisible();
    await page.getByTestId('pay').click();
    const result = page.getByTestId('checkout-result');
    await expect(result).toContainText('Approved (simulated). Receipt SIM-00AA11BB22CC.');
    await expect(result).toContainText(/Recorded in the ledger: RM49\.25 net \+ RM\d+ matched/);
    expect(calls[0]).toMatchObject({ petId, amount: 50, currency: 'MYR', method: 'ewallet', scenario: 'auto' });
    await page.goto('/#/ledger');
    await expect(page.getByTestId('donations-table')).toContainText('SIM-00AA11BB22CC');
    await expect(row.locator('td').nth(0)).toHaveText((receivedBefore + 50).toFixed(2));
    await expect(row.locator('td').nth(1)).not.toHaveText('0.00');
    await expect(page.getByTestId('pool-balance')).not.toContainText('Balance RM3,000 ');
  });

  test('declined by bank shows the reason and records nothing', async ({ page }) => {
    const calls = await mockCheckout(page, 'declined', ['Simulated bank decline (demo outcome selector)']);
    await page.goto('/#/pet/demo-001');
    await page.getByTestId('outcome').selectOption('declined');
    await page.getByTestId('pay').click();
    await expect(page.getByTestId('checkout-result')).toContainText('Declined by the bank (simulated).');
    await expect(page.getByTestId('checkout-result')).toContainText('Simulated bank decline');
    expect(calls[0]).toMatchObject({ scenario: 'declined' });
    await page.goto('/#/ledger');
    await expect(page.getByText('No simulated donations yet.')).toBeVisible();
  });

  test('blocked by abuse check shows reasons', async ({ page }) => {
    const calls = await mockCheckout(page, 'blocked', ['7 payment attempts from this network in 10 minutes (limit 5)']);
    await page.goto('/#/pet/demo-001');
    await page.getByTestId('outcome').selectOption('burst');
    await page.getByTestId('pay').click();
    await expect(page.getByTestId('checkout-result').locator('.burst li')).toHaveCount(6);
    expect(calls.every((c) => c.scenario === 'attack-demo' && c.method === 'card' && typeof c.cardToken === 'string')).toBe(true);
    const result = page.getByTestId('checkout-result');
    await expect(result).toContainText('Blocked by the abuse check.');
    await expect(result).toContainText('7 payment attempts from this network');
    await expect(result.locator('.burst li')).toHaveCount(6);
  });

  test('card method shows live fee and net', async ({ page }) => {
    await page.goto('/#/pet/demo-002');
    await page.getByLabel('RM10', { exact: true }).check();
    await page.getByRole('radio', { name: /^Card/ }).check();
    await expect(page.getByTestId('fee-line')).toContainText('Gateway fee RM1.30 · net to animal RM8.70');
    await page.getByRole('radio', { name: /^FPX/ }).check();
    await expect(page.getByTestId('fee-line')).toContainText('Gateway fee RM1.25');
  });

  test('API failure shows unavailable state; predictions still work', async ({ page }) => {
    await page.route('**/api/checkout', (r) => r.fulfill({ status: 503, body: 'down' }));
    await page.goto('/#/pet/demo-003');
    await page.getByTestId('pay').click();
    await expect(page.getByTestId('checkout-result')).toContainText('Payment service unavailable — predictions still work.');
    await expect(page.locator('.bands .band')).toHaveCount(5);
    await page.goto('/#/ledger');
    await expect(page.getByText('No simulated donations yet.')).toBeVisible();
  });

  test('API timeout after 5 s shows unavailable state', async ({ page }) => {
    await page.route('**/api/checkout', async () => {
      await sleep(8000);
    });
    await page.goto('/#/pet/demo-003');
    await page.getByTestId('pay').click();
    await expect(page.getByTestId('checkout-result')).toContainText('Payment service unavailable', { timeout: 7000 });
  });
});

test.describe('resilience and sharing', () => {
  test('blocked localStorage: app still works in memory', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    const errors = trackErrors(page);
    await mockCheckout(page, 'approved');
    await page.goto('/');
    await expect(page.getByTestId('feed').locator('li')).toHaveCount(36);
    await page.goto('/#/add');
    await page.getByLabel('Name', { exact: true }).fill('Memo');
    await page.getByTestId('publish').click();
    await expect(page.getByTestId('published')).toBeVisible();
    await page.goto('/#/pet/demo-005');
    await page.getByTestId('pay').click();
    await expect(page.getByTestId('checkout-result')).toContainText('Approved');
    await page.getByRole('link', { name: 'Ledger' }).click();
    await expect(page.getByText(/Browser storage is blocked/)).toBeVisible();
    await expect(page.getByTestId('donations-table')).toContainText('SIM-00AA11BB22CC');
    expect(errors).toEqual([]);
  });

  test('share link round-trip opens the same campaign on another device', async ({ page, browser }) => {
    await openAdd(page);
    await page.getByLabel('Name', { exact: true }).fill('Bunga');
    await page.getByLabel('Species', { exact: true }).selectOption('2');
    await page.getByLabel('Age (months, 0–255)').fill('30');
    await page.getByLabel('Description (any language)').fill('Kucing betina yang tenang, sudah biasa dengan kucing lain.');
    const goal = await liveGoal(page);
    await page.getByTestId('publish').click();
    const url = await page.getByTestId('share-url').inputValue();
    expect(url).toMatch(/#\/c\/[A-Za-z0-9_-]+$/);
    await expect(page.getByTestId('embed')).toHaveValue(/<script src=".*\/widget\.js" data-profile='/);

    const other = await browser.newContext();
    const p2 = await other.newPage();
    await p2.goto(url);
    await expect(p2.getByRole('heading', { level: 1, name: 'Bunga' })).toBeVisible();
    await expect(p2.getByTestId('goal')).toHaveText(goal);
    await expect(p2.getByText('Shared campaign (stored in the link)')).toBeVisible();
    await other.close();

    await page.goto('/');
    await expect(page.getByTestId('feed')).toContainText('Bunga');
  });

  test('damaged share link shows a friendly error', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/#/c/eyJ2IjoxLCJmIjp7fQ');
    await expect(page.getByTestId('campaign-invalid')).toBeVisible();
    await page.goto('/#/c/%%%');
    await expect(page.getByTestId('campaign-invalid')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('widget renders on the partner test page', async ({ page }) => {
    const errors = trackErrors(page);
    // runs under the production CSP (vite preview applies the vercel.json page headers); violations would log errors
    const resp = await page.goto('/widget-demo.html');
    expect(resp?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
    await expect(page.getByText('Test page — not PetFinder.my', { exact: false })).toBeVisible();
    const cards = page.locator('.pawrunway-widget');
    await expect(cards).toHaveCount(2);
    await expect(cards.first().getByText("Help fund Coco's care")).toBeVisible();
    await expect(cards.first().getByRole('link', { name: 'Sponsor on PawRunway' })).toHaveAttribute('href', /#\/pet\/demo-004$/);
    await expect(cards.nth(1).getByRole('link', { name: 'Sponsor on PawRunway' })).toHaveAttribute('href', /#\/c\//);
    expect(errors).toEqual([]);
  });

  test('cost calculator scales with MAU and keeps state in the URL', async ({ page }) => {
    await page.goto('/#/costs?mau=5000&scenario=optimistic');
    await expect(page.getByText('Monthly active users: 5,000')).toBeVisible();
    await expect(page.getByTestId('cost-stats')).toContainText('RM0 (runs in the visitor’s browser)');
    // gzip level 9 of stay_model.json, the notebook's measurement
    const kb = Math.round(gzipSync(readFileSync(resolve(__dirname, '../public/model/stay_model.json')), { level: 9 }).length / 1024);
    await expect(page.getByTestId('model-size')).toContainText(`${kb} KB gzip (level 9`);
  });

  test('costs page uses the notebook gzip size and shows the visit-rate sensitivity table', async ({ page }) => {
    await page.route('**/model/meta.json', async (route) => {
      const meta = await (await route.fetch()).json();
      meta.model_gzip_kb = 106;
      meta.metrics.visit_sensitivity = [
        { 'visit rate': 0.05, 'gross RM/month (median)': 400, 'platform+fees share': 0.25 },
        { 'visit rate': 0.3, 'gross RM/month (median)': 2400, 'platform+fees share': 0.05 },
      ];
      await route.fulfill({ json: meta });
    });
    await page.goto('/#/costs');
    await expect(page.getByTestId('model-size')).toContainText('106 KB gzip');
    await expect(page.getByRole('heading', { name: 'Sensitivity to the visit rate (base scenario)' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'platform+fees share' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'payment fees RM (mean)' })).toBeVisible();
  });

  test('model card shows metrics and limitations', async ({ page }) => {
    await page.goto('/#/model');
    await expect(page.getByRole('heading', { name: 'Model comparison' })).toBeVisible();
    await expect(page.getByText('M1 LightGBM (deployable)').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Limitations' })).toBeVisible();
  });
});

test.describe('shared ledger', () => {
  test('uses all-visitor totals and adds this browser’s new gift once', async ({ page }) => {
    const errors = trackErrors(page);
    await page.route('**/api/ledger', (r) => r.fulfill({ json: sharedLedger() }));
    await page.route('**/api/checkout', async (route) => {
      await route.fulfill({
        json: {
          status: 'approved',
          receiptId: 'SIM-0000000000C3',
          review: false,
          risk: { score: 0.01, reasons: ['Low risk (score 0.01)'] },
          fees: { gateway_rm: 0.75, net_rm: 49.25, route: 'ewallet' },
          matched_rm: 0,
          shared: true,
          ledger_ts: 1_780_000_100_000,
          synthetic: true,
        },
      });
    });
    const opening = demoPets.find((p) => p.id === 'demo-004')!.raised_rm;

    await page.goto('/');
    await expect(page.getByTestId('feed-source')).toHaveText('Progress bars include all visitors’ simulated donations.');

    await page.goto('/#/ledger');
    await expect(page.getByTestId('shared-status')).toContainText('All visitors (simulated)');
    await expect(page.getByTestId('shared-status')).toContainText('2 simulated donations · RM600 given · RM100 matched.');
    await expect(page.getByTestId('shared-recent-table')).toContainText('SIM-0000000000B1');
    const row = page.getByTestId('ledger-table').locator('tr[data-pet="demo-004"]');
    await expect(row.locator('td').nth(0)).toHaveText((opening + 500).toFixed(2));
    await expect(row.locator('td').nth(1)).toHaveText('100.00');
    await expect(page.getByTestId('pool-balance')).toContainText('Balance RM2,900 of RM3,000');

    await page.goto('/#/pet/demo-004');
    await expect(page.getByTestId('pet-progress')).toContainText('All visitors (simulated)');
    await page.getByLabel('RM50').check();
    await page.getByTestId('pay').click();
    await expect(page.getByTestId('checkout-result')).toContainText('Added to the shared ledger that all visitors see.');

    await page.goto('/#/ledger');
    // the new gift is newer than the cached aggregate, so it is added on top exactly once
    await expect(row.locator('td').nth(0)).toHaveText((opening + 550).toFixed(2));
    await expect(page.getByTestId('donations-table')).toContainText('SIM-0000000000C3');
    expect(errors).toEqual([]);
  });

  test('falls back to this browser’s ledger when /api/ledger fails', async ({ page }) => {
    await page.route('**/api/ledger', (r) => r.abort());
    await page.goto('/#/ledger');
    await expect(page.getByTestId('shared-status')).toContainText('Shared ledger unavailable');
    await page.goto('/');
    await expect(page.getByTestId('feed-source')).toHaveText('Progress bars include simulated donations made in this browser.');
    await expect(page.getByTestId('feed').locator('li')).toHaveCount(36);
  });
});
