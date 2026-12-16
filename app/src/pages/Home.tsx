import { useState } from 'preact/hooks';
import { Avatar, fmtPct, Progress } from '../components';
import type { AppData } from '../data';
import { useT, type Key } from '../i18n';
import { useViews, type ListingView } from '../listings';
import { replaceQuery } from '../router';

type Sort = 'need' | 'newest' | 'closest';
type Species = 'all' | 'dog' | 'cat';
const SORTS: Sort[] = ['need', 'newest', 'closest'];
const SPECIES: Species[] = ['all', 'dog', 'cat'];

const sorters: Record<Sort, (a: ListingView, b: ListingView) => number> = {
  need: (a, b) => b.a.goal.pLong * b.remainingGoalRm - a.a.goal.pLong * a.remainingGoalRm,
  newest: (a, b) => b.createdAt - a.createdAt,
  closest: (a, b) => b.fundedRm / Math.max(1, b.goalRm) - a.fundedRm / Math.max(1, a.goalRm),
};

export function PetCard({ v }: { v: ListingView }) {
  const { t } = useT();
  const g = v.a.goal;
  return (
    <li class="card pet-card">
      <a class="card-link" href={`#/pet/${encodeURIComponent(v.id)}`} aria-label={`${v.name}: ${t('card.view')}`}>
        <div class="card-head">
          <Avatar species={v.species} color={v.colorName} />
          <div>
            <h3 class="card-title">{v.name}</h3>
            <p class="muted">
              {t(v.species === 'cat' ? 'common.cat' : 'common.dog')} · {t('common.months', { n: v.record.Age })} · {v.stateName}
            </p>
            {v.matchAvailableRm >= 1 ? <span class="badge">{t('card.match')}</span> : null}
          </div>
        </div>
        <p class="wait">
          <span class="muted">{t('card.likelyWait')}: </span>
          <strong>{t(`band.${g.mostLikelyBand}` as Key)}</strong>
          <span class="risk"> · {t('card.longRisk', { p: fmtPct(g.pLong) })}</span>
        </p>
        <Progress value={v.fundedRm} max={v.goalRm} label={t('pet.progress', { raised: Math.round(v.fundedRm), goal: v.goalRm })} />
        <p class="muted small">{t('card.raised', { raised: Math.round(v.fundedRm).toLocaleString('en-MY'), goal: v.goalRm.toLocaleString('en-MY') })}</p>
      </a>
    </li>
  );
}

export function Home({ data, query }: { data: AppData; query: URLSearchParams }) {
  const { t } = useT();
  const views = useViews(data);
  const [sort, setSort] = useState<Sort>(SORTS.includes(query.get('sort') as Sort) ? (query.get('sort') as Sort) : 'need');
  const [species, setSpecies] = useState<Species>(
    SPECIES.includes(query.get('species') as Species) ? (query.get('species') as Species) : 'all',
  );
  const update = (s: Sort, sp: Species) => {
    setSort(s);
    setSpecies(sp);
    const q = new URLSearchParams();
    if (s !== 'need') q.set('sort', s);
    if (sp !== 'all') q.set('species', sp);
    replaceQuery('/', q);
  };
  const shown = views.list.filter((v) => species === 'all' || v.species === species).sort(sorters[sort]);

  return (
    <>
      <section class="hero">
        <h1>PawRunway</h1>
        <p class="lede">{t('app.tagline')}</p>
        <div class="hero-actions">
          <button
            type="button"
            class="btn btn-primary btn-big"
            onClick={() => {
              const h = document.getElementById('feed-title');
              h?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
              h?.focus({ preventScroll: true });
            }}
          >
            {t('home.sponsorCta')}
          </button>
          <a class="btn btn-secondary btn-big" href="#/add">
            {t('home.addCta')}
          </a>
        </div>
      </section>

      <section aria-labelledby="feed-title">
        <h2 id="feed-title" tabIndex={-1}>
          {t('home.feedTitle')}
        </h2>
        <div class="toolbar">
          <fieldset class="segmented">
            <legend>{t('home.sort')}</legend>
            {SORTS.map((s) => (
              <label key={s} class={sort === s ? 'seg active' : 'seg'}>
                <input type="radio" name="sort" value={s} checked={sort === s} onChange={() => update(s, species)} />
                {t(`home.sort.${s}` as Key)}
              </label>
            ))}
          </fieldset>
          <label class="field-inline">
            {t('home.filter')}{' '}
            <select value={species} onChange={(e) => update(sort, e.currentTarget.value as Species)} data-testid="species-filter">
              {SPECIES.map((s) => (
                <option key={s} value={s}>
                  {s === 'all' ? t('home.filter.all') : t(s === 'cat' ? 'common.cat' : 'common.dog')}
                </option>
              ))}
            </select>
          </label>
        </div>
        {sort === 'need' ? <p class="note">{t('home.needHint')}</p> : null}
        <p class="note" data-testid="feed-source">
          {t(views.shared ? 'home.progressShared' : 'home.progressLocal')}
        </p>
        {shown.length === 0 ? (
          <div class="empty">
            <p>{t('home.empty')}</p>
            <button type="button" class="btn" onClick={() => update(sort, 'all')}>
              {t('home.emptyReset')}
            </button>
          </div>
        ) : (
          <ul class="grid" data-testid="feed">
            {shown.map((v) => (
              <PetCard key={v.id} v={v} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
