// Types for the files produced by notebook/pawrunway.py (read-only inputs, see PLAN.md AD-1/AD-2).

export interface GbmTree {
  /** split feature index per internal node */
  sf: number[];
  /** numeric threshold per internal node (go left if value <= th) */
  th: number[];
  /** decision type per internal node: 0 numeric, 1 categorical */
  dt: number[];
  /** categorical left-sets keyed by internal node index */
  cs: Record<string, number[]>;
  /** left child: >= 0 internal node, < 0 leaf index ~child */
  l: number[];
  r: number[];
  /** internal node values (for Saabas attribution) */
  iv: number[];
  /** leaf values */
  lv: number[];
}

export interface GbmModel {
  format: string;
  num_class: number;
  feature_names: string[];
  categorical: string[];
  trees: GbmTree[];
}

export interface Breed {
  BreedID: number;
  Type: number;
  BreedName: string;
}
export interface StateLabel {
  StateID: number;
  StateName: string;
}
export interface ColorLabel {
  ColorID: number;
  ColorName: string;
}

export interface CostConfig {
  band_days: number[];
  band_labels: string[];
  max_runway_days: number;
  daily_care_rm: Record<string, number>;
  vaccination_rm: number;
  deworming_rm: number;
  sterilisation_rm: Record<string, number>;
  treatment_rm: Record<string, number>;
  sources: Record<string, string>;
}

export interface FeeConfig {
  wallet_pct: number;
  fpx_flat_rm: number;
  card_pct: number;
  card_flat_rm: number;
  route_threshold_rm: number;
}

export interface MatchingConfig {
  rescuer_cap: number;
  fast_floor: number;
  weight?: string;
}

export type MetricRow = Record<string, string | number | null>;

export interface Meta {
  version?: string;
  features: string[];
  categorical?: string[];
  labels: { breeds: Breed[]; states: StateLabel[]; colors: ColorLabel[] };
  cost: CostConfig;
  metrics: {
    validation?: string;
    table: MetricRow[];
    decision: MetricRow[];
    calibration: MetricRow[];
    subgroups: MetricRow[];
    abuse_synthetic: MetricRow[];
    equity: MetricRow[];
    gaming: MetricRow[];
    sensitivity_band4: MetricRow[];
    negative_results: MetricRow[];
    economics: MetricRow[];
    whatif: MetricRow[];
    /** visit-rate sensitivity of the base scenario (optional in older exports) */
    visit_sensitivity?: MetricRow[];
    parity_max_abs_diff: number;
    n_rounds?: number;
    n_train?: number;
    [k: string]: unknown;
  };
  matching: MatchingConfig;
  /** gzip size of stay_model.json measured by the notebook (KB) */
  model_gzip_kb?: number;
  fees: FeeConfig;
}

export interface AbuseModel {
  format: string;
  features: string[];
  mean: number[];
  std: number[];
  coef: number[];
  intercept: number;
  block_threshold: number;
  review_threshold: number;
  rules: { max_attempts_10m_ip: number; max_cards_1h_device: number; min_amount_rm: number };
  synthetic: boolean;
}

/** The 21 model features as named fields (meta.features is the canonical order). */
export type FeatureRecord = Record<string, number>;

export interface DemoPet {
  id: string;
  synthetic: boolean;
  name: string;
  species: string;
  features: FeatureRecord;
  breed: string;
  state: string;
  color: string;
  rescuer: string;
  description: string;
  raised_rm: number;
}
