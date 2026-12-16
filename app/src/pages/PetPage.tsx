import { useEffect } from 'preact/hooks';
import { Avatar, BandChart, Factors, fmtRm, GoalTable, Progress } from '../components';
import type { AppData } from '../data';
import { useT } from '../i18n';
import { useViews, type ListingView } from '../listings';
import { SponsorBox } from './SponsorBox';

export function PetDetail({
  v,
  data,
  sharedNote,
  allVisitors,
}: {
  v: ListingView;
  data: AppData;
  sharedNote?: boolean;
  /** progress includes every visitor's simulated donations */
  allVisitors: boolean;
}) {
  const { t } = useT();
  const g = v.a.goal;
  useEffect(() => {
    document.title = `${v.name} · PawRunway`;
  }, [v.name]);
  return (
    <article class="pet-page">
      <p>
        <a href="#/">← {t('pet.back')}</a>
      </p>
      <header class="pet-header">
        <Avatar species={v.species} color={v.colorName} size={96} />
        <div>
          <h1>{v.name}</h1>
          <p class="muted">
            {t(v.species === 'cat' ? 'common.cat' : 'common.dog')} · {t('common.months', { n: v.record.Age })} · {v.breedName} ·{' '}
            {v.colorName}
          </p>
          <p class="muted">
            {t('pet.rescuer')}: {v.rescuer} · {t('pet.location')}: {v.stateName}
          </p>
          {sharedNote ? <p class="badge badge-info">{t('campaign.shared')}</p> : null}
          {v.description ? <p class="desc">{v.description}</p> : null}
        </div>
      </header>

      <div class="pet-grid">
        <div class="pet-main">
          <section class="panel" aria-labelledby="wait-title">
            <h2 id="wait-title">{t('pet.wait')}</h2>
            <BandChart probs={g.probs} />
            <p data-testid="exp-days">{t('pet.expDays', { d: g.expDays.toFixed(1) })}</p>
          </section>

          <section class="panel" aria-labelledby="goal-title">
            <h2 id="goal-title">
              {t('pet.goal')}: <span data-testid="goal">{fmtRm(v.goalRm)}</span>
            </h2>
            <Progress value={v.fundedRm} max={v.goalRm} label={t('pet.progress', { raised: Math.round(v.fundedRm), goal: v.goalRm })} />
            <p class="muted small" data-testid="pet-progress">
              {t('pet.progress', { raised: Math.round(v.fundedRm), goal: v.goalRm })}
              {allVisitors ? ` · ${t('ledger.allVisitors')}` : ''}
            </p>
            {v.matchAvailableRm >= 1 ? <p class="badge">{t('pet.matchLeft', { rm: v.matchAvailableRm })}</p> : null}
            <GoalTable a={v.a} capDays={data.meta.cost.max_runway_days} />
          </section>

          <section class="panel" aria-labelledby="factors-title">
            <h2 id="factors-title">{t('pet.factors')}</h2>
            <Factors a={v.a} />
          </section>

          <section class="panel" aria-labelledby="release-title">
            <h2 id="release-title">{t('pet.release')}</h2>
            <p>{t('pet.releaseText')}</p>
          </section>
        </div>
        <div class="pet-side">
          <SponsorBox v={v} fees={data.meta.fees} />
        </div>
      </div>
    </article>
  );
}

export function PetPage({ data, id }: { data: AppData; id: string }) {
  const { t } = useT();
  const views = useViews(data);
  const v = views.byId.get(id);
  if (!v)
    return (
      <div class="empty">
        <h1>{t('pet.notFound')}</h1>
        <a class="btn" href="#/">
          {t('pet.back')}
        </a>
      </div>
    );
  return <PetDetail v={v} data={data} allVisitors={views.shared !== null} />;
}
