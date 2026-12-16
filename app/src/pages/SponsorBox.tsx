import { useRef, useState } from 'preact/hooks';
import { fmtRm } from '../components';
import { MAX_MATCH_PER_GIFT_RM } from '../config';
import { clampInt } from '../model/features';
import { useT, type Key } from '../i18n';
import type { ListingView } from '../listings';
import type { FeeConfig } from '../model/types';
import { checkout, type CheckoutResult } from '../payments/checkout';
import { METHODS, quote, type PaymentMethod } from '../payments/fees';
import { refreshShared } from '../sharedLedger';
import { addDonation, deviceId, randomId } from '../store';

type Mode = 'once' | 'monthly';
type Outcome = 'auto' | 'declined' | 'burst';

const PRESETS: Record<Mode, number[]> = { once: [10, 25, 50], monthly: [30, 100] };
const TEST_CARDS = ['4242', '0005', '1881', '3220', '9995'];
const BURST = 6;

type State =
  | { kind: 'idle' }
  | { kind: 'paying' }
  | { kind: 'unavailable' }
  | { kind: 'result'; result: CheckoutResult; matched: number; net: number }
  | { kind: 'burst'; results: CheckoutResult[] };

export function SponsorBox({ v, fees }: { v: ListingView; fees: FeeConfig }) {
  const { t } = useT();
  const opened = useRef(Date.now());
  const [mode, setMode] = useState<Mode>('once');
  const [preset, setPreset] = useState<number | 'custom'>(25);
  const [custom, setCustom] = useState('20');
  const [method, setMethod] = useState<PaymentMethod>('ewallet');
  const [card, setCard] = useState(TEST_CARDS[0]);
  const [outcome, setOutcome] = useState<Outcome>('auto');
  const [state, setState] = useState<State>({ kind: 'idle' });

  const customValid = /^\s*\d+\s*$/.test(custom) && Number(custom) >= 5 && Number(custom) <= 5000;
  const amount = preset === 'custom' ? clampInt(custom, 5, 5000, 5) : preset;
  const amountOk = preset !== 'custom' || customValid;
  const q = quote(amount, method, fees);
  const matchRm = Math.min(amount, v.matchAvailableRm, MAX_MATCH_PER_GIFT_RM);

  const switchMode = (m: Mode) => {
    setMode(m);
    setPreset(PRESETS[m][0]);
  };

  const pay = async () => {
    if (!amountOk || state.kind === 'paying') return;
    setState({ kind: 'paying' });
    const fingerprint = deviceId();
    if (outcome === 'burst') {
      const results: CheckoutResult[] = [];
      const burstDevice = `burst${randomId(12)}`;
      for (let i = 0; i < BURST; i++) {
        const r = await checkout({
          petId: v.id,
          amount: 5,
          currency: 'MYR',
          method: 'card',
          recurring: false,
          // separate server-side counters for the demo attack, so it cannot block this visitor's real donations
          scenario: 'attack-demo',
          // a separate simulated attacker device, so this browser's own device history stays clean
          client: { fingerprint: burstDevice, elapsedMs: 1500 },
          cardToken: `tok_burst_${randomId(8)}`,
        });
        if (!r.ok) return setState({ kind: 'unavailable' });
        results.push(r.result);
      }
      return setState({ kind: 'burst', results });
    }
    const r = await checkout({
      petId: v.id,
      amount,
      currency: 'MYR',
      method,
      recurring: mode === 'monthly',
      scenario: outcome === 'declined' ? 'declined' : 'auto',
      client: { fingerprint, elapsedMs: Date.now() - opened.current },
      cardToken: method === 'card' ? `tok_test_${card}` : undefined,
      matchRm: matchRm >= 1 ? matchRm : 0,
    });
    if (!r.ok) return setState({ kind: 'unavailable' });
    const res = r.result;
    let matched = 0;
    if (res.status === 'approved') {
      const claimed = matchRm >= 1 ? matchRm : 0;
      matched = typeof res.matched_rm === 'number' ? Math.min(res.matched_rm, claimed) : claimed;
      addDonation({
        receiptId: res.receiptId,
        petId: v.id,
        amount,
        method,
        recurring: mode === 'monthly',
        feeRm: res.fees.gateway_rm,
        netRm: res.fees.net_rm,
        matchedRm: matched,
        t: Date.now(),
        shared: res.shared === true,
        ledgerTs: typeof res.ledger_ts === 'number' ? res.ledger_ts : undefined,
      });
      if (res.shared) void refreshShared();
    }
    setState({ kind: 'result', result: res, matched, net: res.fees.net_rm });
  };

  return (
    <section class="panel sponsor" aria-labelledby="sponsor-title">
      <h2 id="sponsor-title">{t('sponsor.title')}</h2>
      <p class="sim-note" role="note">
        {t('sponsor.simNote')}
      </p>
      <div class="tabs" role="radiogroup" aria-label={t('sponsor.title')}>
        {(['once', 'monthly'] as Mode[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} class={mode === m ? 'tab active' : 'tab'} onClick={() => switchMode(m)}>
            {t(m === 'once' ? 'sponsor.oneTime' : 'sponsor.monthly')}
          </button>
        ))}
      </div>
      <fieldset class="amounts">
        <legend class="sr-only">{t('sponsor.customLabel')}</legend>
        {PRESETS[mode].map((p) => (
          <label key={p} class={preset === p ? 'chip active' : 'chip'}>
            <input type="radio" name="amount" checked={preset === p} onChange={() => setPreset(p)} />
            RM{p}
            {mode === 'monthly' ? '/mo' : ''}
          </label>
        ))}
        {mode === 'once' ? (
          <label class={preset === 'custom' ? 'chip active' : 'chip'}>
            <input type="radio" name="amount" checked={preset === 'custom'} onChange={() => setPreset('custom')} />
            {t('sponsor.custom')}
          </label>
        ) : null}
      </fieldset>
      {preset === 'custom' ? (
        <div class="field">
          <label for="custom-amount">{t('sponsor.customLabel')}</label>
          <input
            id="custom-amount"
            inputMode="numeric"
            value={custom}
            aria-invalid={!customValid}
            aria-describedby="custom-amount-err"
            onInput={(e) => setCustom(e.currentTarget.value)}
          />
          {!customValid ? (
            <p id="custom-amount-err" class="error">
              {t('sponsor.amountError')}
            </p>
          ) : null}
        </div>
      ) : null}

      <fieldset class="methods">
        <legend>{t('sponsor.method')}</legend>
        {METHODS.map((m) => {
          const mq = quote(amount, m, fees);
          return (
            <label key={m} class={method === m ? 'method active' : 'method'}>
              <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} />
              <span>{t(`sponsor.method.${m}` as Key)}</span>
              <span class="muted small">{fmtRm(mq.gatewayRm, 2)}</span>
            </label>
          );
        })}
      </fieldset>
      {method === 'card' ? (
        <div class="field">
          <label for="test-card">{t('sponsor.card')}</label>
          <select id="test-card" value={card} onChange={(e) => setCard(e.currentTarget.value)}>
            {TEST_CARDS.map((c) => (
              <option key={c} value={c}>
                •••• {c}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <p class="fee-line" aria-live="polite" data-testid="fee-line">
        {t('sponsor.fee', { fee: q.gatewayRm.toFixed(2), net: q.netRm.toFixed(2) })}
        <br />
        <span class="muted small">
          {t('sponsor.recommended', {
            m: q.recommended === 'fpx' ? t('sponsor.method.fpx') : `${t('sponsor.method.ewallet')} / ${t('sponsor.method.duitnow')}`,
          })}
        </span>
      </p>
      {matchRm >= 1 ? <p class="match-note">{t('sponsor.matchNote', { rm: matchRm })}</p> : null}

      <div class="field">
        <label for="outcome">{t('sponsor.outcome')}</label>
        <select id="outcome" value={outcome} onChange={(e) => setOutcome(e.currentTarget.value as Outcome)} data-testid="outcome">
          <option value="auto">{t('sponsor.outcome.auto')}</option>
          <option value="declined">{t('sponsor.outcome.declined')}</option>
          <option value="burst">{t('sponsor.outcome.burst')}</option>
        </select>
      </div>

      <button type="button" class="btn btn-primary btn-wide" onClick={pay} disabled={!amountOk || state.kind === 'paying'} data-testid="pay">
        {state.kind === 'paying' ? t('sponsor.paying') : t('sponsor.pay', { amount: outcome === 'burst' ? 5 : amount })}
      </button>

      <div class="result-area" aria-live="polite" data-testid="checkout-result">
        {state.kind === 'unavailable' ? <p class="result result-unavailable">{t('result.unavailable')}</p> : null}
        {state.kind === 'result' ? <ResultView r={state.result} matched={state.matched} net={state.net} /> : null}
        {state.kind === 'burst' ? (
          <div class="result">
            <ol class="burst">
              {state.results.map((r, i) => (
                <li key={i} class={`st-${r.status}`}>
                  {t('result.burst', { n: i + 1, status: r.status })}
                </li>
              ))}
            </ol>
            <ResultView r={state.results[state.results.length - 1]} matched={0} net={0} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function ResultView({ r, matched, net }: { r: CheckoutResult; matched: number; net: number }) {
  const { t } = useT();
  const cls = `result result-${r.status}`;
  return (
    <div class={cls} data-status={r.status}>
      <p class="result-title">
        {r.status === 'approved' ? t('result.approved', { id: r.receiptId }) : t(`result.${r.status}` as Key)}
      </p>
      {r.status === 'approved' ? (
        <p>
          {t('result.approvedDetail', { net: net.toFixed(2), match: matched ? t('result.matched', { rm: matched }) : '' })}
          {r.review ? ` ${t('result.review')}` : ''}
        </p>
      ) : null}
      {r.status === 'approved' ? <p class="small">{t(r.shared ? 'result.sharedYes' : 'result.sharedNo')}</p> : null}
      <p class="muted small">{t('result.risk', { score: r.risk.score.toFixed(2) })}</p>
      <ul class="reasons">
        {r.risk.reasons.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </div>
  );
}
