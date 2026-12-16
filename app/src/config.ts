// Deployment constants. Links are filled in by the maintainers before publishing.
export const KAGGLE_NOTEBOOK_URL = 'https://www.kaggle.com/code/asssaa271/pawrunway-care-runway-fundraising-model';
export const GITHUB_URL = 'https://github.com/NL-Hackerton/pawrunway';

/** Corporate matching pool for the demo (synthetic, pre-funded by a sponsor). */
export const MATCH_POOL_RM = 3000;

/** 1:1 match cap per gift (RM); the checkout function enforces it. */
export const MAX_MATCH_PER_GIFT_RM = 100;

/** Checkout request timeout before showing the "payment service unavailable" state. */
export const CHECKOUT_TIMEOUT_MS = 5000;

/** Simulated start date for care-day release in the ledger (all synthetic). */
export const LEDGER_EPOCH = '2026-12-01';
