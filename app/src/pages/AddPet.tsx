import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { BandChart, Factors, fmtPct, fmtRm, GoalTable } from '../components';
import type { AppData } from '../data';
import { useT, type Key } from '../i18n';
import { assess } from '../model/assess';
import { clampInt, countWords, defaultForm, formToRecord, RANGES, type PetForm, type RangedField } from '../model/features';
import { goalRm } from '../model/goal';
import { whatIfTips } from '../model/whatif';
import { encodeCampaign, type Campaign } from '../share';
import { randomId, saveCampaign } from '../store';

const DEFAULT_BREED: Record<number, number> = { 1: 307, 2: 266 };

type Raw = Record<RangedField, string>;
type CodedField = 'Gender' | 'MaturitySize' | 'FurLength' | 'Vaccinated' | 'Dewormed' | 'Sterilized' | 'Health';
type FieldNote = { kind: 'clamped' | 'invalid' } | undefined;

function toRaw(f: PetForm): Raw {
  return {
    Age: String(f.Age),
    Quantity: String(f.Quantity),
    Fee: String(f.Fee),
    PhotoAmt: String(f.PhotoAmt),
    VideoAmt: String(f.VideoAmt),
    rescuer_listings: String(f.rescuer_listings),
  };
}

/** HTML-attribute-safe JSON for the embed snippet. */
function attrJson(v: unknown): string {
  return JSON.stringify(v).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function AddPet({ data }: { data: AppData }) {
  const { t } = useT();
  const { meta } = data;
  const [form, setForm] = useState<PetForm>(defaultForm);
  const [raw, setRaw] = useState<Raw>(() => toRaw(defaultForm()));
  const [notes, setNotes] = useState<Partial<Record<RangedField, FieldNote>>>({});
  const [published, setPublished] = useState<Campaign | null>(null);
  const [nameError, setNameError] = useState(false);
  const [copied, setCopied] = useState(false);

  const set = <K extends keyof PetForm>(k: K, v: PetForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setPublished(null);
  };

  const onNumber = (k: RangedField, text: string) => {
    const [lo, hi] = RANGES[k];
    setRaw((r) => ({ ...r, [k]: text }));
    const trimmed = text.trim();
    const numeric = /^-?\d+(\.\d+)?$/.test(trimmed);
    if (!numeric) {
      setNotes((n) => ({ ...n, [k]: { kind: 'invalid' } }));
      return; // keep the last valid value for the prediction
    }
    const v = clampInt(trimmed, lo, hi, form[k]);
    setNotes((n) => ({ ...n, [k]: v !== Number(trimmed) ? { kind: 'clamped' } : undefined }));
    set(k, v);
  };

  // On blur the field shows the value actually used.
  const onBlurNumber = (k: RangedField) => setRaw((r) => ({ ...r, [k]: String(form[k]) }));

  const breeds = useMemo(() => meta.labels.breeds.filter((b) => b.Type === form.Type), [meta, form.Type]);
  const record = useMemo(() => formToRecord(form), [form]);
  const a = useMemo(() => assess(data.model, meta, record), [data.model, meta, record]);
  const tips = useMemo(() => whatIfTips(data.model, meta, record), [data.model, meta, record]);
  const words = countWords(form.description);

  const publish = () => {
    if (!form.name.trim()) {
      setNameError(true);
      document.getElementById('f-name')?.focus();
      return;
    }
    const c: Campaign = { id: `c-${randomId(10)}`, form: { ...form, name: form.name.trim() }, createdAt: Date.now() };
    saveCampaign(c);
    setPublished(c);
    setCopied(false);
  };

  const base = `${location.origin}${location.pathname}`;
  const shareUrl = published ? `${base}#/c/${encodeCampaign(published)}` : '';
  const embed = published
    ? `<script src="${location.origin}/widget.js" data-profile='${attrJson({ ...published.form, id: published.id })}'></script>`
    : '';

  const numberField = (k: RangedField, labelKey: Key, extra?: ComponentChildren) => {
    const [lo, hi] = RANGES[k];
    const note = notes[k];
    const id = `f-${k}`;
    return (
      <div class="field">
        <label for={id}>{t(labelKey)}</label>
        <input
          id={id}
          name={k}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={raw[k]}
          aria-invalid={note?.kind === 'invalid'}
          aria-describedby={note ? `${id}-note` : undefined}
          onInput={(e) => onNumber(k, e.currentTarget.value)}
          onBlur={() => onBlurNumber(k)}
        />
        {note ? (
          <p id={`${id}-note`} class={note.kind === 'invalid' ? 'error' : 'hint'} role="status">
            {t(note.kind === 'invalid' ? 'add.invalid' : 'add.clamped', { lo, hi })}
          </p>
        ) : null}
        {extra}
      </div>
    );
  };

  const codeSelect = (k: CodedField, labelKey: Key, codes: number[], prefix: string) => (
    <div class="field">
      <label for={`f-${k}`}>{t(labelKey)}</label>
      <select id={`f-${k}`} name={k} value={String(form[k])} onChange={(e) => set(k, Number(e.currentTarget.value))}>
        {codes.map((c) => (
          <option key={c} value={c}>
            {t(`${prefix}.${c}` as Key)}
          </option>
        ))}
      </select>
    </div>
  );

  const colorSelect = (k: 'Color1' | 'Color2' | 'Color3', labelKey: Key, allowNone: boolean) => (
    <div class="field">
      <label for={`f-${k}`}>{t(labelKey)}</label>
      <select id={`f-${k}`} name={k} value={String(form[k])} onChange={(e) => set(k, Number(e.currentTarget.value))}>
        {allowNone ? <option value="0">{t('add.none')}</option> : null}
        {meta.labels.colors.map((c) => (
          <option key={c.ColorID} value={c.ColorID}>
            {c.ColorName}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div class="add-page">
      <h1>{t('add.title')}</h1>
      <p class="lede">{t('add.intro')}</p>
      <div class="add-grid">
        <form class="panel add-form" onSubmit={(e) => e.preventDefault()} noValidate aria-label={t('add.title')}>
          <div class="field">
            <label for="f-name">{t('add.name')}</label>
            <input
              id="f-name"
              name="name"
              maxLength={60}
              value={form.name}
              aria-invalid={nameError}
              aria-describedby={nameError ? 'f-name-err' : undefined}
              onInput={(e) => {
                set('name', e.currentTarget.value);
                setNameError(false);
              }}
            />
            {nameError ? (
              <p id="f-name-err" class="error">
                {t('add.nameRequired')}
              </p>
            ) : null}
          </div>
          <div class="field">
            <label for="f-Type">{t('add.type')}</label>
            <select
              id="f-Type"
              name="Type"
              value={String(form.Type)}
              onChange={(e) => {
                const ty = Number(e.currentTarget.value);
                setForm((f) => ({ ...f, Type: ty, Breed1: DEFAULT_BREED[ty], Breed2: 0 }));
                setPublished(null);
              }}
            >
              <option value="1">{t('common.dog')}</option>
              <option value="2">{t('common.cat')}</option>
            </select>
          </div>
          {numberField('Age', 'add.age')}
          <div class="field">
            <label for="f-Breed1">{t('add.breed1')}</label>
            <select id="f-Breed1" name="Breed1" value={String(form.Breed1)} onChange={(e) => set('Breed1', Number(e.currentTarget.value))}>
              {breeds.map((b) => (
                <option key={b.BreedID} value={b.BreedID}>
                  {b.BreedName}
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="f-Breed2">{t('add.breed2')}</label>
            <select id="f-Breed2" name="Breed2" value={String(form.Breed2)} onChange={(e) => set('Breed2', Number(e.currentTarget.value))}>
              <option value="0">{t('add.none')}</option>
              {breeds.map((b) => (
                <option key={b.BreedID} value={b.BreedID}>
                  {b.BreedName}
                </option>
              ))}
            </select>
          </div>
          {codeSelect('Gender', 'add.gender', [1, 2, 3], 'add.gender')}
          {colorSelect('Color1', 'add.color1', false)}
          {colorSelect('Color2', 'add.color2', true)}
          {colorSelect('Color3', 'add.color3', true)}
          {codeSelect('MaturitySize', 'add.size', [1, 2, 3, 4], 'add.size')}
          {codeSelect('FurLength', 'add.fur', [1, 2, 3], 'add.fur')}
          {codeSelect('Vaccinated', 'add.vaccinated', [1, 2, 3], 'add.yn')}
          {codeSelect('Dewormed', 'add.dewormed', [1, 2, 3], 'add.yn')}
          {codeSelect('Sterilized', 'add.sterilized', [1, 2, 3], 'add.yn')}
          {codeSelect('Health', 'add.health', [1, 2, 3], 'add.health')}
          {numberField('Quantity', 'add.quantity')}
          {numberField('Fee', 'add.fee')}
          <div class="field">
            <label for="f-State">{t('add.state')}</label>
            <select id="f-State" name="State" value={String(form.State)} onChange={(e) => set('State', Number(e.currentTarget.value))}>
              {meta.labels.states.map((s) => (
                <option key={s.StateID} value={s.StateID}>
                  {s.StateName}
                </option>
              ))}
            </select>
          </div>
          {numberField('PhotoAmt', 'add.photos')}
          {numberField('VideoAmt', 'add.videos')}
          <div class="field field-wide">
            <label for="f-description">{t('add.description')}</label>
            <textarea
              id="f-description"
              name="description"
              rows={5}
              maxLength={5000}
              value={form.description}
              aria-describedby="f-description-count"
              onInput={(e) => set('description', e.currentTarget.value)}
            />
            <p id="f-description-count" class="hint" aria-live="polite" data-testid="word-count">
              {t('add.words', { n: words })}
            </p>
          </div>
          <div class="field">
            <label for="f-rescuer">{t('add.rescuer')}</label>
            <input id="f-rescuer" name="rescuer" maxLength={80} value={form.rescuer} onInput={(e) => set('rescuer', e.currentTarget.value)} />
          </div>
          {numberField('rescuer_listings', 'add.listings', <p class="hint">{t('add.listingsNote')}</p>)}
          <div class="field field-wide">
            <button type="button" class="btn btn-primary btn-wide" onClick={publish} data-testid="publish">
              {t('add.publish')}
            </button>
          </div>
          {published ? (
            <div class="field-wide published" role="status" data-testid="published">
              <p class="strong">{t('add.published')}</p>
              <label for="share-url">{t('add.shareLink')}</label>
              <input id="share-url" readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} data-testid="share-url" />
              <div class="row">
                <button
                  type="button"
                  class="btn"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareUrl).then(
                      () => setCopied(true),
                      () => setCopied(false),
                    );
                  }}
                >
                  {copied ? t('add.copied') : t('add.copy')}
                </button>
                <a class="btn" href={`#/c/${encodeCampaign(published)}`}>
                  {t('add.open')}
                </a>
              </div>
              <label for="embed">{t('add.embed')}</label>
              <textarea id="embed" readOnly rows={4} value={embed} data-testid="embed" />
              <p class="hint">{t('add.embedNote')}</p>
            </div>
          ) : null}
        </form>

        <aside class="panel live" aria-labelledby="live-title" data-testid="live">
          <h2 id="live-title">{t('add.live')}</h2>
          <BandChart probs={a.goal.probs} />
          <p>
            {t('card.longRisk', { p: fmtPct(a.goal.pLong, 1) })} · {t('pet.expDays', { d: a.goal.expDays.toFixed(1) })}
          </p>
          <h3>
            {t('pet.goal')}: <span data-testid="live-goal">{fmtRm(goalRm(a.goal))}</span>
          </h3>
          <GoalTable a={a} capDays={meta.cost.max_runway_days} />
          <h3>{t('pet.factors')}</h3>
          <Factors a={a} />
          <h3>{t('add.tips')}</h3>
          {tips.length === 0 ? (
            <p class="muted">{t('add.tipsNone')}</p>
          ) : (
            <ul class="tips" data-testid="tips">
              {tips.map((tip) => (
                <li key={tip.key}>
                  <span class="strong">{t(`add.tip.${tip.key}` as Key)}</span>
                  <br />
                  <span class="muted small">
                    {t('add.tipEffect', {
                      pp: `−${Math.abs(tip.deltaPp).toFixed(1)}`,
                      goal: `${tip.deltaGoalRm <= 0 ? '−' : '+'}${fmtRm(Math.abs(tip.deltaGoalRm))}`,
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p class="note">{t('add.tipsCaption')}</p>
        </aside>
      </div>
    </div>
  );
}
