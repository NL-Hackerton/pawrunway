import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { GITHUB_URL } from './config';
import { loadData, type AppData } from './data';
import { LangContext, translator, useT, type Key, type Lang } from './i18n';
import { AddPet } from './pages/AddPet';
import { CampaignPage } from './pages/CampaignPage';
import { Costs } from './pages/Costs';
import { Home } from './pages/Home';
import { Ledger } from './pages/Ledger';
import { ModelCard } from './pages/ModelCard';
import { PetPage } from './pages/PetPage';
import { useRoute, type Route } from './router';
import { getItem, setItem } from './storage';
import './styles.css';

const NAV: [string, Key, Route['name']][] = [
  ['#/', 'nav.sponsor', 'home'],
  ['#/add', 'nav.add', 'add'],
  ['#/ledger', 'nav.ledger', 'ledger'],
  ['#/costs', 'nav.costs', 'costs'],
  ['#/model', 'nav.model', 'model'],
];

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: AppData };

function Page({ route, data }: { route: Route; data: AppData }) {
  switch (route.name) {
    case 'home':
      return <Home data={data} query={route.query} />;
    case 'pet':
      return <PetPage data={data} id={route.id} />;
    case 'add':
      return <AddPet data={data} />;
    case 'campaign':
      return <CampaignPage data={data} encoded={route.data} />;
    case 'ledger':
      return <Ledger data={data} />;
    case 'costs':
      return <Costs data={data} query={route.query} />;
    case 'model':
      return <ModelCard data={data} />;
    default:
      return <NotFound />;
  }
}

function NotFound() {
  const { t } = useT();
  return (
    <div class="empty">
      <h1>{t('notFound.title')}</h1>
      <a class="btn" href="#/">
        {t('pet.back')}
      </a>
    </div>
  );
}

function App() {
  const route = useRoute();
  const [lang, setLangState] = useState<Lang>(() => (getItem('pawrunway.lang') === 'ms' ? 'ms' : 'en'));
  const langState = useMemo(
    () => ({
      lang,
      t: translator(lang),
      setLang: (l: Lang) => {
        setItem('pawrunway.lang', l);
        setLangState(l);
      },
    }),
    [lang],
  );
  const { t } = langState;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const start = () => {
    setLoad({ kind: 'loading' });
    loadData().then(
      (data) => setLoad({ kind: 'ready', data }),
      () => setLoad({ kind: 'error' }),
    );
  };
  useEffect(start, []);
  useEffect(() => {
    document.documentElement.lang = lang === 'ms' ? 'ms' : 'en';
  }, [lang]);
  useEffect(() => {
    if (route.name !== 'pet' && route.name !== 'campaign') document.title = 'PawRunway';
  }, [route]);

  return (
    <LangContext.Provider value={langState}>
      <a
        class="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        {t('nav.skip')}
      </a>
      <header class="site-header">
        <div class="wrap header-inner">
          <a class="brand" href="#/">
            <span aria-hidden="true" class="brand-mark">
              ●
            </span>{' '}
            PawRunway
          </a>
          <nav aria-label="Main">
            <ul class="nav">
              {NAV.map(([href, key, name]) => (
                <li key={href}>
                  <a href={href} aria-current={route.name === name ? 'page' : undefined}>
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <button
            type="button"
            class="btn btn-small lang-toggle"
            lang={lang === 'en' ? 'ms' : 'en'}
            onClick={() => langState.setLang(lang === 'en' ? 'ms' : 'en')}
            data-testid="lang-toggle"
          >
            {t('nav.lang')}
          </button>
        </div>
        <p class="demo-banner" role="note">
          {t('banner.demo')}
        </p>
      </header>
      <main id="main" tabIndex={-1} class="wrap">
        {load.kind === 'loading' ? (
          <p class="loading" role="status">
            {t('common.loading')}
          </p>
        ) : load.kind === 'error' ? (
          <div class="empty" role="alert">
            <p>{t('common.loadError')}</p>
            <button type="button" class="btn" onClick={start}>
              {t('common.retry')}
            </button>
          </div>
        ) : (
          <Page route={route} data={load.data} />
        )}
      </main>
      <footer class="site-footer">
        <div class="wrap">
          <p>{t('footer.note')}</p>
          <p>
            {GITHUB_URL ? (
              <a href={GITHUB_URL} rel="noopener" target="_blank">
                {t('footer.github')}
              </a>
            ) : (
              <span>{t('footer.github')}</span>
            )}{' '}
            · {t('footer.license')}
          </p>
        </div>
      </footer>
    </LangContext.Provider>
  );
}

const root = document.getElementById('app');
if (root) render(<App />, root);
