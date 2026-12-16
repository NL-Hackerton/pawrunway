# ---
# jupyter:
#   jupytext:
#     text_representation:
#       extension: .py
#       format_name: percent
#   kernelspec:
#     display_name: Python 3
#     language: python
#     name: python3
# ---

# %% [markdown]
# # PawRunway — the model behind a care-runway fundraising system for PetFinder.my
#
# **What the product does.** PawRunway turns a pet profile into a fundraising goal. A gradient-boosted model
# predicts how long the animal is likely to wait for adoption (5 AdoptionSpeed bands). The expected wait is
# converted into a *care runway* (days of food and shelter care) plus the one-off vet items the profile says are
# still missing (vaccination, deworming, sterilisation, treatment). The same probabilities rank the donor feed
# and steer a corporate 1:1 matching pool toward animals that will wait longest, with equity caps so small
# rescuers and fast-adopting animals are not starved.
#
# **What this notebook contains (runs end to end, CPU only, a few minutes):**
#
# 1. Data and the *deployable* feature set (only fields a rescuer can type into a new-profile form)
# 2. Validation design: 5-fold `GroupKFold` by `RescuerID` (no rescuer appears in both train and validation)
# 3. Baselines: constant prior, a species/age rule, logistic regression
# 4. Main model: multiclass LightGBM, out-of-fold metrics (QWK, long-stay AUC, Brier, log loss)
# 5. Calibration and Brier decomposition
# 6. Error analysis by subgroup
# 7. Decision value: does the model pick the animals that really wait longest better than simple rules?
# 8. Reference model with Google-API sentiment and image metadata (upper bound, not deployable)
# 9. Negative results: description text model, Pawpularity photo-composition flags
# 10. Care runway: converting bands to days (right-censoring + sensitivity) and to a fundraising goal
# 11. What-if profile tips (model-based, explicitly non-causal)
# 12. Export: the final model as JSON for in-browser inference, a pure-Python evaluator, and a parity check
# 13. Synthetic demo profiles (no starter-data rows are published)
# 14. Abuse guard: documented synthetic card-testing logs, logistic risk score vs rules, 3 distribution shifts
# 15. Matching-pool allocation and equity simulation
# 16. Funds vs operating cost per 1,000 active users (Monte Carlo with sourced inputs)
# 17. Limitations
#
# Live system, source code and model card: see the links in the Kaggle Writeup.
# Data: PetFinder.my Adoption Prediction and Pawpularity starter data provided with this competition
# (non-commercial competition use; the public demo shows only synthetic profiles).

# %%
import json
import os
import time
from pathlib import Path

import lightgbm as lgb
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (brier_score_loss, cohen_kappa_score, log_loss, mean_squared_error,
                             average_precision_score, roc_auc_score, roc_curve)
from sklearn.model_selection import GroupKFold, KFold
from sklearn.preprocessing import OneHotEncoder

import warnings
warnings.filterwarnings("ignore", category=FutureWarning)
warnings.filterwarnings("ignore", category=DeprecationWarning)
warnings.filterwarnings("ignore", message=".*keyword-only.*")
SEED = 42
np.random.seed(SEED)
T0 = time.time()


def find_root():
    cands = [Path("/kaggle/input/petfinder-ai-fur-good"), Path("/kaggle/input/competitions/petfinder-ai-fur-good"),
             Path("data/raw"), Path("../data/raw")]
    for c in cands:
        if (c / "petfinder-adoption-prediction" / "train" / "train.csv").exists():
            return c
    for p in Path("/kaggle/input").glob("**/petfinder-adoption-prediction/train/train.csv"):
        return p.parents[2]
    raise FileNotFoundError("starter data not found")


ROOT = find_root()
ADOPT = ROOT / "petfinder-adoption-prediction"
PAW = ROOT / "petfinder-pawpularity-score"
ON_KAGGLE = str(ROOT).startswith("/kaggle")
OUT = Path("/kaggle/working/export") if ON_KAGGLE else Path(os.environ.get("PAWRUNWAY_OUT", "app/public"))
(OUT / "model").mkdir(parents=True, exist_ok=True)
(OUT / "data").mkdir(parents=True, exist_ok=True)
print("data root:", ROOT, "| export:", OUT, "| lightgbm", lgb.__version__)

# %% [markdown]
# ## 1. Data and the deployable feature set
#
# `AdoptionSpeed` bands: 0 = same day, 1 = 1–7 days, 2 = 8–30 days, 3 = 31–90 days, 4 = not adopted after 100 days.
# Band 4 is right-censored: we only know the wait exceeded 100 days.
#
# The product scores *new* profiles typed into a form, so the model may only use fields available at listing time.
# Sentiment scores and image labels in the starter data came from paid Google APIs; they are excluded from the
# deployable model and used only in Section 8 as an upper-bound reference.

# %%
train = pd.read_csv(ADOPT / "train" / "train.csv")
breeds = pd.read_csv(ADOPT / "breed_labels.csv")
states = pd.read_csv(ADOPT / "state_labels.csv")
colors = pd.read_csv(ADOPT / "color_labels.csv")
train["Description"] = train["Description"].fillna("")
y = train["AdoptionSpeed"].values
y_long = (y == 4).astype(int)
groups = train["RescuerID"].values
print(train.shape, "rescuers:", train.RescuerID.nunique())
print(pd.Series(y).value_counts(normalize=True).sort_index().round(3).rename("share of profiles"))

FORM_FIELDS = ["Type", "Age", "Breed1", "Breed2", "Gender", "Color1", "Color2", "Color3", "MaturitySize",
               "FurLength", "Vaccinated", "Dewormed", "Sterilized", "Health", "Quantity", "Fee", "State",
               "VideoAmt", "PhotoAmt"]
CATEGORICAL = ["Type", "Breed1", "Breed2", "Gender", "State"]


def build_features(df, rescuer_counts=None):
    f = df[FORM_FIELDS].copy().astype(float)
    words = df["Description"].fillna("").str.split().str.len().fillna(0)
    f["desc_words"] = words.astype(float)
    if rescuer_counts is None:
        rescuer_counts = df.groupby("RescuerID")["PetID"].transform("count")
    f["rescuer_listings"] = np.asarray(rescuer_counts, dtype=float)
    return f


X = build_features(train)
FEATURES = list(X.columns)
print(len(FEATURES), "deployable features:", FEATURES)

fig, ax = plt.subplots(1, 3, figsize=(15, 3.5))
pd.crosstab(train.Type.map({1: "dog", 2: "cat"}), y, normalize="index").plot.bar(stacked=True, ax=ax[0], title="AdoptionSpeed by species")
pd.crosstab(pd.cut(train.Age, [-1, 2, 6, 12, 36, 300], labels=["0-2m", "3-6m", "7-12m", "1-3y", "3y+"]), y, normalize="index").plot.bar(stacked=True, ax=ax[1], legend=False, title="by age")
pd.crosstab(pd.cut(train.PhotoAmt, [-1, 0, 1, 3, 6, 40], labels=["0", "1", "2-3", "4-6", "7+"]), y, normalize="index").plot.bar(stacked=True, ax=ax[2], legend=False, title="by photo count")
plt.tight_layout(); plt.show()
rc = train.RescuerID.value_counts()
print("rescuer concentration: top-10 rescuers list", round(rc.iloc[:10].sum() / len(train) * 100, 1), "% of profiles;",
      round((rc == 1).sum() / len(rc) * 100, 1), "% of rescuers list a single animal")

# %% [markdown]
# ## 2. Validation design
#
# Large rescuers list hundreds of animals with near-identical profiles. Random K-fold would let the model memorise
# rescuers and overstate accuracy, so every metric below is out-of-fold (OOF) under 5-fold `GroupKFold` grouped by
# `RescuerID`. QWK needs cut points on a continuous score; we fit them only on the training part of each fold.

# %%
FOLDS = list(GroupKFold(n_splits=5).split(X, y, groups))


def fit_thresholds(score, target):
    t = np.array([0.5, 1.5, 2.5, 3.5])
    for _ in range(3):
        for i in range(4):
            best_c, best_v = t[i], -1.0
            for c in np.linspace(t[i] - 0.5, t[i] + 0.5, 41):
                tt = np.sort(np.r_[t[:i], c, t[i + 1:]])
                v = cohen_kappa_score(target, np.digitize(score, tt), weights="quadratic")
                if v > best_v:
                    best_v, best_c = v, c
            t[i] = best_c
            t = np.sort(t)
    return t


def qwk_from_score(score):
    cls = np.zeros(len(y), int)
    for tr, va in FOLDS:
        cls[va] = np.digitize(score[va], fit_thresholds(score[tr], y[tr]))
    return cohen_kappa_score(y, cls, weights="quadratic")


def summarize(name, probs=None, score=None, p_long=None):
    row = {"model": name}
    if probs is not None:
        score = probs @ np.arange(5)
        p_long = probs[:, 4]
        row["log_loss"] = log_loss(y, np.clip(probs, 1e-6, 1))
    if score is not None:
        row["QWK"] = qwk_from_score(score)
    if p_long is not None:
        row["AUC_long"] = roc_auc_score(y_long, p_long)
        row["Brier_long"] = brier_score_loss(y_long, p_long)
    return row


RESULTS = []

# %% [markdown]
# ## 3. Baselines

# %%
prior = np.bincount(y, minlength=5) / len(y)
RESULTS.append(summarize("B0 constant prior", probs=np.tile(prior, (len(y), 1)) + np.random.RandomState(0).rand(len(y), 5) * 1e-9))

# B1: species x age-band frequency table learned on the training fold
age_band = pd.cut(train.Age, [-1, 2, 6, 12, 36, 1000], labels=False).values
key = train.Type.values * 10 + age_band
p_rule = np.zeros((len(y), 5))
for tr, va in FOLDS:
    tab = pd.crosstab(key[tr], y[tr]).reindex(columns=range(5), fill_value=0) + 1
    tab = tab.div(tab.sum(1), axis=0)
    p_rule[va] = tab.reindex(key[va]).fillna(pd.Series(prior)).values
RESULTS.append(summarize("B1 species x age-band rule", probs=p_rule))

# B2: multinomial logistic regression on one-hot categoricals + log numerics
lr_cat = ["Type", "Gender", "MaturitySize", "FurLength", "Vaccinated", "Dewormed", "Sterilized", "Health", "State"]
lr_num = ["Age", "Fee", "PhotoAmt", "VideoAmt", "Quantity", "desc_words", "rescuer_listings"]
p_lr = np.zeros((len(y), 5))
for tr, va in FOLDS:
    enc = OneHotEncoder(handle_unknown="ignore").fit(X.iloc[tr][lr_cat])
    def mat(idx):
        return np.hstack([enc.transform(X.iloc[idx][lr_cat]).toarray(), np.log1p(X.iloc[idx][lr_num].values)])
    m = LogisticRegression(max_iter=3000, C=0.5).fit(mat(tr), y[tr])
    p_lr[va] = m.predict_proba(mat(va))
RESULTS.append(summarize("B2 logistic regression", probs=p_lr))
pd.DataFrame(RESULTS).round(4)

# %% [markdown]
# ## 4. Main model: multiclass LightGBM
#
# Small trees (15 leaves), 0.05 learning rate; the number of rounds is chosen by early stopping inside each fold on a
# rescuer-grouped inner split, and the median is used for the final model.

# %%
PARAMS = dict(objective="multiclass", num_class=5, learning_rate=0.05, num_leaves=15, min_data_in_leaf=40,
              feature_fraction=0.8, bagging_fraction=0.8, bagging_freq=1, lambda_l2=1.0, verbose=-1,
              num_threads=4, seed=SEED, deterministic=True, force_row_wise=True)

p_gbm = np.zeros((len(y), 5))
best_rounds = []
for k, (tr, va) in enumerate(FOLDS):
    inner_tr, inner_va = next(GroupKFold(n_splits=5).split(tr, groups=groups[tr]))
    a, b = tr[inner_tr], tr[inner_va]
    m = lgb.train(PARAMS, lgb.Dataset(X.iloc[a], y[a], categorical_feature=CATEGORICAL), 1500,
                  valid_sets=[lgb.Dataset(X.iloc[b], y[b], categorical_feature=CATEGORICAL)],
                  callbacks=[lgb.early_stopping(100, verbose=False)])
    best_rounds.append(m.best_iteration)
    m = lgb.train(PARAMS, lgb.Dataset(X.iloc[tr], y[tr], categorical_feature=CATEGORICAL), m.best_iteration)
    p_gbm[va] = m.predict(X.iloc[va])
N_ROUNDS = int(np.median(best_rounds))
print("rounds per fold:", best_rounds, "-> final", N_ROUNDS)
RESULTS.append(summarize("M1 LightGBM (deployable)", probs=p_gbm))
res = pd.DataFrame(RESULTS).set_index("model").round(4)
res

# %% [markdown]
# **Second validation axis: geography.** Rescuer grouping guards against memorising rescuers; a deployment in a new
# region is a different shift. We hold out each of the three largest states in turn (train on all other states).

# %%
state_rows = []
for sid in train.State.value_counts().index[:3]:
    te = np.where(train.State.values == sid)[0]; tr_ = np.where(train.State.values != sid)[0]
    m = lgb.train(PARAMS, lgb.Dataset(X.iloc[tr_], y[tr_], categorical_feature=CATEGORICAL), N_ROUNDS)
    p = m.predict(X.iloc[te])
    state_rows.append({"held-out state": states.set_index("StateID").StateName.get(sid, sid), "n": len(te),
                       "AUC_long": roc_auc_score(y_long[te], p[:, 4]), "Brier_long": brier_score_loss(y_long[te], p[:, 4]),
                       "long-stay rate": y_long[te].mean(), "mean predicted": p[:, 4].mean()})
STATE_SHIFT = pd.DataFrame(state_rows).set_index("held-out state").round(3)
STATE_SHIFT

# %% [markdown]
# **Reading the table.** QWK is the original competition metric; `AUC_long` and `Brier_long` measure the decision the
# product actually uses: the probability that an animal waits more than 100 days. For context, the 2019 competition's
# top private-leaderboard scores were about 0.45 QWK using images, Google-API metadata and a different split; our
# deployable, rescuer-grouped setting is stricter.

# %% [markdown]
# ## 5. Calibration
#
# The goal calculator multiplies probabilities by days and ringgit, so probabilities must be calibrated, not just ranked.

# %%
def reliability(p, t, bins=10):
    q = np.quantile(p, np.linspace(0, 1, bins + 1))
    idx = np.clip(np.digitize(p, q[1:-1]), 0, bins - 1)
    df = pd.DataFrame({"p": p, "t": t, "b": idx}).groupby("b").agg(pred=("p", "mean"), obs=("t", "mean"), n=("t", "size"))
    return df


def brier_decomposition(p, t, bins=10):
    df = reliability(p, t, bins)
    base = t.mean()
    rel = (df.n * (df.pred - df.obs) ** 2).sum() / len(t)
    resn = (df.n * (df.obs - base) ** 2).sum() / len(t)
    return {"reliability(lower=better)": rel, "resolution(higher=better)": resn, "uncertainty": base * (1 - base)}


cal = {name: brier_decomposition(p[:, 4], y_long) for name, p in [("B2 logistic", p_lr), ("M1 LightGBM", p_gbm)]}
ece = {name: float((lambda d: (d.n * (d.pred - d.obs).abs()).sum() / len(y))(reliability(p[:, 4], y_long))) for name, p in [("B2 logistic", p_lr), ("M1 LightGBM", p_gbm)]}
display_cal = pd.DataFrame(cal).T.assign(ECE=pd.Series(ece)).round(4)
print(display_cal)
fig, ax = plt.subplots(1, 2, figsize=(11, 4))
for name, p in [("logistic", p_lr), ("LightGBM", p_gbm)]:
    r = reliability(p[:, 4], y_long)
    ax[0].plot(r.pred, r.obs, "o-", label=name)
ax[0].plot([0, 1], [0, 1], "k--", lw=1); ax[0].set(xlabel="predicted P(wait > 100 days)", ylabel="observed share", title="Reliability (OOF)"); ax[0].legend()
for name, p in [("rule", p_rule), ("logistic", p_lr), ("LightGBM", p_gbm)]:
    fpr, tpr, _ = roc_curve(y_long, p[:, 4]); ax[1].plot(fpr, tpr, label=f"{name} AUC={roc_auc_score(y_long, p[:, 4]):.3f}")
ax[1].plot([0, 1], [0, 1], "k--", lw=1); ax[1].set(title="Long-stay ROC (OOF)", xlabel="FPR", ylabel="TPR"); ax[1].legend()
plt.tight_layout(); plt.show()

# %% [markdown]
# ## 6. Error analysis by subgroup

# %%
def group_table(labels):
    rows = []
    for g in pd.unique(labels):
        m = labels == g
        if m.sum() < 50 or y_long[m].min() == y_long[m].max():
            continue
        rows.append({"group": g, "n": int(m.sum()), "long_stay_rate": y_long[m].mean(),
                     "mean_pred": p_gbm[m, 4].mean(), "AUC_long": roc_auc_score(y_long[m], p_gbm[m, 4]),
                     "Brier_long": brier_score_loss(y_long[m], p_gbm[m, 4])})
    return pd.DataFrame(rows).set_index("group").round(3)


rsize = train.groupby("RescuerID").PetID.transform("count")
SUBGROUPS = {
    "species": train.Type.map({1: "dog", 2: "cat"}).values,
    "age": pd.cut(train.Age, [-1, 2, 12, 1000], labels=["<=2m", "3-12m", ">12m"]).astype(str).values,
    "rescuer size": pd.cut(rsize, [0, 1, 10, 100000], labels=["1 listing", "2-10", ">10"]).astype(str).values,
    "photos": np.where(train.PhotoAmt == 0, "no photo", "has photo"),
    "fee": np.where(train.Fee > 0, "fee > 0", "free"),
}
ERR = pd.concat({k: group_table(v) for k, v in SUBGROUPS.items()})
ERR

# %% [markdown]
# **Where the model is weak.** Discrimination is lowest inside narrow groups where most signal is already used to
# define the group (e.g., adult animals), and single-listing rescuers have the least history. The goal calculator
# therefore shows the full band distribution, not a single number, and the product never hides an animal from the
# feed because of a low score (see the equity rules in Section 15).

# %% [markdown]
# ## 7. Decision value
#
# The model's job in the product is to pick which animals get fundraising priority. We compare picking the top 20%
# by predicted long-stay probability with simple rules a shelter could use without a model.

# %%
def capture(score, frac=0.2, rng=None):
    n = int(len(score) * frac)
    if rng is not None:
        score = score + rng.rand(len(score)) * 1e-9
    top = np.argsort(-score)[:n]
    return {"precision@20%": y_long[top].mean(), "share of all long-stay animals captured": y_long[top].sum() / y_long.sum()}


rng = np.random.RandomState(SEED)
adult_dog = ((train.Type == 1) & (train.Age >= 12)).astype(float).values + rng.rand(len(y)) * 1e-3
older = train.Age.values + rng.rand(len(y)) * 1e-3
DEC = pd.DataFrame({
    "random": capture(rng.rand(len(y))),
    "rule: adult dogs first": capture(adult_dog),
    "rule: oldest first": capture(older),
    "B1 species x age table": capture(p_rule[:, 4], rng=rng),
    "B2 logistic": capture(p_lr[:, 4]),
    "M1 LightGBM": capture(p_gbm[:, 4]),
}).T.round(3)
DEC["lift vs random"] = (DEC["precision@20%"] / y_long.mean()).round(2)

# rescuer-level bootstrap: resample rescuers (not rows) to respect the grouping
resc_codes, resc_idx = np.unique(groups, return_inverse=True)
members = pd.Series(np.arange(len(y))).groupby(resc_idx).apply(np.array).values
rng_b = np.random.RandomState(SEED)
CANDS = {"rule: oldest first": older, "B1 species x age table": p_rule[:, 4], "B2 logistic": p_lr[:, 4], "M1 LightGBM": p_gbm[:, 4]}
boot = {k: [] for k in CANDS}
for _ in range(300):
    pick = np.concatenate(members[rng_b.randint(len(members), size=len(members))])
    yy = y_long[pick]
    for k, s in CANDS.items():
        ss = s[pick] + rng_b.rand(len(pick)) * 1e-9
        top = np.argsort(-ss)[: int(len(pick) * 0.2)]
        boot[k].append(yy[top].sum() / yy.sum())
CI = pd.DataFrame({k: {"capture 2.5%": np.quantile(v, .025), "capture 97.5%": np.quantile(v, .975)} for k, v in boot.items()}).T.round(3)
DEC = DEC.join(CI)
diff = np.array(boot["M1 LightGBM"]) - np.array(boot["B1 species x age table"])
print(f"capture gain of M1 over the best rule-style baseline (B1): {diff.mean():.3f} (95% CI {np.quantile(diff, .025):.3f} to {np.quantile(diff, .975):.3f}, rescuer bootstrap)")
DEC

# %% [markdown]
# ## 8. Reference model with Google-API features (not deployable)
#
# How much accuracy do we give up by refusing features that a new profile cannot have? If the per-pet sentiment and
# image-metadata JSON files are attached, we add document sentiment and the top image label scores and re-run the
# same grouped CV. On a run without those files this section is skipped.

# %%
def load_reference_features(df):
    sdir, mdir = ADOPT / "train_sentiment", ADOPT / "train_metadata"
    if not sdir.exists() or not mdir.exists():
        return None
    rows = []
    for pid in df.PetID.values:
        r = {"sent_score": np.nan, "sent_mag": np.nan, "img_label_score": np.nan, "img_dom_red": np.nan,
             "img_crop_conf": np.nan}
        fp = sdir / f"{pid}.json"
        if fp.exists():
            js = json.load(open(fp, encoding="utf-8"))
            r["sent_score"] = js["documentSentiment"]["score"]; r["sent_mag"] = js["documentSentiment"]["magnitude"]
        fp = mdir / f"{pid}-1.json"
        if fp.exists():
            js = json.load(open(fp, encoding="utf-8"))
            if js.get("labelAnnotations"):
                r["img_label_score"] = js["labelAnnotations"][0]["score"]
            try:
                r["img_dom_red"] = js["imagePropertiesAnnotation"]["dominantColors"]["colors"][0]["color"].get("red", 0)
                r["img_crop_conf"] = js["cropHintsAnnotation"]["cropHints"][0]["confidence"]
            except (KeyError, IndexError):
                pass
        rows.append(r)
    return pd.DataFrame(rows, index=df.index)


REF = load_reference_features(train)
if REF is None:
    print("Sentiment/metadata folders not attached: reference comparison skipped.")
    REF_ROW = None
else:
    Xr = pd.concat([X, REF], axis=1)
    p_ref = np.zeros((len(y), 5))
    for tr, va in FOLDS:
        m = lgb.train(PARAMS, lgb.Dataset(Xr.iloc[tr], y[tr], categorical_feature=CATEGORICAL), N_ROUNDS)
        p_ref[va] = m.predict(Xr.iloc[va])
    REF_ROW = summarize("R1 LightGBM + Google-API features (reference)", probs=p_ref)
    print(pd.DataFrame([RESULTS[-1], REF_ROW]).set_index("model").round(4))

# %% [markdown]
# ## 9. Negative results
#
# **9a. Description text.** A TF-IDF + ridge score of the free-text description, computed with nested OOF inside
# each outer fold (so the score never sees its own validation rows), is added as a feature.
#
# **9b. Pawpularity photo-composition flags.** Can the 12 binary flags of the Pawpularity data (focus, eyes, near,
# blur, ...) predict the Pawpularity score well enough to drive a "photo tips" feature?

# %%
def nested_text_scores(tr, va):
    def fit_pred(a_idx, b_idx):
        v = TfidfVectorizer(max_features=8000, min_df=3, sublinear_tf=True, token_pattern=r"[a-z]{2,}")
        A = v.fit_transform(train.Description.iloc[a_idx])
        return Ridge(alpha=3.0).fit(A, y[a_idx]).predict(v.transform(train.Description.iloc[b_idx]))
    inner = np.zeros(len(tr))
    for a, b in KFold(5, shuffle=True, random_state=SEED).split(tr):
        inner[b] = fit_pred(tr[a], tr[b])
    return inner, fit_pred(tr, va)


p_txt = np.zeros((len(y), 5))
for tr, va in FOLDS:
    a, b = nested_text_scores(tr, va)
    Xt, Xv = X.iloc[tr].copy(), X.iloc[va].copy(); Xt["text_score"], Xv["text_score"] = a, b
    m = lgb.train(PARAMS, lgb.Dataset(Xt, y[tr], categorical_feature=CATEGORICAL), N_ROUNDS)
    p_txt[va] = m.predict(Xv)
TXT_ROW = summarize("N1 M1 + description TF-IDF score (nested)", probs=p_txt)

paw = pd.read_csv(PAW / "train.csv")
flags = [c for c in paw.columns if c not in ("Id", "Pawpularity")]
pw = paw.Pawpularity.values.astype(float)
oof_mean, oof_ridge, oof_gbm = np.zeros(len(pw)), np.zeros(len(pw)), np.zeros(len(pw))
for tr, va in KFold(5, shuffle=True, random_state=SEED).split(paw):
    oof_mean[va] = pw[tr].mean()
    oof_ridge[va] = Ridge(alpha=1.0).fit(paw[flags].values[tr], pw[tr]).predict(paw[flags].values[va])
    oof_gbm[va] = lgb.train(dict(objective="regression", learning_rate=0.03, num_leaves=7, min_data_in_leaf=50, verbose=-1, seed=SEED),
                            lgb.Dataset(paw[flags].values[tr], pw[tr]), 300).predict(paw[flags].values[va])
rmse = lambda p: float(np.sqrt(mean_squared_error(pw, p)))
NEG = pd.DataFrame([
    {"experiment": "Adoption: M1 deployable (no text)", "metric": "QWK / AUC_long", "value": f"{RESULTS[-1]['QWK']:.4f} / {RESULTS[-1]['AUC_long']:.4f}"},
    {"experiment": "Adoption: M1 + nested description score", "metric": "QWK / AUC_long", "value": f"{TXT_ROW['QWK']:.4f} / {TXT_ROW['AUC_long']:.4f}"},
    {"experiment": "Pawpularity: predict the mean", "metric": "RMSE", "value": f"{rmse(oof_mean):.3f}"},
    {"experiment": "Pawpularity: ridge on 12 flags", "metric": "RMSE", "value": f"{rmse(oof_ridge):.3f}"},
    {"experiment": "Pawpularity: LightGBM on 12 flags", "metric": "RMSE", "value": f"{rmse(oof_gbm):.3f}"},
]).set_index("experiment")
NEG

# %% [markdown]
# Neither signal earns a place in the product: the description score gives no meaningful gain in grouped OOF metrics
# (differences in the third decimal, within run-to-run noise), and the
# composition flags reduce Pawpularity RMSE by well under 1% relative to predicting the mean. The product therefore
# uses only the description *length* and the *number* of photos, and does not show photo-composition advice.

# %% [markdown]
# ## 10. Care runway: from bands to days to a fundraising goal
#
# Expected days in care = Σ_k P(band k) × d_k, with band representative days d = (0.5, 4, 19, 60, D4). Band 4 is
# censored at 100 days; D4 = 150 is an assumption, and the table below shows the goal under D4 ∈ {100, 150, 180, 270}.
#
# Goal (RM) = min(expected days, 180) × daily care cost + missing one-off vet items. Daily care: dog RM180/month,
# cat RM120/month (inside the RM100–240 per-animal monthly range computed from Malaysian shelter budgets). Vet items:
# vaccination RM50, sterilisation RM120 (cat) / RM180 (dog) (SPCA Selangor price list), deworming RM15 and
# treatment RM150 (minor injury) / RM600 (serious injury) are assumptions. Profiles listing several animals
# (Quantity > 1) multiply care and vet costs.

# %%
COST = {
    "band_days": [0.5, 4.0, 19.0, 60.0, 150.0],
    "band_labels": ["same day", "1-7 days", "8-30 days", "31-90 days", "100+ days"],
    "max_runway_days": 180,
    "daily_care_rm": {"1": 180 / 30, "2": 120 / 30},
    "vaccination_rm": 50, "deworming_rm": 15,
    "sterilisation_rm": {"1": 180, "2": 120},
    "treatment_rm": {"1": 0, "2": 150, "3": 600},
    "sources": {
        "daily_care": "[calc] RM100-240 per animal per month from published Malaysian shelter budgets (SPCA Kota Kinabalu, MDDB, Save The Strays)",
        "sterilisation_vaccination": "[lit] SPCA Selangor clinic prices: spay/neuter cat RM120, dog RM180; vaccination RM50",
        "deworming_treatment": "[assumption] deworming RM15, minor injury RM150, serious injury RM600",
        "band4_days": "[assumption] band 4 is censored at 100 days; 150 used, sensitivity 100/180/270 reported",
    },
}


def care_goal(probs, row, band_days=None):
    d = np.array(band_days or COST["band_days"])
    exp_days = float(probs @ d)
    sp = str(int(row["Type"]))
    q = max(1, int(row["Quantity"]))
    care = min(exp_days, COST["max_runway_days"]) * COST["daily_care_rm"][sp] * q
    vet = 0.0
    if row["Vaccinated"] != 1: vet += COST["vaccination_rm"] * q
    if row["Dewormed"] != 1: vet += COST["deworming_rm"] * q
    if row["Sterilized"] != 1: vet += COST["sterilisation_rm"][sp] * q
    vet += COST["treatment_rm"][str(int(row["Health"]))] * q
    return exp_days, care, vet


sens = []
for d4 in [100, 150, 180, 270]:
    bd = COST["band_days"][:4] + [d4]
    g = np.array([sum(care_goal(p_gbm[i], X.iloc[i], bd)[1:]) for i in range(0, len(y), 5)])
    sens.append({"band-4 days": d4, "median goal RM": np.median(g), "p90 goal RM": np.quantile(g, 0.9), "mean goal RM": g.mean()})
SENS = pd.DataFrame(sens).set_index("band-4 days").round(0)
SENS

# %% [markdown]
# Goals scale roughly linearly with the band-4 assumption, so the app shows the assumption next to every goal and
# lets shelters override the daily care cost. Ranking (who gets priority) does not depend on D4 at all.

# %% [markdown]
# ## 11. What-if profile tips (model-based, not causal)
#
# The app tells rescuers which *changeable* profile fields move the predicted long-stay probability. These are
# associations learned from observational data, not causal effects; the app labels them as such. We check that the
# suggested direction is stable across the population before showing a tip.

# %%
final = lgb.train(PARAMS, lgb.Dataset(X, y, categorical_feature=CATEGORICAL), N_ROUNDS)
base_p = final.predict(X)[:, 4]
def _min_leaf(node):
    return node["leaf_count"] if "leaf_value" in node else min(_min_leaf(node["left_child"]), _min_leaf(node["right_child"]))
print("smallest number of training profiles behind any exported leaf:", min(_min_leaf(t["tree_structure"]) for t in final.dump_model()["tree_info"]))
TIPS = {
    "photos -> at least 5": lambda d: d.assign(PhotoAmt=np.maximum(d.PhotoAmt, 5)),
    "vaccinated + dewormed": lambda d: d.assign(Vaccinated=1.0, Dewormed=1.0),
    "adoption fee -> 0": lambda d: d.assign(Fee=0.0),
    "description -> at least 60 words": lambda d: d.assign(desc_words=np.maximum(d.desc_words, 60)),
    "add a video": lambda d: d.assign(VideoAmt=np.maximum(d.VideoAmt, 1)),
}
rows = []
for name, fn in TIPS.items():
    Xc = fn(X.copy()); changed = (Xc.values != X.values).any(1)
    delta = final.predict(Xc)[:, 4][changed] - base_p[changed]
    rows.append({"tip": name, "profiles affected": int(changed.sum()), "mean change in P(long stay)": delta.mean(),
                 "share where it helps": (delta < 0).mean()})
WHATIF = pd.DataFrame(rows).set_index("tip").round(4)
WHATIF

# %% [markdown]
# The app shows a tip only when it lowers the predicted probability for that specific profile, and always with the
# caption "association in historical data, not a guarantee".

# %% [markdown]
# ## 12. Export for in-browser inference and parity check
#
# The trained booster is dumped to a compact JSON (split feature, threshold, categorical sets, children, node values).
# The web app evaluates the same JSON in TypeScript, so there is no inference server and the inference cost is zero.
# Below, a pure-Python evaluator of that JSON is compared with LightGBM's own predictions on every training row, and
# 200 rows are saved as parity vectors that the app's test suite must reproduce.

# %%
def export_booster(booster, feature_names, categorical):
    dump = booster.dump_model()
    trees = []
    for ti in dump["tree_info"]:
        sf, th, dt, cs, L, R, iv, lv = [], [], [], {}, [], [], [], []

        def walk(node):
            if "leaf_value" in node:
                lv.append(round(node["leaf_value"], 10))
                return ~(len(lv) - 1)
            i = len(sf)
            sf.append(node["split_feature"]); iv.append(round(node["internal_value"], 10))
            if node["decision_type"] == "==":
                dt.append(1); th.append(0); cs[str(i)] = [int(v) for v in str(node["threshold"]).split("||")]
            else:
                dt.append(0); th.append(node["threshold"])
            L.append(None); R.append(None)
            L[i] = walk(node["left_child"]); R[i] = walk(node["right_child"])
            return i

        root = ti["tree_structure"]
        if "leaf_value" in root:
            lv.append(round(root["leaf_value"], 10))
        else:
            walk(root)
        trees.append({"sf": sf, "th": th, "dt": dt, "cs": cs, "l": L, "r": R, "iv": iv, "lv": lv})
    return {"format": "pawrunway-gbm-v1", "objective": "multiclass", "num_class": dump["num_class"],
            "feature_names": feature_names, "categorical": categorical, "trees": trees}


def eval_tree(t, x):
    if not t["sf"]:
        return t["lv"][0]
    i = 0
    while True:
        v = x[t["sf"][i]]
        if t["dt"][i] == 1:
            go_left = (not np.isnan(v)) and v >= 0 and float(v).is_integer() and int(v) in t["_set"][i]
        else:
            go_left = v <= t["th"][i]
        nxt = t["l"][i] if go_left else t["r"][i]
        if nxt < 0:
            return t["lv"][~nxt]
        i = nxt


def predict_json(model, Xm):
    for t in model["trees"]:
        t["_set"] = {int(k): set(v) for k, v in t["cs"].items()}
    K = model["num_class"]
    raw = np.zeros((len(Xm), K))
    for j, t in enumerate(model["trees"]):
        k = j % K
        raw[:, k] += [eval_tree(t, x) for x in Xm]
    for t in model["trees"]:
        del t["_set"]
    e = np.exp(raw - raw.max(1, keepdims=True))
    return e / e.sum(1, keepdims=True)


STAY = export_booster(final, FEATURES, CATEGORICAL)
t1 = time.time()
p_json = predict_json(STAY, X.values)
p_lgb = final.predict(X)
parity_max = float(np.abs(p_json - p_lgb).max())
print(f"trees: {len(STAY['trees'])} | max |JSON - LightGBM| over {len(X)} rows = {parity_max:.2e} | python eval {time.time()-t1:.1f}s")
assert parity_max < 1e-6
with open(OUT / "model" / "stay_model.json", "w") as f:
    json.dump(STAY, f, separators=(",", ":"))
# Parity vectors are synthetic (each column drawn independently from its marginal, plus boundary cases),
# so no starter-data row is published with the app.
rs_par = np.random.RandomState(SEED)
par = np.column_stack([X[c].values[rs_par.randint(len(X), size=200)] for c in FEATURES])
bounds = {"Age": [0, 255], "Quantity": [1, 20], "Fee": [0, 3000], "PhotoAmt": [0, 30], "desc_words": [0, 1000],
          "rescuer_listings": [1, 1000], "Breed1": [0, 999]}
for j, (c, vals) in enumerate(bounds.items()):
    for k, v in enumerate(vals):
        par[2 * j + k, FEATURES.index(c)] = v
p_par = predict_json(STAY, par)
assert np.abs(p_par - final.predict(pd.DataFrame(par, columns=FEATURES))).max() < 1e-6
with open(OUT / "model" / "parity.json", "w") as f:
    json.dump({"features": FEATURES, "synthetic": True, "rows": par.tolist(), "probs": p_par.tolist()}, f)
print("stay_model.json size:", round((OUT / "model" / "stay_model.json").stat().st_size / 1024), "KB")

# %% [markdown]
# Per-prediction explanations in the app use path attribution (Saabas): for each tree, the change in node value along
# the decision path is credited to the split feature. It is cheap enough to run on a phone and identical in Python
# and TypeScript.

# %%
def saabas(model, x, cls=4):
    K = model["num_class"]
    contrib = np.zeros(len(model["feature_names"])); bias = 0.0
    for j, t in enumerate(model["trees"]):
        if j % K != cls or not t["sf"]:
            continue
        sets = {int(k): set(v) for k, v in t["cs"].items()}
        i = 0; bias += t["iv"][0]
        while True:
            v = x[t["sf"][i]]
            if t["dt"][i] == 1:
                go_left = (not np.isnan(v)) and v >= 0 and float(v).is_integer() and int(v) in sets[i]
            else:
                go_left = v <= t["th"][i]
            nxt = t["l"][i] if go_left else t["r"][i]
            val = t["lv"][~nxt] if nxt < 0 else t["iv"][nxt]
            contrib[t["sf"][i]] += val - t["iv"][i]
            if nxt < 0:
                break
            i = nxt
    return bias, contrib


def raw_class_score(model, x, cls=4):
    K = model["num_class"]
    for t in model["trees"]:
        t["_set"] = {int(k): set(v) for k, v in t["cs"].items()}
    s = sum(eval_tree(t, x) for j, t in enumerate(model["trees"]) if j % K == cls)
    for t in model["trees"]:
        del t["_set"]
    return s


b, c = saabas(STAY, X.values[0])
print(f"Saabas check (row 0): bias + contributions = {b + c.sum():.8f}, raw class-4 score = {raw_class_score(STAY, X.values[0]):.8f}")
print(pd.Series(c, index=FEATURES).sort_values(key=np.abs, ascending=False).head(5).round(4))

# %% [markdown]
# ## 13. Synthetic demo profiles
#
# The starter data may not be redistributed, so the public demo never shows real rows, descriptions or photos.
# Demo profiles are synthetic: each field is drawn independently from the per-species marginal distribution
# (no real row is copied), names come from a fixed list, and descriptions are templated. Each carries `synthetic: true`.

# %%
NAMES = ["Milo", "Luna", "Bobby", "Coco", "Oyen", "Tompok", "Comel", "Bella", "Max", "Kiki", "Putih", "Hitam",
         "Ginger", "Snowy", "Lucky", "Momo", "Rocky", "Nala", "Simba", "Mochi", "Belang", "Manja", "Tiger", "Daisy",
         "Brownie", "Sushi", "Pepper", "Kopi", "Teh", "Sambal", "Roti", "Nasi", "Durian", "Ciku", "Mangga", "Pisang"]
rs = np.random.RandomState(7)
breed_name = dict(zip(breeds.BreedID, breeds.BreedName)); breed_name[0] = ""
color_name = dict(zip(colors.ColorID, colors.ColorName)); color_name[0] = ""
state_name = dict(zip(states.StateID, states.StateName))
demo = []
for i in range(36):
    sp = 1 if i % 2 == 0 else 2
    pool = X[train.Type == sp]
    rec = {c: float(pool[c].values[rs.randint(len(pool))]) for c in FEATURES}
    rec["Type"] = float(sp); rec["Quantity"] = 1.0
    rec["Age"] = float(min(rec["Age"], 96))
    rec["Breed2"] = 0.0 if rs.rand() < 0.7 else rec["Breed2"]
    rec["rescuer_listings"] = float(rs.choice([1, 3, 8, 25, 60]))
    p = predict_json(STAY, np.array([[rec[c] for c in FEATURES]]))[0]
    ed, care, vet = care_goal(p, rec)
    nm, kind = NAMES[i % len(NAMES)], ("dog" if sp == 1 else "cat")
    temper = ["playful", "gentle", "curious", "calm", "affectionate", "shy at first but sweet"][rs.randint(6)]
    article = "an" if temper[0] in "aeiou" else "a"
    parts = [f"{nm} is {article} {temper} {kind}, about {int(rec['Age'])} month{'s' if int(rec['Age']) != 1 else ''} old."]
    parts.append(("Vaccinated" if rec["Vaccinated"] == 1 else "Still needs vaccination") + "; "
                 + ("dewormed." if rec["Dewormed"] == 1 else "deworming still needed."))
    parts.append("Already sterilised." if rec["Sterilized"] == 1 else "Needs to be sterilised before adoption.")
    if rec["Health"] > 1:
        parts.append("Recovering from an injury and needs a little extra vet care.")
    parts.append("Synthetic demo profile: not a real animal.")
    demo.append({
        "id": f"demo-{i+1:03d}", "synthetic": True, "name": NAMES[i % len(NAMES)],
        "species": "dog" if sp == 1 else "cat", "features": rec,
        "breed": breed_name.get(int(rec["Breed1"]), "Mixed Breed"), "state": state_name.get(int(rec["State"]), "Selangor"),
        "color": color_name.get(int(rec["Color1"]), ""),
        "rescuer": rs.choice(["Rumah Kucing Comel (synthetic)", "Klang Valley Paws (synthetic)", "Penang Stray Friends (synthetic)", "Ipoh Rescue Circle (synthetic)", "Solo rescuer Aina (synthetic)", "Johor Furkids (synthetic)"]),
        "description": " ".join(parts),
        "raised_rm": int(rs.choice([0, 0, 30, 80, 150, 300])),
    })
with open(OUT / "data" / "demo_pets.json", "w") as f:
    json.dump(demo, f, indent=1)
print(len(demo), "synthetic profiles written")

# %% [markdown]
# ## 14. Abuse guard: card testing and bot donations
#
# Donation forms are a favourite target for *card testing*: fraudsters push many small charges with stolen cards to
# find live ones. No public dataset of donation-form abuse exists, so we generate **documented synthetic** checkout
# logs whose fraud patterns follow Stripe's published card-testing guidance (bursts of attempts, many cards per device,
# minimum amounts, very short dwell time, high decline ratios). We then test whether a logistic risk score beats
# simple velocity rules, including under three distribution shifts the attacker could choose.
#
# These are synthetic results: they show that the scoring logic behaves sensibly, not real-world detection rates.

# %%
ABUSE_FEATURES = ["attempts_10m_ip", "cards_1h_device", "log_amount", "is_min_amount", "decline_ratio_1h",
                  "log_dwell_s", "new_device", "method_card"]


def gen_checkouts(n, fraud_rate, rng, shift=None):
    legit = int(n * (1 - fraud_rate)); fr = n - legit
    retry = rng.rand(legit) < 0.06          # honest donors retrying after a bank decline
    family = rng.rand(legit) < 0.05         # shared family devices / donors switching cards
    L = pd.DataFrame({
        "attempts_10m_ip": rng.poisson(0.3, legit) + 1 + retry * rng.poisson(2, legit),
        "cards_1h_device": 1 + family * (1 + rng.poisson(0.5, legit)),
        "amount": np.where(rng.rand(legit) < 0.1, 5.0, np.round(np.exp(rng.normal(np.log(40), 0.8, legit)))),
        "dwell_s": np.exp(rng.normal(np.log(60), 1.1, legit)),   # returning donors with autofill can be fast
        "decline_ratio_1h": np.clip(rng.beta(1, 12, legit) + retry * rng.beta(3, 3, legit), 0, 1),
        "new_device": rng.rand(legit) < 0.6, "method_card": rng.rand(legit) < 0.35, "fraud": 0})
    careful = rng.rand(fr) < 0.4            # 40% of testers are slower, more careful scripts
    att = np.where(careful, rng.poisson(2.5, fr) + 1, rng.poisson(12, fr) + 3)
    cards = np.minimum(att, np.where(careful, rng.poisson(1.5, fr) + 1, rng.poisson(6, fr) + 2))
    amt = np.where(rng.rand(fr) < 0.7, 5.0, np.round(np.exp(rng.normal(np.log(20), 0.6, fr))))
    dwell = np.where(careful, np.exp(rng.normal(np.log(20), 0.9, fr)), np.exp(rng.normal(np.log(4), 0.6, fr)))
    decl = np.clip(np.where(careful, rng.beta(3, 4, fr), rng.beta(6, 3, fr)), 0, 1)
    if shift == "slow-and-low":      # rotate IPs and slow down: few attempts per IP, still many cards per device
        att = rng.poisson(1.0, fr) + 1; cards = rng.poisson(3, fr) + 2
    if shift == "human-like dwell":  # bot waits like a human before paying
        dwell = np.exp(rng.normal(np.log(60), 0.8, fr))
    if shift == "high-amount":       # tests with large amounts (no minimum-amount signal)
        amt = np.round(np.exp(rng.normal(np.log(500), 0.3, fr)))
    F = pd.DataFrame({"attempts_10m_ip": att, "cards_1h_device": cards, "amount": amt, "dwell_s": dwell,
                      "decline_ratio_1h": decl, "new_device": rng.rand(fr) < 0.95, "method_card": rng.rand(fr) < 0.97, "fraud": 1})
    D = pd.concat([L, F], ignore_index=True).sample(frac=1, random_state=int(rng.randint(1e9)))
    D["amount"] = D.amount.clip(5, 5000)
    return D


def abuse_matrix(D):
    return np.column_stack([D.attempts_10m_ip, D.cards_1h_device, np.log(D.amount), (D.amount <= 5).astype(float),
                            D.decline_ratio_1h, np.log(D.dwell_s), D.new_device.astype(float), D.method_card.astype(float)])


rng_a = np.random.RandomState(2027)
train_logs = gen_checkouts(40000, 0.02, rng_a)
Xa = abuse_matrix(train_logs); mu, sd = Xa.mean(0), Xa.std(0) + 1e-9
abuse_lr = LogisticRegression(max_iter=2000, C=1.0, class_weight="balanced").fit((Xa - mu) / sd, train_logs.fraud)


def abuse_score(D):
    return abuse_lr.predict_proba((abuse_matrix(D) - mu) / sd)[:, 1]


def rule_flag(D):
    return ((D.attempts_10m_ip > 5) | (D.cards_1h_device > 3)).astype(float).values


# block threshold chosen on a separate synthetic validation set for 0.5% false-positive rate on legitimate donors
val_logs = gen_checkouts(40000, 0.02, np.random.RandomState(11))
s_val = abuse_score(val_logs)
BLOCK_T = float(np.quantile(s_val[val_logs.fraud.values == 0], 0.995))
REVIEW_T = float(np.quantile(s_val[val_logs.fraud.values == 0], 0.97))
rows = []
for shift in [None, "slow-and-low", "human-like dwell", "high-amount"]:
    D = gen_checkouts(40000, 0.02, np.random.RandomState(99), shift)
    s = abuse_score(D); r = rule_flag(D); t = D.fraud.values
    rows.append({"test scenario": shift or "same distribution",
                 "rule recall": r[t == 1].mean(), "rule FPR": r[t == 0].mean(),
                 "model PR-AUC": average_precision_score(t, s), "model recall @block": (s[t == 1] >= BLOCK_T).mean(),
                 "model FPR @block": (s[t == 0] >= BLOCK_T).mean(),
                 "model+rule recall": np.maximum(s >= BLOCK_T, r)[t == 1].mean(),
                 "model+rule FPR": np.maximum(s >= BLOCK_T, r)[t == 0].mean()})
ABUSE = pd.DataFrame(rows).set_index("test scenario").round(3)
with open(OUT / "model" / "abuse_model.json", "w") as f:
    json.dump({"format": "pawrunway-logit-v1", "features": ABUSE_FEATURES, "mean": mu.tolist(), "std": sd.tolist(),
               "coef": abuse_lr.coef_[0].tolist(), "intercept": float(abuse_lr.intercept_[0]),
               "block_threshold": BLOCK_T, "review_threshold": REVIEW_T,
               "rules": {"max_attempts_10m_ip": 5, "max_cards_1h_device": 3, "min_amount_rm": 5},
               "synthetic": True}, f, indent=1)
ABUSE

# %% [markdown]
# A plain velocity rule (more than 5 attempts per IP in 10 minutes or more than 3 cards per device in an hour) misses
# the careful testers that make up 40% of the synthetic attackers. At a block threshold set for 0.5% false positives
# on legitimate donors, the risk score recovers most of them, and the deployed combination (score OR rule) keeps
# false positives near 1.4%. The hardest shift is the *high-amount* tester: without the minimum-amount signal,
# recall drops to roughly two thirds. That is where Cloudflare Turnstile and the payment gateway's own fraud
# screening (card-network velocity, 3-D Secure) must take over; the app treats the score as one layer, not the
# whole defence.

# %% [markdown]
# ## 15. Matching-pool allocation and equity
#
# A corporate sponsor funds a 1:1 match pool. Pure "longest wait first" would send everything to a few animals of a
# few large rescuers. The deployed rule: weight animals by remaining goal × P(long stay), cap any one rescuer
# at 25% of the pool, and reserve a 15% floor spread across animals predicted to be adopted within 30 days (their
# vet items still need money). We compare three policies on 500 synthetic campaigns using model predictions on
# held-out (OOF) profiles.

# %%
def gini(x):
    x = np.sort(np.asarray(x, float)); n = len(x)
    return 0.0 if x.sum() == 0 else float((2 * np.arange(1, n + 1) - n - 1) @ x / (n * x.sum()))


def allocate(goal, p_long, p_fast, rescuer, pool, policy, cap=0.25, floor=0.15):
    goal = goal.astype(float)
    if policy == "equal split":
        w = np.ones_like(goal)
    elif policy == "longest wait first":
        w = goal * p_long ** 3
    else:
        w = goal * p_long
    alloc = np.zeros_like(goal)
    budget = pool
    if policy == "PawRunway (caps + floor)":
        fast = p_fast > 0.5
        if fast.any():
            f = floor * pool * goal * fast / (goal * fast).sum()
            alloc += np.minimum(f, goal); budget -= alloc.sum()
    for _ in range(50):
        room = goal - alloc
        if budget <= 1e-6 or room.sum() <= 1e-6:
            break
        ww = w * (room > 0)
        if policy == "PawRunway (caps + floor)":
            for r in np.unique(rescuer):
                if alloc[rescuer == r].sum() >= cap * pool:
                    ww[rescuer == r] = 0
        if ww.sum() == 0:
            break
        add = np.minimum(budget * ww / ww.sum(), room)
        if policy == "PawRunway (caps + floor)":
            for r in np.unique(rescuer):
                m = rescuer == r; head = cap * pool - alloc[m].sum()
                if add[m].sum() > max(head, 0) and add[m].sum() > 0:
                    add[m] *= max(head, 0) / add[m].sum()
        alloc += add; budget -= add.sum()
    return alloc


rs_eq = np.random.RandomState(5)
idx = rs_eq.choice(len(y), 500, replace=False)
goals = np.array([sum(care_goal(p_gbm[i], X.iloc[i])[1:]) for i in idx])
pl = p_gbm[idx, 4]; pf = p_gbm[idx, :3].sum(1)
resc = train.RescuerID.values[idx]
big = pd.Series(resc).map(pd.Series(resc).value_counts()).values > 1
POOL = 0.2 * goals.sum()
rows = []
for pol in ["equal split", "longest wait first", "PawRunway (caps + floor)"]:
    a = allocate(goals, pl, pf, resc, POOL, pol)
    rows.append({"policy": pol, "share to true long-stay animals": a[y_long[idx] == 1].sum() / a.sum(),
                 "share to animals adopted <= 30 days": a[y[idx] <= 2].sum() / a.sum(),
                 "max share of one rescuer": pd.Series(a).groupby(resc).sum().max() / a.sum(),
                 "animals receiving any match": (a > 1).mean(), "Gini across animals": gini(a)})
# ablation: separate what the model contributes from what the equity rules contribute
rule_score = p_rule[idx, 4]
for pol, sc, label in [("PawRunway (caps + floor)", rule_score, "ablation: caps + floor with rule-table scores (no model)"),
                       ("longest wait first", pl, "ablation: model ranking without caps/floor")]:
    a = allocate(goals, sc, p_rule[idx, :3].sum(1) if sc is rule_score else pf, resc, POOL, pol)
    rows.append({"policy": label, "share to true long-stay animals": a[y_long[idx] == 1].sum() / a.sum(),
                 "share to animals adopted <= 30 days": a[y[idx] <= 2].sum() / a.sum(),
                 "max share of one rescuer": pd.Series(a).groupby(resc).sum().max() / a.sum(),
                 "animals receiving any match": (a > 1).mean(), "Gini across animals": gini(a)})
EQUITY = pd.DataFrame(rows).set_index("policy").round(3)
EQUITY

# %% [markdown]
# **Gaming the goal.** Could a rescuer inflate inputs to raise an animal's goal? We inflate each manipulable field
# and measure the change in goal. Because PawRunway releases money per actual day in care (not as a lump sum) and
# rolls any remainder to the rescuer's other animals after adoption, an inflated goal does not translate into more
# money paid out; the table shows how large the attempted distortion would be.

# %%
def goals_for(frame):
    probs = final.predict(frame)
    return np.array([sum(care_goal(p, r)[1:]) for p, r in zip(probs, frame.to_dict("records"))])


sub = X.iloc[::10].copy()
base_goal = goals_for(sub)
rows = []
for name, fn in {"rescuer_listings x10": lambda d: d.assign(rescuer_listings=d.rescuer_listings * 10),
                 "photos -> 0": lambda d: d.assign(PhotoAmt=0.0),
                 "description -> 0 words": lambda d: d.assign(desc_words=0.0),
                 "claim not vaccinated/dewormed/sterilised": lambda d: d.assign(Vaccinated=2.0, Dewormed=2.0, Sterilized=2.0)}.items():
    g = goals_for(fn(sub.copy()))
    rows.append({"manipulation": name, "median goal change RM": np.median(g - base_goal),
                 "p90 goal change RM": np.quantile(g - base_goal, 0.9), "median relative change": np.median((g - base_goal) / base_goal)})
GAMING = pd.DataFrame(rows).set_index("manipulation").round(2)
GAMING

# %% [markdown]
# **Reading the equity table.** Pure "longest wait first" concentrates the pool (Gini ≈ 0.85, one rescuer gets a
# quarter, a fifth of animals get nothing). The deployed rule gives every animal some match, caps the largest rescuer
# share far below the 25% ceiling, and still directs more money to animals that truly waited 100+ days than equal
# splitting does. The ablation row shows the model's own contribution: with the same caps and floor, swapping the
# model for the species × age table lowers the share reaching true long-stay animals.

# %% [markdown]
# ## 16. Funds raised vs operating cost per 1,000 active users
#
# Inputs (uniform ranges sampled 5,000 times per scenario) and their sources:
#
# | input | conservative | base | optimistic | source |
# |---|---|---|---|---|
# | share of active users who open a donation page | 10–20% | 18–32% | 30–50% | assumption |
# | donation-page conversion | 3–7% | 6–10% | 9–13% | M+R Benchmarks 2025: animal welfare 8%, desktop 11%, mobile 8% |
# | one-time gift (RM) | 20–40 | 40–90 | 80–200 | Malaysian rescue crowdfunding: RM56 and RM208 per donor (campaign total ÷ donors); BNM 2025 average e-money payment RM43 |
# | monthly gift (RM) | 15–25 | 25–60 | 80–150 | Malaysian shelter sponsorship tiers RM88–150/month (KL Pooch, MDDB, Second Chance) |
# | share choosing monthly | 3–7% | 6–12% | 12–18% | Fundraise Up 2025: 9% of donors choose recurring |
# | monthly donor retention after 12 months | 60% | 71% | 80% | M+R 2026: 71% |
# | 1:1 match uplift on revenue | 0% | 0–19% | 10–19% | Karlan & List (2007): +19%; Malaysian 1:1 precedent: Perfect Companion × PAWS "You Donate, We Match" |
# | payment fee | card 3%+RM1 for all | wallet 1.5% < RM100, FPX RM1.25 ≥ RM100 | ToyyibPay nonprofit FPX RM0 | Billplz, Stripe, ToyyibPay price lists |
# | ops staff time | – | 4 h × RM20 (assumption; statutory minimum ≈ RM9.9/h incl. EPF) | – | Malaysian minimum wage order |
#
# Operating cost: static hosting + one serverless checkout function. Inference runs in the visitor's browser, so its
# marginal cost is 0. Measured transfer per session (app bundle + model JSON, gzip) is filled in below from the build.

# %%
# measured from the production build: JS 30 KB + CSS 3 KB + HTML 1 KB + meta/demo JSON 10 KB (gzip); model JSON added below
BUILD = {"first_visit_kb_gzip": 45, "model_json_kb_gzip": 0, "sessions_per_mau": 3, "checkout_calls_per_mau": 0.3}
import zlib
_z = zlib.compressobj(9, zlib.DEFLATED, 31)
_raw = open(OUT / "model" / "stay_model.json", "rb").read()
stay_kb_gz = len(_z.compress(_raw) + _z.flush()) / 1024  # gzip level 9, same as the app build
BUILD["model_json_kb_gzip"] = round(stay_kb_gz)
gb_per_1000 = 1000 * BUILD["sessions_per_mau"] * (BUILD["first_visit_kb_gzip"] + BUILD["model_json_kb_gzip"]) / 1024 / 1024
print(f"model JSON gzip: {stay_kb_gz:.0f} KB | transfer per 1,000 MAU ≈ {gb_per_1000:.2f} GB/month")

SCEN = {
    "conservative": dict(visit=(0.10, 0.20), conv=(0.03, 0.07), one=(20, 40), mon=(15, 25), mon_share=(0.03, 0.07), ret=0.60, match=(0.0, 0.0), fee="card"),
    "base": dict(visit=(0.18, 0.32), conv=(0.06, 0.10), one=(40, 90), mon=(25, 60), mon_share=(0.06, 0.12), ret=0.71, match=(0.0, 0.19), fee="routed"),
    "optimistic": dict(visit=(0.30, 0.50), conv=(0.09, 0.13), one=(80, 200), mon=(80, 150), mon_share=(0.12, 0.18), ret=0.80, match=(0.10, 0.19), fee="nonprofit"),
}


def fee_rm(amount, kind):
    if kind == "card":
        return 0.03 * amount + 1.0
    if kind == "nonprofit":
        return np.where(amount >= 100, 0.0, 0.01 * amount)
    return np.where(amount >= 100, 1.25, 0.015 * amount)


USD_RM = 4.4  # assumption, 2026 average range 4.2-4.5
OPS_RM = 4 * 20  # assumption: 4 staff hours/month for payouts, moderation and support at RM20/hour
DOMAIN_RM = 12 * USD_RM / 12  # ~USD 12/year domain
# platform cost per month at 1,000 MAU for three deployment configurations (inference is in-browser: RM0)
HOSTING_USD = {
    "demo: Vercel Hobby, no ops staff": 0.0,
    "production: Cloudflare free + domain + 4h ops": None,
    "production, paid tier (USD 20) + domain + 4h ops": 20.0,
}
rng_m = np.random.RandomState(1)
rows = []
def simulate(s, n=5000):
    sims = []
    for _ in range(n):
        u = lambda lo_hi: rng_m.uniform(*lo_hi)
        donors = 1000 * u(s["visit"]) * u(s["conv"])
        ms = u(s["mon_share"])
        one, mon = u(s["one"]), u(s["mon"])
        # steady state: a monthly cohort keeps giving; average active recurring donors over 12 months per monthly cohort
        active_recurring = donors * ms * (1 + s["ret"]) / 2 * 12
        gross = (donors * (1 - ms) * one + active_recurring * mon) * (1 + u(s["match"]))
        fees = donors * (1 - ms) * fee_rm(np.array(one), s["fee"]) + active_recurring * fee_rm(np.array(mon), s["fee"])
        sims.append((gross, float(fees)))
    return np.array(sims)


for name, s in SCEN.items():
    g = simulate(s)
    for hk, hv in HOSTING_USD.items():
        cost = 0.0 if hk.startswith("demo") else (hv or 0.0) * USD_RM + DOMAIN_RM + OPS_RM
        rows.append({"scenario": name, "hosting": hk, "gross RM/month (median)": np.median(g[:, 0]),
                     "gross RM/month (p10-p90)": f"{np.quantile(g[:, 0], .1):.0f}-{np.quantile(g[:, 0], .9):.0f}",
                     "payment fees RM": g[:, 1].mean(), "hosting+ops RM (inference RM0)": cost,
                     "net to shelters RM": np.median(g[:, 0]) - g[:, 1].mean() - cost,
                     "operating cost / gross": (cost + g[:, 1].mean()) / np.median(g[:, 0])})
ECON = pd.DataFrame(rows).set_index(["scenario", "hosting"]).round(3)
# sensitivity: the base scenario with the donation-page visit rate fixed (the most uncertain input)
sens_rows = []
prod_cost = DOMAIN_RM + OPS_RM
for v in [0.05, 0.10, 0.20, 0.30]:
    g = simulate({**SCEN["base"], "visit": (v, v)})
    sens_rows.append({"visit rate": v, "gross RM/month (median)": np.median(g[:, 0]),
                      "platform + fees / gross (production, free tier)": (prod_cost + g[:, 1].mean()) / np.median(g[:, 0])})
VISIT_SENS = pd.DataFrame(sens_rows).set_index("visit rate").round(3)
print(VISIT_SENS)
spike_gb = gb_per_1000 * 10
print(f"10x traffic spike: {spike_gb:.1f} GB/month transfer and ~{int(1000 * 10 * BUILD['checkout_calls_per_mau'])} checkout calls/month, "
      "both inside the free tiers (Cloudflare Pages: unlimited static bandwidth; Workers free: 100,000 requests/day).")
ECON

# %% [markdown]
# Payment fees are the simulation mean (the median can be RM0 in the optimistic scenario because most gifts there are RM100+ via a fee-free nonprofit FPX plan). The visit-rate table shows the most uncertain input. Steady state means a full year of monthly cohorts with the stated retention. Even with a paid hosting tier, platform
# cost per 1,000 active users is a few percent of the money raised; payment fees dominate, which is why the checkout
# routes small gifts to percentage-priced wallets and large gifts to flat-fee FPX.

# %%
meta = {
    "version": time.strftime("%Y-%m-%d"),
    "features": FEATURES, "categorical": CATEGORICAL,
    "labels": {"breeds": breeds.to_dict("records"), "states": states.to_dict("records"), "colors": colors.to_dict("records")},
    "cost": COST,
    "metrics": {
        "validation": "5-fold GroupKFold by RescuerID, out-of-fold",
        "table": pd.DataFrame(RESULTS + ([REF_ROW] if REF_ROW else []) + [TXT_ROW]).round(4).to_dict("records"),
        "decision": DEC.reset_index().rename(columns={"index": "policy"}).to_dict("records"),
        "calibration": display_cal.reset_index().rename(columns={"index": "model"}).to_dict("records"),
        "subgroups": ERR.reset_index().rename(columns={"level_0": "dimension"}).to_dict("records"),
        "abuse_synthetic": ABUSE.reset_index().to_dict("records"),
        "equity": EQUITY.reset_index().to_dict("records"),
        "gaming": GAMING.reset_index().to_dict("records"),
        "state_shift": STATE_SHIFT.reset_index().to_dict("records"),
        "sensitivity_band4": SENS.reset_index().to_dict("records"),
        "negative_results": NEG.reset_index().to_dict("records"),
        "economics": ECON.reset_index().to_dict("records"),
        "visit_sensitivity": VISIT_SENS.reset_index().to_dict("records"),
        "whatif": WHATIF.reset_index().to_dict("records"),
        "parity_max_abs_diff": parity_max, "n_rounds": N_ROUNDS, "n_train": int(len(y)),
    },
    "matching": {"rescuer_cap": 0.25, "fast_floor": 0.15, "weight": "remaining_goal * p_long"},
    "fees": {"wallet_pct": 0.015, "fpx_flat_rm": 1.25, "card_pct": 0.03, "card_flat_rm": 1.0, "route_threshold_rm": 100},
    "usd_rm": USD_RM,
    "model_gzip_kb": round(stay_kb_gz),
}
def _clean(o):
    if isinstance(o, dict):
        return {str(k): _clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_clean(v) for v in o]
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (float, np.floating)):
        return None if not np.isfinite(o) else float(o)
    return o


with open(OUT / "model" / "meta.json", "w") as f:
    json.dump(_clean(meta), f, allow_nan=False)
print("exported:", sorted(p.name for p in (OUT / "model").iterdir()), "| total runtime", round(time.time() - T0), "s")

# %% [markdown]
# ## 17. Limitations
#
# * **No outcome data on fundraising.** The starter data has adoption outcomes, not donations. Whether ranking by
#   long-stay risk raises more money or shortens stays is untested; the funds model uses published US benchmarks and
#   labelled assumptions. A pilot should A/B test feed ordering (model vs. newest-first) on donation rate per visitor,
#   with guardrails on the share of funds reaching single-listing rescuers.
# * **Censoring.** Band 4 only says "more than 100 days"; goals depend on the assumed 150 days (sensitivity in §10).
# * **Data age and shift.** Profiles are from the 2019 competition; adoption patterns and prices have moved. The model
#   should be refit on fresh PetFinder.my data by the platform itself.
# * **Synthetic abuse data.** Detection numbers in §14 come from generated logs and only show that the scoring logic
#   behaves sensibly; production needs Turnstile and the gateway's fraud screening.
# * **What-if tips are associations.** They are labelled as such in the app.
# * **Accuracy ceiling.** Without images and paid-API features the model is modest (QWK ≈ 0.39, long-stay AUC ≈ 0.77),
#   good enough for prioritising, not for promising adoption dates.
