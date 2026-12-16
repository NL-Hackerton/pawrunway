// Shared presentational components.

import type { ComponentChildren } from 'preact';
import { useT, type Key } from './i18n';
import type { Assessment } from './model/assess';
import type { MetricRow } from './model/types';

export const fmtRm = (n: number, digits = 0): string =>
  'RM' + n.toLocaleString('en-MY', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const fmtPct = (p: number, digits = 0): string => (p * 100).toFixed(digits);

const COLOR_HEX: Record<string, string> = {
  Black: '#2b2b2b',
  Brown: '#7a4a21',
  Golden: '#c8921a',
  Yellow: '#e2bf45',
  Cream: '#efdfbc',
  Gray: '#7d7d7d',
  White: '#fafafa',
};

/** Generated avatar: species silhouette in the animal's main colour (no photos). */
export function Avatar({ species, color, size = 72 }: { species: 'dog' | 'cat'; color: string; size?: number }) {
  const fill = COLOR_HEX[color] ?? '#9a8c7a';
  const stroke = '#3d3326';
  return (
    <svg class="avatar" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill={species === 'cat' ? '#e6eef7' : '#f3ead9'} />
      {species === 'cat' ? (
        <g fill={fill} stroke={stroke} stroke-width="1.5" stroke-linejoin="round">
          <path d="M18 26 L20 10 L29 20 L35 20 L44 10 L46 26 Q50 40 40 46 L24 46 Q14 40 18 26 Z" />
          <path d="M22 46 Q18 56 26 58 L38 58 Q46 56 42 46 Z" />
          <circle cx="26" cy="30" r="2" fill={stroke} />
          <circle cx="38" cy="30" r="2" fill={stroke} />
          <path d="M30 36 L34 36 L32 38 Z" fill={stroke} />
        </g>
      ) : (
        <g fill={fill} stroke={stroke} stroke-width="1.5" stroke-linejoin="round">
          <path d="M14 18 Q10 30 18 34 L20 22 Z" />
          <path d="M50 18 Q54 30 46 34 L44 22 Z" />
          <path d="M20 20 Q32 12 44 20 Q48 34 42 44 Q32 50 22 44 Q16 34 20 20 Z" />
          <path d="M22 46 Q18 56 26 58 L38 58 Q46 56 42 46 Z" />
          <circle cx="27" cy="30" r="2" fill={stroke} />
          <circle cx="37" cy="30" r="2" fill={stroke} />
          <ellipse cx="32" cy="38" rx="3.5" ry="2.5" fill={stroke} />
        </g>
      )}
    </svg>
  );
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(Math.min(value, max))} aria-label={label}>
      <div class="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Five adoption-speed bands as horizontal bars. */
export function BandChart({ probs }: { probs: number[] }) {
  const { t } = useT();
  return (
    <ul class="bands" aria-label={t('pet.wait')}>
      {probs.map((p, k) => (
        <li key={k} class={k === 4 ? 'band band-long' : 'band'}>
          <span class="band-label">{t(`band.${k}` as Key)}</span>
          <span class="band-bar" aria-hidden="true">
            <span class="band-fill" style={{ width: `${Math.max(1, p * 100)}%` }} />
          </span>
          <span class="band-value">{fmtPct(p)}%</span>
        </li>
      ))}
    </ul>
  );
}

export function GoalTable({ a, capDays }: { a: Assessment; capDays: number }) {
  const { t } = useT();
  const g = a.goal;
  return (
    <>
      <table class="table goal-table">
        <thead>
          <tr>
            <th scope="col">{t('pet.goalTable.item')}</th>
            <th scope="col" class="num">{t('pet.goalTable.rm')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t('pet.goal.care', { days: g.runwayDays.toFixed(1), daily: g.dailyRm.toFixed(2), q: g.quantity })}</td>
            <td class="num">{g.careRm.toFixed(2)}</td>
          </tr>
          {g.vetItems.map((v) => (
            <tr key={v.key}>
              <td>
                {t(`pet.goal.${v.key}` as Key)}
                {g.quantity > 1 ? ` (RM${v.unitRm} × ${g.quantity})` : ''}
              </td>
              <td class="num">{v.rm.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t('pet.goal.total')}</th>
            <td class="num strong">{g.totalRm.toFixed(2)}</td>
          </tr>
        </tfoot>
      </table>
      <p class="note">{t('pet.goal.note', { cap: capDays })}</p>
    </>
  );
}

export function Factors({ a }: { a: Assessment }) {
  const { t } = useT();
  return (
    <>
      <ol class="factors">
        {a.factors.map((f) => (
          <li key={f.feature} class={f.contrib > 0 ? 'factor up' : 'factor down'}>
            <span class="factor-name">{t(`feat.${f.feature}` as Key)}</span>{' '}
            <span class="factor-dir">
              <span aria-hidden="true">{f.contrib > 0 ? '▲ ' : '▼ '}</span>
              {t(f.contrib > 0 ? 'pet.factor.raises' : 'pet.factor.lowers')}
            </span>
          </li>
        ))}
      </ol>
      <p class="note">{t('pet.factorsNote')}</p>
    </>
  );
}

function cell(v: string | number | null): string {
  if (v === null || v === undefined) return 'n/a';
  if (typeof v === 'number') return Number.isInteger(v) ? v.toLocaleString('en-MY') : String(Math.round(v * 1000) / 1000);
  return v;
}

/** Generic table for metric rows exported by the notebook. */
export function MetricTable({ rows, caption }: { rows: MetricRow[]; caption?: ComponentChildren }) {
  if (!rows?.length) return null;
  const cols = Object.keys(rows[0]);
  return (
    <div class="table-wrap" tabIndex={0} role="region" aria-label={typeof caption === 'string' ? caption : 'table'}>
      <table class="table">
        {caption ? <caption>{caption}</caption> : null}
        <thead>
          <tr>
            {cols.map((c) => (
              <th scope="col" key={c}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c} class={typeof r[c] === 'number' ? 'num' : undefined}>
                  {cell(r[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Section({ title, children, id }: { title: string; children: ComponentChildren; id?: string }) {
  return (
    <section class="panel" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}
