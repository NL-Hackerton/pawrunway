import { fmtPct, fmtRm, MetricTable, Section } from '../components';
import type { AppData } from '../data';
import { useT, type Key, type T } from '../i18n';
import { useViews } from '../listings';
import { gini } from '../model/matching';
import { isMethod } from '../payments/fees';
import { storageAvailable } from '../storage';

function MoneyFlow({ t }: { t: T }) {
  const box = (x: number, y: number, w: number, label: string, cls = 'flow-box') => (
    <g>
      <rect x={x} y={y} width={w} height="44" rx="8" class={cls} />
      <text x={x + w / 2} y={y + 27} text-anchor="middle" class="flow-text">
        {label}
      </text>
    </g>
  );
  return (
    <figure class="flow">
      <svg viewBox="0 0 760 250" role="img" aria-labelledby="flow-title flow-desc">
        <title id="flow-title">{t('ledger.flow')}</title>
        <desc id="flow-desc">
          {`${t('flow.donor')} → ${t('flow.gateway')} (${t('flow.gatewayFee')}) → ${t('flow.ledger')} → ${t('flow.release')} → ${t('flow.rescuer')}. ${t('flow.pool')} → ${t('flow.ledger')}. ${t('flow.adoption')}.`}
        </desc>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" class="flow-arrowhead" />
          </marker>
        </defs>
        {box(10, 30, 130, t('flow.donor'))}
        {box(170, 30, 140, t('flow.gateway'))}
        {box(340, 30, 150, t('flow.ledger'), 'flow-box flow-key')}
        {box(520, 30, 120, t('flow.release'))}
        {box(520, 150, 230, t('flow.rescuer'))}
        {box(340, 150, 150, t('flow.pool'))}
        {box(10, 150, 300, t('flow.adoption'), 'flow-box flow-muted')}
        <line x1="140" y1="52" x2="168" y2="52" class="flow-line" marker-end="url(#arrow)" />
        <line x1="310" y1="52" x2="338" y2="52" class="flow-line" marker-end="url(#arrow)" />
        <line x1="490" y1="52" x2="518" y2="52" class="flow-line" marker-end="url(#arrow)" />
        <line x1="600" y1="74" x2="600" y2="148" class="flow-line" marker-end="url(#arrow)" />
        <line x1="415" y1="150" x2="415" y2="76" class="flow-line" marker-end="url(#arrow)" />
        <path d="M380 74 Q300 120 200 148" class="flow-line flow-dashed" marker-end="url(#arrow)" fill="none" />
        <text x="240" y="100" class="flow-small">{t('flow.gatewayFee')} ↓</text>
      </svg>
    </figure>
  );
}

export function Ledger({ data }: { data: AppData }) {
  const { t } = useT();
  const views = useViews(data);
  const list = [...views.list].sort((a, b) => a.name.localeCompare(b.name));
  const allocTotal = views.list.reduce((s, v) => s + v.allocationRm, 0);
  const byRescuer = new Map<string, number>();
  for (const v of views.list) byRescuer.set(v.rescuer, (byRescuer.get(v.rescuer) ?? 0) + v.allocationRm);
  const maxRescuer = allocTotal > 0 ? Math.max(...byRescuer.values()) / allocTotal : 0;
  const fastShare =
    allocTotal > 0 ? views.list.filter((v) => v.a.goal.pFast > 0.5).reduce((s, v) => s + v.allocationRm, 0) / allocTotal : 0;
  const anyShare = views.list.filter((v) => v.allocationRm > 1).length / Math.max(1, views.list.length);
  const totals = list.reduce(
    (s, v) => ({
      received: s.received + v.receivedRm,
      matched: s.matched + v.matchedRm,
      fees: s.fees + v.feesRm,
      net: s.net + v.fundedRm,
      released: s.released + v.releasedRm,
    }),
    { received: 0, matched: 0, fees: 0, net: 0, released: 0 },
  );
  const names = new Map(views.list.map((v) => [v.id, v.name]));

  return (
    <div class="ledger-page">
      <h1>{t('ledger.title')}</h1>
      <p class="lede">{t('ledger.intro')}</p>
      <div data-testid="shared-status">
        {views.shared ? (
          <p>
            <span class="badge badge-info">{t('ledger.allVisitors')}</span>{' '}
            {t('ledger.sharedSummary', {
              n: views.shared.totals.donations.toLocaleString('en-MY'),
              gross: views.shared.totals.grossRm.toLocaleString('en-MY'),
              matched: views.shared.totals.matchedRm.toLocaleString('en-MY'),
            })}
          </p>
        ) : views.sharedState === 'loading' ? (
          <p class="note" role="status">
            {t('ledger.loadingShared')}
          </p>
        ) : (
          <p class="notice" role="status">
            {t('ledger.sharedOff')}
          </p>
        )}
      </div>
      {!storageAvailable() ? (
        <p class="notice" role="status">
          {t('ledger.storageOff')}
        </p>
      ) : null}

      <Section title={views.shared ? `${t('ledger.perAnimal')} · ${t('ledger.allVisitors')}` : t('ledger.perAnimal')} id="rows-h">
        <div class="table-wrap" tabIndex={0} role="region" aria-label={t('ledger.title')}>
          <table class="table" data-testid="ledger-table">
            <thead>
              <tr>
                <th scope="col">{t('ledger.animal')}</th>
                <th scope="col" class="num">{t('ledger.received')}</th>
                <th scope="col" class="num">{t('ledger.matched')}</th>
                <th scope="col" class="num">{t('ledger.fees')}</th>
                <th scope="col" class="num">{t('ledger.net')}</th>
                <th scope="col" class="num">{t('ledger.careDays')}</th>
                <th scope="col" class="num">{t('ledger.released')}</th>
                <th scope="col" class="num">{t('ledger.remaining')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.id} data-pet={v.id}>
                  <th scope="row">
                    <a href={`#/pet/${encodeURIComponent(v.id)}`}>{v.name}</a>
                    {v.openingRm > 0 ? <span class="muted small"> · {fmtRm(v.openingRm)} {t('ledger.opening')}</span> : null}
                  </th>
                  <td class="num">{v.receivedRm.toFixed(2)}</td>
                  <td class="num">{v.matchedRm.toFixed(2)}</td>
                  <td class="num">{v.feesRm.toFixed(2)}</td>
                  <td class="num">{v.fundedRm.toFixed(2)}</td>
                  <td class="num">{v.careDays}</td>
                  <td class="num">{v.releasedRm.toFixed(2)}</td>
                  <td class="num">{(v.fundedRm - v.releasedRm).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t('ledger.total')}</th>
                <td class="num">{totals.received.toFixed(2)}</td>
                <td class="num">{totals.matched.toFixed(2)}</td>
                <td class="num">{totals.fees.toFixed(2)}</td>
                <td class="num">{totals.net.toFixed(2)}</td>
                <td />
                <td class="num">{totals.released.toFixed(2)}</td>
                <td class="num">{(totals.net - totals.released).toFixed(2)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Section>

      <Section title={t('ledger.flow')} id="flow-h">
        <MoneyFlow t={t} />
        <p class="note">{t('pet.releaseText')}</p>
      </Section>

      <Section title={t('ledger.pool')} id="pool-h">
        <p data-testid="pool-balance">
          {t('ledger.poolBalance', { bal: Math.round(views.poolBalanceRm).toLocaleString('en-MY'), pool: views.poolRm.toLocaleString('en-MY') })}
        </p>
        <h3>{t('ledger.allocation')}</h3>
        <p class="note">
          {t('ledger.allocText', { cap: fmtPct(data.meta.matching.rescuer_cap), floor: fmtPct(data.meta.matching.fast_floor) })}
        </p>
        <dl class="stats">
          <div>
            <dt>{t('ledger.alloc.gini')}</dt>
            <dd>{gini(views.list.map((v) => v.allocationRm)).toFixed(2)}</dd>
          </div>
          <div>
            <dt>{t('ledger.alloc.maxRescuer')}</dt>
            <dd>{fmtPct(maxRescuer, 1)}%</dd>
          </div>
          <div>
            <dt>{t('ledger.alloc.fast')}</dt>
            <dd>{fmtPct(fastShare, 1)}%</dd>
          </div>
          <div>
            <dt>{t('ledger.alloc.any')}</dt>
            <dd>{fmtPct(anyShare)}%</dd>
          </div>
        </dl>
        <h3>{t('ledger.equity')}</h3>
        <MetricTable rows={data.meta.metrics.equity} />
      </Section>

      {views.shared ? (
        <Section title={t('ledger.recentAll')} id="recent-all-h">
          {views.shared.recent.length === 0 ? (
            <p class="muted">{t('ledger.noDonations')}</p>
          ) : (
            <div class="table-wrap" tabIndex={0} role="region" aria-label={t('ledger.recentAll')}>
              <table class="table" data-testid="shared-recent-table">
                <thead>
                  <tr>
                    <th scope="col">{t('ledger.when')}</th>
                    <th scope="col">{t('ledger.animal')}</th>
                    <th scope="col">{t('ledger.method')}</th>
                    <th scope="col" class="num">{t('ledger.amount')}</th>
                    <th scope="col" class="num">{t('ledger.fees')}</th>
                    <th scope="col" class="num">{t('ledger.matched')}</th>
                    <th scope="col">ID</th>
                  </tr>
                </thead>
                <tbody>
                  {views.shared.recent.map((r) => (
                    <tr key={r.receiptId}>
                      <td>{new Date(r.ts).toLocaleString('en-MY')}</td>
                      <td>{names.get(r.petId) ?? r.petId}</td>
                      <td>
                        {isMethod(r.method) ? t(`sponsor.method.${r.method}` as Key) : r.method}
                        {r.recurring ? ` · ${t('sponsor.monthly')}` : ''}
                      </td>
                      <td class="num">{r.amountRm.toFixed(2)}</td>
                      <td class="num">{(r.feeCents / 100).toFixed(2)}</td>
                      <td class="num">{r.matchedRm.toFixed(2)}</td>
                      <td>
                        <code>{r.receiptId}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      ) : null}

      <Section title={t('ledger.recent')} id="recent-h">
        {views.donations.length === 0 ? (
          <p class="muted">{t('ledger.noDonations')}</p>
        ) : (
          <div class="table-wrap" tabIndex={0} role="region" aria-label={t('ledger.recent')}>
            <table class="table" data-testid="donations-table">
              <thead>
                <tr>
                  <th scope="col">{t('ledger.when')}</th>
                  <th scope="col">{t('ledger.animal')}</th>
                  <th scope="col">{t('ledger.method')}</th>
                  <th scope="col" class="num">{t('ledger.amount')}</th>
                  <th scope="col" class="num">{t('ledger.fees')}</th>
                  <th scope="col" class="num">{t('ledger.matched')}</th>
                  <th scope="col">ID</th>
                </tr>
              </thead>
              <tbody>
                {[...views.donations].reverse().map((d) => (
                  <tr key={d.receiptId}>
                    <td>{new Date(d.t).toLocaleString('en-MY')}</td>
                    <td>{names.get(d.petId) ?? d.petId}</td>
                    <td>
                      {t(`sponsor.method.${d.method}` as Key)}
                      {d.recurring ? ` · ${t('sponsor.monthly')}` : ''}
                    </td>
                    <td class="num">{d.amount.toFixed(2)}</td>
                    <td class="num">{d.feeRm.toFixed(2)}</td>
                    <td class="num">{d.matchedRm.toFixed(2)}</td>
                    <td>
                      <code>{d.receiptId}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
