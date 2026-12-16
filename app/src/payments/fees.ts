// Payment method fees and routing (rates from meta.fees; shared by the UI and the checkout function).

import type { FeeConfig } from '../model/types';

export const METHODS = ['fpx', 'duitnow', 'ewallet', 'card'] as const;
export type PaymentMethod = (typeof METHODS)[number];

export function isMethod(v: unknown): v is PaymentMethod {
  return typeof v === 'string' && (METHODS as readonly string[]).includes(v);
}

/** Gateway fee in RM (2 decimals) for a gift of `amount` RM paid with `method`. */
export function gatewayFee(amount: number, method: PaymentMethod, fees: FeeConfig): number {
  const raw =
    method === 'card'
      ? fees.card_pct * amount + fees.card_flat_rm
      : method === 'fpx'
        ? fees.fpx_flat_rm
        : fees.wallet_pct * amount;
  return Math.round(raw * 100) / 100;
}

/** Recommended route: percentage-priced wallets for small gifts, flat-fee FPX at or above the threshold. */
export function recommendedMethod(amount: number, fees: FeeConfig): PaymentMethod {
  return amount < fees.route_threshold_rm ? 'ewallet' : 'fpx';
}

export interface FeeQuote {
  method: PaymentMethod;
  gatewayRm: number;
  netRm: number;
  recommended: PaymentMethod;
}

export function quote(amount: number, method: PaymentMethod, fees: FeeConfig): FeeQuote {
  const gatewayRm = gatewayFee(amount, method, fees);
  return {
    method,
    gatewayRm,
    netRm: Math.round((amount - gatewayRm) * 100) / 100,
    recommended: recommendedMethod(amount, fees),
  };
}
