/**
 * How customers pay.
 *
 * Card payments (Stripe) are switched off for now: in DR Congo most
 * customers pay cash, so orders are paid in cash on delivery.
 * To turn card payments back on, set this to true here AND set
 * CARD_PAYMENTS_ENABLED to true in functions/src/index.ts, then redeploy.
 */
export const CARD_PAYMENTS_ENABLED = false;
