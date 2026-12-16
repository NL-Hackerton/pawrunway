import { useEffect, useState } from 'preact/hooks';
import { fmtPct, fmtRm, MetricTable, Section } from '../components';
import type { AppData } from '../data';
import { useT } from '../i18n';
import type { MetricRow } from '../model/types';
import { replaceQuery } from '../router';

const MIN_MAU = 100;
const MAX_MAU = 100_000;
const STEPS = 300;

/** Logarithmic slider position <-> MAU. */
const mauAt = (s: number) => {
  const v = MIN_MAU * Math.pow(MAX_MAU / MIN_MAU, s / STEPS);
  const mag = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.min(MAX_MAU, Math.max(MIN_MAU, Math.round(v / mag) * mag));
};
const stepOf = (mau: number) => Math.round((STEPS * Math.log(mau / MIN_MAU)) / Math.log(MAX_MAU / MIN_MAU));

function num(r: MetricRow | undefined, k: string): number {
  const v = r?.[k];
  return typeof v === 'number' ? v : 0;
}

/** gzip size of the model file measured in this browser (null if CompressionStream is unavailable). */
function useGzipSize(): number | null {
  const [size, setSize] = useState<number | null>(null);
  useEffect(() => {
    if (typeof CompressionStream === 'undefined') return;
    let alive = true;
    fetch(import.meta.env.BASE_URL + 'model/stay_model.json')
      .then((r) => {
        if (!r.body) throw new Error('no body');
        return r.body.pipeThrough(new CompressionStream('gzip'));
      })
      .then((s) => new Response(s).arrayBuffer())
      .then((b) => alive && setSize(b.byteLength))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return size;
}

export function Costs({ data, query }: { data: AppData; query: URLSearchParams }) {
  const { t } = useT();
  const rows = data.meta.metrics.economics;
  const scenarios = [...new Set(rows.map((r) => String(r.scenario)))];
  const hostings = [...new Set(rows.map((r) => String(r.hosting)))];
  const initialMau = Number(query.get('mau'));
  const [mau, setMau] = useState(Number.isFinite(initialMau) && initialMau >= MIN_MAU && initialMau <= MAX_MAU ? Math.round(initialMau) : 1000);
  const [scenario, setScenario] = useState(scenarios.includes(query.get('scenario') ?? '') ? query.get('scenario')! : 'base');
  const [hosting, setHosting] = useState(hostings[1] ?? hostings[0]);
  const gz = useGzipSize();

  useEffect(() => {
    replaceQuery('/costs', new URLSearchParams({ mau: String(mau), scenario }));
  }, [mau, scenario]);

  const row = rows.find((r) => r.scenario === scenario && r.hosting === hosting);
  const k = mau / 1000;
  // donations and payment fees scale with users; hosting + operations are fixed monthly costs
  const gross = num(row, 'gross RM/month (median)') * k;
  const fees = num(row, 'payment fees RM') * k;
  const ops = num(row, 'hosting+ops RM (inference RM0)');
  const net = gross - fees - ops;
  const ratio = gross > 0 ? (fees + ops) / gross : 0;

  return (
    <div class="costs-page">
      <h1>{t('costs.title')}</h1>
      <p class="lede">{t('costs.intro')}</p>
      <div class="panel controls">
        <label for="mau">{t('costs.mau', { n: mau.toLocaleString('en-MY') })}</label>
        <input
          id="mau"
          type="range"
          min={0}
          max={STEPS}
          step={1}
          value={stepOf(mau)}
          aria-valuetext={`${mau.toLocaleString('en-MY')} MAU`}
          onInput={(e) => setMau(mauAt(Number(e.currentTarget.value)))}
        />
        <div class="row">
          <label class="field-inline">
            {t('costs.scenario')}{' '}
            <select value={scenario} onChange={(e) => setScenario(e.currentTarget.value)}>
              {scenarios.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label class="field-inline">
            {t('costs.hosting')}{' '}
            <select value={hosting} onChange={(e) => setHosting(e.currentTarget.value)}>
              {hostings.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <dl class="stats stats-big" data-testid="cost-stats">
        <div>
          <dt>{t('costs.gross')}</dt>
          <dd>{fmtRm(gross)}</dd>
        </div>
        <div>
          <dt>{t('costs.fees')}</dt>
          <dd>{fmtRm(fees)}</dd>
        </div>
        <div>
          <dt>{t('costs.ops')}</dt>
          <dd>{fmtRm(ops)}</dd>
        </div>
        <div>
          <dt>{t('costs.inference')}</dt>
          <dd>{t('costs.inferenceNote')}</dd>
        </div>
        <div>
          <dt>{t('costs.net')}</dt>
          <dd>{fmtRm(net)}</dd>
        </div>
        <div>
          <dt>{t('costs.ratio')}</dt>
          <dd>{fmtPct(ratio, 1)}%</dd>
        </div>
      </dl>
      <p class="note">
        {t('costs.model', { kb: Math.round(data.modelBytes / 1024) })}
        {gz !== null ? ` gzip: ${Math.round(gz / 1024)} KB.` : ''}
      </p>
      <p class="note">{t('costs.free')}</p>
      <Section title={t('costs.table')} id="econ-h">
        <MetricTable rows={rows} />
      </Section>
    </div>
  );
}
