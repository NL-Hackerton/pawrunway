// Checkout abuse scoring shared by the browser and the serverless checkout function.
// Logistic model trained on documented synthetic card-testing logs (notebook §14) plus hard rate rules.

import type { AbuseModel } from './types';

export interface AbuseSignals {
  attempts_10m_ip: number;
  cards_1h_device: number;
  amount: number;
  decline_ratio_1h: number;
  dwell_s: number;
  new_device: boolean;
  method_card: boolean;
}

export type AbuseDecision = 'allow' | 'review' | 'block';

export interface AbuseResult {
  score: number;
  decision: AbuseDecision;
  /** feature values in model order */
  x: number[];
  /** standardized contribution coef * z per feature (positive = riskier) */
  contributions: number[];
  ruleHits: ('attempts' | 'cards')[];
}

/** Feature vector in the order of abuse_model.json features. */
export function abuseFeatures(s: AbuseSignals, minAmountRm: number): number[] {
  const amount = Math.max(1, s.amount);
  const dwell = Math.max(0.5, s.dwell_s);
  return [
    s.attempts_10m_ip,
    s.cards_1h_device,
    Math.log(amount),
    amount <= minAmountRm ? 1 : 0,
    Math.min(1, Math.max(0, s.decline_ratio_1h)),
    Math.log(dwell),
    s.new_device ? 1 : 0,
    s.method_card ? 1 : 0,
  ];
}

export function scoreAbuse(model: AbuseModel, s: AbuseSignals): AbuseResult {
  const x = abuseFeatures(s, model.rules.min_amount_rm);
  const contributions = x.map((v, i) => (model.coef[i] * (v - model.mean[i])) / model.std[i]);
  const z = model.intercept + contributions.reduce((a, b) => a + b, 0);
  const score = 1 / (1 + Math.exp(-z));
  const ruleHits: AbuseResult['ruleHits'] = [];
  if (s.attempts_10m_ip > model.rules.max_attempts_10m_ip) ruleHits.push('attempts');
  if (s.cards_1h_device > model.rules.max_cards_1h_device) ruleHits.push('cards');
  const decision: AbuseDecision =
    score >= model.block_threshold || ruleHits.length > 0 ? 'block' : score >= model.review_threshold ? 'review' : 'allow';
  return { score, decision, x, contributions, ruleHits };
}

/** Human-readable reasons for a result (English; shown verbatim in the checkout result). */
export function abuseReasons(model: AbuseModel, s: AbuseSignals, r: AbuseResult): string[] {
  const reasons: string[] = [];
  const { rules } = model;
  if (r.ruleHits.includes('attempts'))
    reasons.push(`${s.attempts_10m_ip} payment attempts from this network in 10 minutes (limit ${rules.max_attempts_10m_ip})`);
  if (r.ruleHits.includes('cards'))
    reasons.push(`${s.cards_1h_device} different cards on this device in 1 hour (limit ${rules.max_cards_1h_device})`);
  if (r.score >= model.block_threshold)
    reasons.push(`Risk score ${r.score.toFixed(2)} is above the block threshold ${model.block_threshold.toFixed(2)}`);
  else if (r.score >= model.review_threshold)
    reasons.push(`Risk score ${r.score.toFixed(2)} is above the review threshold ${model.review_threshold.toFixed(2)}; allowed and flagged for review`);
  // Strongest risk-raising signals from the logistic model
  const named: Record<string, string> = {
    attempts_10m_ip: `repeated attempts (${s.attempts_10m_ip} in 10 min)`,
    cards_1h_device: `several cards on one device (${s.cards_1h_device} in 1 h)`,
    log_amount: `small amount (RM${s.amount})`,
    is_min_amount: `minimum amount (RM${rules.min_amount_rm}), typical of card testing`,
    decline_ratio_1h: `high recent decline ratio (${Math.round(s.decline_ratio_1h * 100)}%)`,
    log_dwell_s:
      s.dwell_s < 8 ? `very fast checkout (${Math.round(s.dwell_s)} s on page)` : 'shorter than usual time on page',
    new_device: 'new device',
    method_card: 'card payment',
  };
  if (r.decision !== 'allow') {
    const top = r.contributions
      .map((c, i) => ({ c, name: model.features[i] }))
      .filter((t) => t.c > 0.5)
      .sort((a, b) => b.c - a.c)
      .slice(0, 3)
      .map((t) => named[t.name] ?? t.name);
    if (top.length) reasons.push(`Main risk signals: ${top.join(', ')}`);
  }
  if (reasons.length === 0) reasons.push(`Low risk (score ${r.score.toFixed(2)})`);
  return reasons;
}
