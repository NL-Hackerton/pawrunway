import { MetricTable, Section } from '../components';
import { GITHUB_URL, KAGGLE_NOTEBOOK_URL } from '../config';
import type { AppData } from '../data';
import { useT, type Key } from '../i18n';

export function ModelCard({ data }: { data: AppData }) {
  const { t } = useT();
  const m = data.meta.metrics;
  const link = (url: string, label: string) =>
    url ? (
      <a href={url} rel="noopener" target="_blank">
        {label}
      </a>
    ) : (
      <span>
        {label} <span class="muted">({t('model.linkPending')})</span>
      </span>
    );
  const tables: [Key, (typeof m)['table']][] = [
    ['model.table', m.table],
    ['model.decision', m.decision],
    ['model.calibration', m.calibration],
    ['model.subgroups', m.subgroups],
    ['model.sensitivity', m.sensitivity_band4],
    ['model.whatif', m.whatif],
    ['model.gaming', m.gaming],
    ['model.negative', m.negative_results],
    ['model.abuse', m.abuse_synthetic],
  ];
  return (
    <div class="model-page">
      <h1>{t('model.title')}</h1>
      <Section title={t('model.what')} id="what-h">
        <p>{t('model.whatText')}</p>
      </Section>
      <Section title={t('model.validation')} id="val-h">
        <p>
          {t('model.validationText', {
            v: m.validation ?? '5-fold GroupKFold by RescuerID',
            n: (m.n_train ?? 0).toLocaleString('en-MY'),
            r: m.n_rounds ?? '–',
            d: m.parity_max_abs_diff.toExponential(1),
          })}
        </p>
      </Section>
      {tables.map(([key, rows]) => (
        <Section key={key} title={t(key)} id={`${key}-h`}>
          {key === 'model.abuse' ? <p class="badge badge-warn">{t('common.synthetic')}</p> : null}
          <MetricTable rows={rows} />
        </Section>
      ))}
      <Section title={t('model.limits')} id="lim-h">
        <ul>
          {(['model.limit1', 'model.limit2', 'model.limit3', 'model.limit4', 'model.limit5'] as Key[]).map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ul>
      </Section>
      <Section title={t('model.links')} id="links-h">
        <ul>
          <li>{link(KAGGLE_NOTEBOOK_URL, t('model.notebook'))}</li>
          <li>{link(GITHUB_URL, t('model.github'))}</li>
        </ul>
      </Section>
    </div>
  );
}
